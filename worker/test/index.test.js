import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReading, groupMinutes, findSpike, qualityIssues, mergeRecord, cleanHit, lowBatteries, alertDecisions } from '../src/index.js';

test('convierte unidades de la estación a nudos, °C y hPa', () => {
  const r = parseReading({ windspeedmph: '10', windgustmph: '20', winddir: '360', tempf: '50', baromrelin: '29.92', humidity: '60' }, 0);
  assert.equal(r.wind_kt, 8.7);
  assert.equal(r.gust_kt, 17.4);
  assert.equal(r.dir, 0);
  assert.equal(r.temp_c, 10);
  assert.equal(r.pressure_hpa, 1013.2);
});

test('descarta valores fuera de rango', () => {
  const r = parseReading({ windspeedmph: '-5', winddir: '500', humidity: '150' }, 0);
  assert.equal(r.wind_kt, null);
  assert.equal(r.dir, null);
  assert.equal(r.humidity, null);
});

test('la dirección media cruza bien el norte (350° y 10° → 0°)', () => {
  const rad = (d) => (d * Math.PI) / 180;
  const row = (minute, d) => ({ minute, n: 1, wind_sum: 10, wind_max: 10, gust_max: 15, dir_u: Math.sin(rad(d)), dir_v: Math.cos(rad(d)), temp_sum: 20, hum_sum: 60, press_sum: 1013, uv_max: 3, rain_day_mm: 0 });
  const [p] = groupMinutes([row(0, 350), row(60000, 10)], 5);
  assert.equal(p.dir, 0);
  assert.equal(p.wind_kt, 10);
  assert.equal(p.gust_kt, 15);
});

test('acepta coma decimal', () => {
  const r = parseReading({ windspeedmph: '10,00', winddir: '180', tempf: '50,0' }, 0);
  assert.equal(r.wind_kt, 8.7);
  assert.equal(r.temp_c, 10);
});

test('detecta saltos imposibles solo entre lecturas cercanas', () => {
  const prev = { ts: 0, wind_kt: 12, temp_c: 20, pressure_hpa: 1013 };
  assert.match(findSpike(prev, { ts: 5000, wind_kt: 60, temp_c: 20, pressure_hpa: 1013 }), /viento/);
  assert.match(findSpike(prev, { ts: 5000, wind_kt: 12, temp_c: 31, pressure_hpa: 1013 }), /temperatura/);
  assert.equal(findSpike(prev, { ts: 5000, wind_kt: 20, temp_c: 21, pressure_hpa: 1013.5 }), null);
  assert.equal(findSpike(prev, { ts: 10 * 60000, wind_kt: 60, temp_c: 20, pressure_hpa: 1013 }), null);
});

test('detecta anemómetro y veleta atascados y rachas incoherentes', () => {
  assert.deepEqual(qualityIssues({ n: 360, distinct_wind: 1, distinct_dir: 1, max_wind: 12 }, null), ['viento_congelado', 'direccion_congelada']);
  assert.deepEqual(qualityIssues({ n: 360, distinct_wind: 40, distinct_dir: 30, max_wind: 12 }, { wind_kt: 12, gust_kt: 10 }), ['racha_menor_que_media']);
  assert.deepEqual(qualityIssues({ n: 360, distinct_wind: 1, distinct_dir: 1, max_wind: 0 }, null), []);
  assert.deepEqual(qualityIssues({ n: 10, distinct_wind: 1, distinct_dir: 1, max_wind: 12 }, null), []);
});

test('los récords de temperatura solo cambian si se superan', () => {
  const old = { value: 5, ts: 1 };
  assert.equal(mergeRecord('temp_min', old, { value: 6, ts: 2 }), old);
  assert.deepEqual(mergeRecord('temp_min', old, { value: 3, ts: 2 }), { value: 3, ts: 2 });
  assert.deepEqual(mergeRecord('temp_max', { value: 30, ts: 1 }, { value: 31, ts: 2 }), { value: 31, ts: 2 });
  assert.equal(mergeRecord('temp_max', null, null), null);
});

test('las estadísticas solo guardan valores limpios y anónimos', () => {
  const h = cleanHit({ k: 'visit', f: 1, s: 99999, l: 'es', d: 'movil', a: 1, r: 'https://www.google.com/search?q=viento', h: 'x.github.io', i: 'x' }, { country: 'ES', region: 'Andalusia' });
  assert.equal(h.seconds, 4 * 3600);
  assert.equal(h.referrer, 'google.com');
  assert.equal(h.item, null);
  assert.equal(h.country, 'ES');
  assert.equal(cleanHit({ k: 'hack' }), null);
  const a = cleanHit({ k: 'ad_click', i: 'Escuela', d: 'raro', l: 'xxx' });
  assert.equal(a.item, 'Escuela'); assert.equal(a.device, null); assert.equal(a.lang, null); assert.equal(a.seconds, null);
});

