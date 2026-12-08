import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseReading, groupMinutes } from '../src/index.js';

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
