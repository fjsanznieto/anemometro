// Simulador de la estación para GitHub Actions (o cualquier PC con Node 18+).
// Envía datos en formato Ecowitt cada INTERVALO segundos durante MINUTOS minutos.
// Variables: URL, STATION_PASSKEY, INGEST_TOKEN (opcional), MINUTOS, INTERVALO, MODO (realista|tormenta|calma)
const URL_BASE = (process.env.URL || 'https://punta-umbria-windts.javisanz-984.workers.dev').replace(/\/$/, '');
const PASSKEY = process.env.STATION_PASSKEY;
const TOKEN = process.env.INGEST_TOKEN;
const MINUTOS = Math.min(Number(process.env.MINUTOS) || 60, 340);
const INTERVALO = Math.max(Number(process.env.INTERVALO) || 5, 5);
const MODO = process.env.MODO || 'realista';

if (!PASSKEY) { console.error('Falta STATION_PASSKEY'); process.exit(1); }
const url = TOKEN ? `${URL_BASE}/in/${TOKEN}` : `${URL_BASE}/`;

const base = { realista: { mph: 16, dir: 225 }, tormenta: { mph: 38, dir: 260 }, calma: { mph: 5, dir: 180 } }[MODO] || { mph: 16, dir: 225 };
let wind = base.mph, dir = base.dir, temp = 64, maxGust = 0, ok = 0, fail = 0;
const rnd = (a, b) => a + Math.random() * (b - a);
const end = Date.now() + MINUTOS * 60000;

console.log(`Simulador → ${TOKEN ? URL_BASE + '/in/***' : url} · ${MINUTOS} min · cada ${INTERVALO} s · modo ${MODO}`);
while (Date.now() < end) {
  // Paseo aleatorio suave alrededor de la base, como el viento real.
  wind = Math.max(0, wind + rnd(-1.2, 1.2) + (base.mph - wind) * 0.05);
  dir = (dir + rnd(-6, 6) + (base.dir - dir) * 0.05 + 360) % 360;
  temp += rnd(-0.1, 0.1);
  const gust = wind + rnd(2, 8);
  maxGust = Math.max(maxGust, gust);
  const body = new URLSearchParams({
    PASSKEY, stationtype: 'SIMULADOR_GITHUB', dateutc: new Date().toISOString().slice(0, 19).replace('T', ' '),
    windspeedmph: wind.toFixed(2), windgustmph: gust.toFixed(2), maxdailygust: maxGust.toFixed(2), winddir: String(Math.round(dir)),
    tempf: temp.toFixed(1), humidity: String(Math.round(rnd(60, 70))), baromrelin: '29.90', uv: '3', solarradiation: '400',
    rainratein: '0', dailyrainin: '0',
  });
  try {
    const r = await fetch(url, { method: 'POST', body, signal: AbortSignal.timeout(10000) });
    if (r.ok) ok++; else { fail++; console.log(new Date().toISOString(), 'Error', r.status, await r.text()); }
  } catch (e) { fail++; console.log(new Date().toISOString(), 'Error de red', e.message); }
  if ((ok + fail) % 60 === 0) console.log(new Date().toISOString(), `enviados ${ok} · errores ${fail} · ahora ${(wind * 0.868976).toFixed(1)} kt ${Math.round(dir)}°`);
  await new Promise((res) => setTimeout(res, INTERVALO * 1000));
}
console.log(`Fin: ${ok} enviados, ${fail} errores`);
if (ok === 0) process.exit(1);