test('detecta baterías bajas de los distintos tipos de sensor', () => {
  assert.deepEqual(lowBatteries({ wh65batt: '0', wh25batt: '0', wh90batt: '3.1' }), []);
  assert.deepEqual(lowBatteries({ wh65batt: '1', wh80batt: '2.2', wh68batt: '1.1', pm25batt1: '1', batt1: '0' }), ['wh65batt', 'wh80batt', 'wh68batt', 'pm25batt1']);
});

test('avisa una sola vez de estación caída y batería baja, y de la vuelta', () => {
  const now = 10 * 3600000;
  let r = alertDecisions({ ts: now - 40 * 60000, source: 'WH2650', batt_low: 'wh65batt' }, {}, now);
  assert.equal(r.msgs.length, 2); assert.deepEqual(r.next, { offline: 1, batt: 1 });
  r = alertDecisions({ ts: now - 50 * 60000, source: 'WH2650', batt_low: 'wh65batt' }, r.next, now);
  assert.equal(r.msgs.length, 0);
  r = alertDecisions({ ts: now - 5000, source: 'WH2650', batt_low: '' }, r.next, now);
  assert.equal(r.msgs.length, 2); assert.deepEqual(r.next, { offline: 0, batt: 0 });
  assert.equal(alertDecisions({ ts: now - 40 * 60000, source: 'SIMULADOR_GITHUB', batt_low: '' }, {}, now).msgs.length, 0);
});

test('estadísticas: la clave solo vale en la cabecera X-Stats-Key', async () => {
  const { default: worker } = await import('../src/index.js');
  const env = { STATS_KEY: 'clave-secreta' };
  const r1 = await worker.fetch(new Request('https://x/api/stats?key=clave-secreta'), env, {});
  assert.equal(r1.status, 401);
  const r2 = await worker.fetch(new Request('https://x/api/stats', { headers: { 'X-Stats-Key': 'otra-clave-mal' } }), env, {});
  assert.equal(r2.status, 401);
});

test('AEMET: predicción horaria a nudos, grados y lluvia por hora', async () => {
  const { parseAemetHoraria } = await import('../src/index.js');
  const data = [{ prediccion: { dia: [{
    fecha: '2026-12-08T00:00:00',
    vientoAndRachaMax: [
      { direccion: ['SO'], velocidad: ['20'], periodo: '14' },
      { value: '37', periodo: '14' },
      { direccion: ['C'], velocidad: ['0'], periodo: '22' },
    ],
    temperatura: [{ value: '17', periodo: '14' }, { value: '13', periodo: '22' }],
    estadoCielo: [{ value: '12', periodo: '14', descripcion: 'Poco nuboso' }],
    humedadRelativa: [{ value: '70', periodo: '14' }],
    probPrecipitacion: [{ value: '10', periodo: '1420' }, { value: '40', periodo: '2002' }],
  }] } }];
  const { hours } = parseAemetHoraria(data);
  assert.equal(hours.length, 2);
  assert.deepEqual(hours[0], { t: '2026-12-08T14:00', wind_kt: 10.8, dir: 225, gust_kt: 20, temp: 17, sky: 'Poco nuboso', cloud: 20, hum: 70, rain_prob: 10 });
  assert.equal(hours[1].dir, null);
  assert.equal(hours[1].rain_prob, 40);
});

test('HARMONIE: nombre de imagen y límites del GeoTIFF', async () => {
  const { harmName, geoTiffBounds } = await import('../src/index.js');
  assert.equal(harmName('2026120818', 15), 'fc2026120818+015h00m_61_14-15_1HH_61_3857.tif_color.png');
  const b = Buffer.from('SUkqAAgAAAALAAABBAABAAAAKAAAAAEBBAABAAAAFAAAAAIBAwABAAAACAAAAAMBAwABAAAAAQAAAAYBAwABAAAAAQAAABEBBAABAAAA2gAAABYBBAABAAAAFAAAABcBBAABAAAAIAMAABwBAwABAAAAAQAAAA6DDAADAAAAkgAAAIKEDAAGAAAAqgAAAAAAAAAAAAAAAIijQAAAAAAAiKNAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgIQuwQAAAAAY+1RBAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==', 'base64');
  assert.deepEqual(geoTiffBounds(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), [-1000000, 5450000, -900000, 5500000]);
});
