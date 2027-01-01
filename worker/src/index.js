// Servidor de datos de la estación de Punta Umbría (Cloudflare Worker + D1).
//
// Recibe:  POST (cualquier ruta)  ← la estación, protocolo Ecowitt (formulario con PASSKEY)
// Entrega: GET /api/now           → último dato y si la estación está en línea
//          GET /api/24h           → medias por minuto de las últimas 24 h (?step=5 agrupa de 5 en 5 min)
//          GET /api/history       → medias por minuto entre ?from= y ?to= (ms UTC, máx. 7 días)
//          GET /api/records       → temperatura mínima y máxima de siempre (medias por minuto)
//          POST /api/hit          ← estadísticas anónimas de uso (la web, con sendBeacon)
//          GET /api/stats (cabecera X-Stats-Key) → resumen de uso de los últimos ?days= días (máx. 400), privado (secreto STATS_KEY)
//          GET (resto)            → la web (ficheros estáticos), si el Worker la sirve
//
// Guarda: lecturas brutas 48 h (tabla readings) y medias por minuto para siempre (tabla minutes).
// Configuración: secreto STATION_PASSKEY, variable ALLOWED_ORIGINS, base de datos DB.
// Seguridad opcional: secreto INGEST_TOKEN (la estación debe enviar a /in/<INGEST_TOKEN>),
// secreto STATION_IPS (IPs separadas por comas desde las que se aceptan datos),
// límites por IP READ_LIMITER e INGEST_LIMITER (wrangler.toml).
// Avisos privados por Telegram (opcional): secretos TELEGRAM_BOT_TOKEN y TELEGRAM_CHAT_ID.
// Cada 15 min mira si la estación ha dejado de enviar o si algún sensor tiene la batería baja.

const MPH_TO_KT = 0.868976;
const INHG_TO_HPA = 33.8639;
const IN_TO_MM = 25.4;
const RAW_KEEP_MS = 48 * 3600 * 1000;
const OFFLINE_AFTER_MS = 2 * 60 * 1000;
const MAX_HISTORY_MS = 7 * 24 * 3600 * 1000;

// Memoria corta en el propio servidor: muchas visitas seguidas no repiten la consulta a D1.
const memo = new Map();
async function cached(key, ttlMs, fn) {
  const hit = memo.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.value;
  const value = await fn();
  memo.set(key, { at: Date.now(), value });
  if (memo.size > 50) memo.delete(memo.keys().next().value);
  return value;
}

async function overLimit(limiter, key) {
  if (!limiter) return false; // sin límite configurado (p. ej. en local)
  try {
    const { success } = await limiter.limit({ key });
    return !success;
  } catch {
    return false;
  }
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });

    const ip = request.headers.get('CF-Connecting-IP') || 'local';
    // EN PAUSA (PAUSED = "1" en wrangler.toml): no se sirve nada al público; solo se siguen guardando los datos de la estación.
    if (env.PAUSED === '1' && !(request.method === 'POST' && new URL(request.url).pathname !== '/api/hit')) {
      return new Response('En pausa', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
    }
    try {
      if (request.method === 'POST' && new URL(request.url).pathname === '/api/hit') {
        if (await overLimit(env.READ_LIMITER, ip)) return new Response(null, { status: 204, headers: cors });
        return await recordHit(request, env, cors);
      }
      if (request.method === 'POST') {
        if (await overLimit(env.INGEST_LIMITER, ip)) return new Response('Too Many Requests', { status: 429 });
        return await ingest(request, env, ip);
      }

      if (request.method === 'GET' || request.method === 'HEAD') {
        const { pathname, searchParams } = new URL(request.url);
        if (pathname.startsWith('/api/') && (await overLimit(env.READ_LIMITER, ip))) {
          return json({ error: 'Demasiadas peticiones' }, cors, 0, 429);
        }
        if (pathname === '/api/now') return json(await cached('now', 2000, () => getNow(env)), cors);
        if (pathname === '/api/24h') {
          const step = searchParams.get('step') || '1';
          return json(await cached(`24h:${step}`, 30000, () => get24h(env, searchParams)), cors, 30);
        }
        if (pathname === '/api/history') return json(await getHistory(env, searchParams), cors, 60);
        if (pathname === '/api/records') return json(await cached('records', 600000, () => getRecords(env)), cors, 600);
        if (pathname === '/api/stats') {
          // Privadas: solo con la clave (secreto STATS_KEY). Sin clave configurada, cerradas.
          // La clave llega en la cabecera X-Stats-Key (no en la dirección, para que no quede en registros)
          if (!env.STATS_KEY || !sameText(request.headers.get('X-Stats-Key') || '', env.STATS_KEY)) return json({ error: 'Clave incorrecta' }, cors, 0, 401);
          const days = Math.max(1, Math.min(400, parseInt(searchParams.get('days') || '30', 10) || 30));
          return json(await cached(`stats:${days}`, 600000, () => getStats(env, days)), cors, 0); // sin caché pública
        }
        if (pathname === '/api/marine') {
          const row = await cached('marine', 600000, () => env.DB.prepare('SELECT json, updated FROM extdata WHERE key = ?').bind('copernicus').first());
          if (!row) return json({ error: 'Sin datos del mar' }, cors, 0, 404);
          return new Response(row.json, { headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'X-Updated': String(row.updated) } });
        }
        if (pathname === '/api/aemet/forecast') {
          if (!env.AEMET_API_KEY) return json({ error: 'Sin clave AEMET' }, cors, 0, 404);
          try { return json(await cached('aemet:fc', 1800000, () => aemetForecast(env)), cors, 900); }
          catch (e) { console.error('Previsión AEMET:', e && e.message); return json({ error: String(e && e.message || e) }, cors, 0, 502); }
        }
        if (pathname === '/api/aemet/harmonie') {
          let hi;
          try { hi = await cached('aemet:harm', 1200000, () => harmonieIndex()); }
          catch (e) { return json({ error: String(e && e.message || e), frames: [] }, cors, 0, 502); }
          if (!hi.frames.length) memo.delete('aemet:harm'); // sin imágenes: no se guarda, se reintenta en la siguiente
          return json(hi, cors, hi.frames.length ? 600 : 0);
        }
        if (pathname.startsWith('/api/aemet/harmonie/img/')) {
          const name = pathname.slice('/api/aemet/harmonie/img/'.length);
          if (!HARM_NAME.test(name)) return json({ error: 'Nombre no válido' }, cors, 0, 400);
          const r = await fetch(HARM + name, { headers: HARM_HEAD, cf: { cacheTtl: 3600, cacheEverything: true } });
          if (!r.ok) return json({ error: 'No disponible' }, cors, 0, 404);
          return new Response(r.body, { headers: { ...cors, 'Content-Type': r.headers.get('Content-Type') || 'image/png', 'Cache-Control': 'public, max-age=3600' } });
        }
        if (pathname === '/api/aemet/radar') {
          if (!env.AEMET_API_KEY) return json({ error: 'Sin clave AEMET' }, cors, 0, 404);
          const img = await cached('aemet:radar', 300000, () => aemetRadar(env));
          if (!img) return json({ error: 'Radar no disponible' }, cors, 0, 503);
          return new Response(img.bytes, { headers: { ...cors, 'Content-Type': img.type, 'Cache-Control': 'public, max-age=300', 'X-Radar': img.code } });
        }
        if (env.ASSETS && !pathname.startsWith('/api/')) return env.ASSETS.fetch(request); // la web
        if (pathname === '/') return json({ ok: true, endpoints: ['/api/now', '/api/24h', '/api/history', '/api/records', '/api/stats'] }, cors);
        return json({ error: 'No encontrado' }, cors, 0, 404);
      }

      return new Response('Method Not Allowed', { status: 405, headers: cors });
    } catch (err) {
      console.error('Error:', err && err.stack ? err.stack : err);
      return json({ error: 'Error interno' }, cors, 0, 500);
    }
  },

  // Cada 15 min: avisos privados (estación caída, batería baja).
  // Una vez al día (03:15 UTC): limpieza de lecturas brutas de más de 48 h, récords y estadísticas viejas.
  async scheduled(event, env) {
    if (env.PAUSED !== '1') try { await checkAlerts(env); } catch (err) { console.error('Avisos:', err && err.stack ? err.stack : err); }
    if (event && event.cron && event.cron !== '15 3 * * *') return;
    const res = await env.DB.prepare('DELETE FROM readings WHERE ts < ?').bind(Date.now() - RAW_KEEP_MS).run();
    console.log('Limpieza: borradas', res.meta && res.meta.changes, 'lecturas brutas');
    // Récords de temperatura: solo mira los 2 últimos días (no recorre todo el histórico cada vez).
    await refreshRecords(env, Date.now() - 2 * 86400000);
    // Estadísticas de uso: se guardan 400 días
    await env.DB.prepare('DELETE FROM visits WHERE ts < ?').bind(Date.now() - 400 * 86400000).run();
  },
};

// ---------------------------------------------------------------------------
// Recepción
// ---------------------------------------------------------------------------

let rejectedInARow = 0;

// Saltos imposibles entre dos lecturas seguidas (menos de 2 min entre ellas).
export function findSpike(prev, r) {
  if (!prev || r.ts - prev.ts > 2 * 60 * 1000) return null;
  const diff = (a, b) => (a === null || b === null || a === undefined || b === undefined ? 0 : Math.abs(a - b));
  if (diff(r.wind_kt, prev.wind_kt) > 30) return `viento ${prev.wind_kt} → ${r.wind_kt} kt`;
  if (diff(r.temp_c, prev.temp_c) > 5) return `temperatura ${prev.temp_c} → ${r.temp_c} °C`;
  if (diff(r.pressure_hpa, prev.pressure_hpa) > 5) return `presión ${prev.pressure_hpa} → ${r.pressure_hpa} hPa`;
  return null;
}

// Problemas en los últimos 30 min: anemómetro o veleta atascados, rachas incoherentes.
export function qualityIssues(stats, latest) {
  const issues = [];
  if (stats && stats.n >= 60) {
    if (stats.distinct_wind === 1 && stats.max_wind > 0) issues.push('viento_congelado');
    if (stats.distinct_dir === 1 && stats.max_wind > 3) issues.push('direccion_congelada');
  }
  if (latest && latest.gust_kt !== null && latest.wind_kt !== null && latest.gust_kt < latest.wind_kt) issues.push('racha_menor_que_media');
  return issues;
}

async function ingest(request, env, ip) {
  // Cerrojo 1: dirección secreta (si INGEST_TOKEN está configurado).
  if (env.INGEST_TOKEN && new URL(request.url).pathname.replace(/\/$/, '') !== `/in/${env.INGEST_TOKEN}`) {
    return new Response('Not Found', { status: 404 });
  }
  // Cerrojo 2: solo desde IPs conocidas (si STATION_IPS está configurado).
  if (env.STATION_IPS) {
    const ips = env.STATION_IPS.split(',').map((x) => x.trim()).filter(Boolean);
    if (!ips.includes(ip)) {
      console.warn('Datos rechazados desde IP no permitida:', ip);
      return new Response('Forbidden', { status: 403 });
    }
  }

  let form;
  try {
    form = Object.fromEntries((await request.formData()).entries());
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  if (!env.STATION_PASSKEY) {
    // Aún sin configurar: se registra la PASSKEY recibida para poder copiarla al secreto.
    console.warn('Falta el secreto STATION_PASSKEY. PASSKEY recibida:', form.PASSKEY || '(vacía)', 'stationtype:', form.stationtype || '?');
    return new Response('Server not configured', { status: 503 });
  }

  if (!form.PASSKEY || form.PASSKEY !== env.STATION_PASSKEY) {
    // Se registra para poder descubrir la PASSKEY de la estación la primera vez (wrangler tail / Logs).
    console.warn('PASSKEY no válida recibida:', form.PASSKEY || '(vacía)', 'stationtype:', form.stationtype || '?');
    return new Response('Unauthorized', { status: 401 });
  }

  // Datos de prueba frente a reales: el primer dato de la estación de verdad borra todo lo de prueba,
  // y desde entonces se ignora el simulador.
  const simulated = /SIMUL/i.test(String(form.stationtype || ''));
  const since = await realSince(env);
  if (simulated && since) return new Response('OK', { status: 200 }); // ya hay estación real: se ignora
  if (!simulated && !since) await startRealData(env, Date.now());

  const r = parseReading(form, Date.now());
  if (r.wind_kt === null || r.dir === null) {
    return new Response('Bad Request: faltan viento o dirección', { status: 400 });
  }

  // Control de calidad: descarta saltos imposibles respecto al dato anterior.
  const prev = await env.DB.prepare('SELECT ts, wind_kt, temp_c, pressure_hpa FROM readings ORDER BY ts DESC LIMIT 1').first();
  const spike = findSpike(prev, r);
  if (spike) {
    rejectedInARow += 1;
    // Si el "salto" se repite 3 veces seguidas, es un cambio real: se acepta.
    if (rejectedInARow < 3) {
      console.warn('Dato descartado por salto imposible:', spike);
      return new Response('OK', { status: 200 }); // OK para que la estación no reintente
    }
  }
  rejectedInARow = 0;

  await env.DB.batch([
    env.DB.prepare(
      `INSERT OR REPLACE INTO readings
         (ts, wind_kt, gust_kt, max_gust_kt, dir, temp_c, humidity, pressure_hpa, uv, solar_wm2, rain_rate_mm, rain_day_mm, source, batt_low)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(r.ts, r.wind_kt, r.gust_kt, r.max_gust_kt, r.dir, r.temp_c, r.humidity, r.pressure_hpa, r.uv, r.solar_wm2, r.rain_rate_mm, r.rain_day_mm,
      String(form.stationtype || '').slice(0, 40) || null, lowBatteries(form).join(',')),
    minuteUpsert(env.DB, r),
  ]);
  memo.delete('now');

  return new Response('OK', { status: 200 });
}

let realSinceMs = null;
async function realSince(env) {
  if (realSinceMs) return realSinceMs;
  const row = await env.DB.prepare("SELECT value FROM records WHERE key = 'real_since'").first();
  realSinceMs = row ? row.value : null;
  return realSinceMs;
}
// Borra los datos de prueba (lecturas, medias por minuto y récords de temperatura) y marca el inicio de los reales.
async function startRealData(env, now) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM readings WHERE ts < ? OR source LIKE ?').bind(now, '%SIMUL%'),
    env.DB.prepare('DELETE FROM minutes WHERE minute < ?').bind(now),
    env.DB.prepare("DELETE FROM records WHERE key IN ('temp_min', 'temp_max')"),
    env.DB.prepare("INSERT INTO records (key, value, ts) VALUES ('real_since', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, ts = excluded.ts").bind(now, now),
  ]);
  realSinceMs = now;
  memo.clear();
  console.log('Primer dato de la estación real: borrados los datos de prueba');
}

export function parseReading(f, ts) {
  const num = (v) => {
    if (v === undefined || v === null || v === '') return null;
    // Acepta coma decimal (PowerShell en Windows en español escribe "15,23").
    const n = Number(String(v).trim().replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  };
  const inRange = (v, lo, hi) => (v !== null && v >= lo && v <= hi ? v : null);
  const round = (v, d = 1) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);

  const windMph = inRange(num(f.windspeedmph), 0, 200);
  const gustMph = inRange(num(f.windgustmph), 0, 250);
  const maxGustMph = inRange(num(f.maxdailygust), 0, 250);
  const dir = inRange(num(f.winddir), 0, 360);
  const tempF = inRange(num(f.tempf), -40, 140);
  const baro = num(f.baromrelin) ?? num(f.baromabsin);

  return {
    ts,
    wind_kt: windMph === null ? null : round(windMph * MPH_TO_KT),
    gust_kt: gustMph === null ? null : round(gustMph * MPH_TO_KT),
    max_gust_kt: maxGustMph === null ? null : round(maxGustMph * MPH_TO_KT),
    dir: dir === null ? null : Math.round(dir) % 360,
    temp_c: tempF === null ? null : round((tempF - 32) * 5 / 9),
    humidity: inRange(num(f.humidity), 0, 100),
    pressure_hpa: inRange(baro === null ? null : round(baro * INHG_TO_HPA), 850, 1100),
    uv: inRange(num(f.uv), 0, 20),
    solar_wm2: inRange(num(f.solarradiation), 0, 2000),
    rain_rate_mm: num(f.rainratein) === null ? null : round(num(f.rainratein) * IN_TO_MM),
    rain_day_mm: num(f.dailyrainin) === null ? null : round(num(f.dailyrainin) * IN_TO_MM),
  };
}

function minuteUpsert(db, r) {
  const minute = Math.floor(r.ts / 60000) * 60000;
  const rad = (r.dir * Math.PI) / 180;
  const u = Math.sin(rad);
  const v = Math.cos(rad);
  return db.prepare(
    `INSERT INTO minutes (minute, n, wind_sum, wind_max, gust_max, dir_u, dir_v, temp_sum, hum_sum, press_sum, uv_max, solar_sum, rain_day_mm)
     VALUES (?1, 1, ?2, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11)
     ON CONFLICT(minute) DO UPDATE SET
       n = n + 1,
       wind_sum = wind_sum + excluded.wind_sum,
       wind_max = MAX(COALESCE(wind_max, 0), excluded.wind_max),
       gust_max = MAX(COALESCE(gust_max, 0), COALESCE(excluded.gust_max, 0)),
       dir_u = dir_u + excluded.dir_u,
       dir_v = dir_v + excluded.dir_v,
       temp_sum = COALESCE(temp_sum, 0) + COALESCE(excluded.temp_sum, 0),
       hum_sum = COALESCE(hum_sum, 0) + COALESCE(excluded.hum_sum, 0),
       press_sum = COALESCE(press_sum, 0) + COALESCE(excluded.press_sum, 0),
       uv_max = MAX(COALESCE(uv_max, 0), COALESCE(excluded.uv_max, 0)),
       solar_sum = COALESCE(solar_sum, 0) + COALESCE(excluded.solar_sum, 0),
       rain_day_mm = COALESCE(excluded.rain_day_mm, rain_day_mm)`
  ).bind(minute, r.wind_kt, r.gust_kt, u, v, r.temp_c, r.humidity, r.pressure_hpa, r.uv, r.solar_wm2, r.rain_day_mm);
}

// ---------------------------------------------------------------------------
// Entrega
// ---------------------------------------------------------------------------

async function getNow(env) {
  const row = await env.DB.prepare('SELECT * FROM readings ORDER BY ts DESC LIMIT 1').first();
  if (!row) return { online: false, reading: null };
  delete row.batt_low; // solo para los avisos privados
  const age = Date.now() - row.ts;
  const stats = await cached('quality', 60000, () =>
    env.DB.prepare(
      `SELECT COUNT(*) AS n, COUNT(DISTINCT wind_kt) AS distinct_wind, COUNT(DISTINCT dir) AS distinct_dir, MAX(wind_kt) AS max_wind
       FROM readings WHERE ts > ?`
    ).bind(Date.now() - 30 * 60 * 1000).first()
  );
  const issues = qualityIssues(stats, row);
  return {
    online: age < OFFLINE_AFTER_MS,
    age_s: Math.round(age / 1000),
    // reliable = false si hay que desconfiar del viento (sensor atascado)
    quality: { reliable: !issues.some((i) => i.endsWith('congelado') || i.endsWith('congelada')), issues },
    // test = true si el dato viene de un simulador (los simuladores se identifican en stationtype)
    test: /SIMUL/i.test(row.source || ''),
    reading: row,
  };
}

async function get24h(env, params) {
  const to = Date.now();
  return minutesBetween(env, to - 24 * 3600 * 1000, to, params);
}

async function getHistory(env, params) {
  const to = Number(params.get('to')) || Date.now();
  let from = Number(params.get('from')) || to - 24 * 3600 * 1000;
  if (to - from > MAX_HISTORY_MS) from = to - MAX_HISTORY_MS;
  return minutesBetween(env, from, to, params);
}

async function minutesBetween(env, from, to, params) {
  const step = Math.min(Math.max(parseInt(params.get('step'), 10) || 1, 1), 60);
  const { results } = await env.DB.prepare(
    'SELECT * FROM minutes WHERE minute >= ? AND minute <= ? ORDER BY minute'
  ).bind(from, to).all();
  return { from, to, step_min: step, points: groupMinutes(results || [], step) };
}

// Convierte filas de "minutes" en puntos legibles, agrupando de step en step minutos.
export function groupMinutes(rows, step) {
  const buckets = new Map();
  for (const m of rows) {
    const key = Math.floor(m.minute / (step * 60000)) * step * 60000;
    let b = buckets.get(key);
    if (!b) {
      b = { t: key, n: 0, wind_sum: 0, wind_max: 0, gust_max: 0, u: 0, v: 0, temp_sum: 0, hum_sum: 0, press_sum: 0, uv_max: 0, rain: null };
      buckets.set(key, b);
    }
    b.n += m.n;
    b.wind_sum += m.wind_sum;
    b.wind_max = Math.max(b.wind_max, m.wind_max || 0);
    b.gust_max = Math.max(b.gust_max, m.gust_max || 0);
    b.u += m.dir_u;
    b.v += m.dir_v;
    b.temp_sum += m.temp_sum || 0;
    b.hum_sum += m.hum_sum || 0;
    b.press_sum += m.press_sum || 0;
    b.uv_max = Math.max(b.uv_max, m.uv_max || 0);
    if (m.rain_day_mm !== null && m.rain_day_mm !== undefined) b.rain = m.rain_day_mm;
  }
  const r1 = (x) => Math.round(x * 10) / 10;
  return [...buckets.values()].map((b) => ({
    t: b.t,
    wind_kt: r1(b.wind_sum / b.n),
    wind_max_kt: r1(b.wind_max),
    gust_kt: r1(b.gust_max),
    dir: Math.round(((Math.atan2(b.u, b.v) * 180) / Math.PI + 360) % 360),
    temp_c: r1(b.temp_sum / b.n),
    humidity: Math.round(b.hum_sum / b.n),
    pressure_hpa: r1(b.press_sum / b.n),
    uv: b.uv_max,
    rain_day_mm: b.rain,
  }));
}

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

// Compara sin delatar por el tiempo cuántos caracteres coinciden
function sameText(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// ---------------------------------------------------------------------------
// AEMET OpenData (uso comercial permitido citando la fuente). La clave va en el secreto AEMET_API_KEY
// y nunca sale del servidor. Cada petición devuelve primero un enlace "datos" que hay que pedir después.
// ---------------------------------------------------------------------------
const AEMET = 'https://opendata.aemet.es/opendata/api';
const AEMET_MUNICIPIO = '21060'; // Punta Umbría (código INE)
const AEMET_RADARES = ['se', 'sv', 'sa']; // radar regional de Sevilla (se prueba en este orden)
const DIRS = { N: 0, NE: 45, E: 90, SE: 135, S: 180, SO: 225, O: 270, NO: 315 };

async function aemetGet(env, path) {
  // AEMET a veces rechaza peticiones sin navegador ("User-Agent") o falla a la primera: se reintenta una vez.
  const head = { api_key: env.AEMET_API_KEY, Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (compatible; viento-punta-umbria)' };
  let last;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${AEMET}${path}`, { headers: head });
      if (!r.ok) throw new Error(`AEMET ${r.status}`);
      const meta = await r.json();
      if (!meta || !meta.datos) throw new Error(`AEMET sin datos: ${meta && (meta.descripcion || meta.estado)}`);
      const d = await fetch(meta.datos, { headers: { 'User-Agent': head['User-Agent'] } });
      if (!d.ok) throw new Error(`AEMET datos ${d.status}`);
      return d;
    } catch (e) { last = e; }
  }
  throw last;
}

// Texto en ISO-8859-15 (como lo sirve AEMET) a cadena
function latin1(buf) {
  const b = new Uint8Array(buf); let s = '';
  for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192));
  return s;
}

// Código de cielo de AEMET ("12", "14n", "25"...) a nubosidad aproximada en %.
// Primera cifra = tipo (1 sin lluvia, 2-7 con lluvia/tormenta/nieve, 8 niebla); segunda = cuánto cubre.
export function skyCloud(code) {
  const c = String(code || '').replace(/\D/g, '');
  if (c.length < 2) return null;
  if (c[0] === '8') return 100;
  if (c === '17') return 30; // nubes altas
  return { 1: 0, 2: 20, 3: 40, 4: 65, 5: 85, 6: 100, 7: 30 }[c[1]] ?? null;
}

// Predicción horaria del municipio, simplificada: horas locales con viento y racha en nudos,
// dirección en grados, temperatura y probabilidad de lluvia.
export function parseAemetHoraria(data) {
  const p = Array.isArray(data) ? data[0] : data;
  const out = [];
  for (const dia of (p && p.prediccion && p.prediccion.dia) || []) {
    const day = String(dia.fecha).slice(0, 10);
    const hours = {};
    const h = (per) => (hours[per] = hours[per] || { t: `${day}T${per}:00` });
    for (const v of dia.vientoAndRachaMax || []) {
      if (!v.periodo) continue;
      const o = h(v.periodo);
      if (v.velocidad) {
        o.wind_kt = Math.round((Number(v.velocidad[0]) / 1.852) * 10) / 10;
        const d = v.direccion && v.direccion[0];
        o.dir = d in DIRS ? DIRS[d] : null;
      } else if (v.value !== undefined) o.gust_kt = Math.round((Number(v.value) / 1.852) * 10) / 10;
    }
    for (const v of dia.temperatura || []) if (v.periodo) h(v.periodo).temp = Number(v.value);
    for (const v of dia.estadoCielo || []) if (v.periodo) { const o = h(v.periodo); o.sky = v.descripcion || ''; o.cloud = skyCloud(v.value); }
    for (const v of dia.humedadRelativa || []) if (v.periodo) h(v.periodo).hum = Number(v.value);
    // la probabilidad de lluvia viene por tramos ("0814" = de 08 a 14 h): se reparte a cada hora
    for (const v of dia.probPrecipitacion || []) {
      const per = String(v.periodo || '');
      if (per.length !== 4) continue;
      const a = Number(per.slice(0, 2)), b = Number(per.slice(2, 4)) || 24;
      for (const k of Object.keys(hours)) {
        const n = Number(k);
        if (b > a ? n >= a && n < b : n >= a || n < b) hours[k].rain_prob = Number(v.value);
      }
    }
    Object.keys(hours).sort().forEach((k) => out.push(hours[k]));
  }
  return { source: 'AEMET', hours: out };
}

async function aemetForecast(env) {
  const r = await aemetGet(env, `/prediccion/especifica/municipio/horaria/${AEMET_MUNICIPIO}`);
  return parseAemetHoraria(JSON.parse(latin1(await r.arrayBuffer())));
}

let radarCode = null;
async function aemetRadar(env) {
  for (const code of radarCode ? [radarCode] : AEMET_RADARES) {
    try {
      const r = await aemetGet(env, `/red/radar/regional/${code}`);
      if (!r.ok) continue;
      const type = r.headers.get('Content-Type') || 'image/gif';
      if (!type.startsWith('image/')) continue;
      radarCode = code;
      return { bytes: await r.arrayBuffer(), type, code };
    } catch (err) { console.error('Radar AEMET', code, err && err.message); }
  }
  return null;
}

// ---------------------------------------------------------------------------
// Previsión de lluvia del modelo HARMONIE-AROME de AEMET (imágenes de su web, citando la fuente).
// Lluvia en 1 hora, Península y Baleares, en Web Mercator (EPSG:3857). Pasadas 00, 06, 12 y 18 UTC.
// ---------------------------------------------------------------------------
const HARM = 'https://www.aemet.es/es/api-eltiempo/modelo-harmonie/imagen-modelo/61/PB/';
const HARM_HEAD = { 'User-Agent': 'Mozilla/5.0 (compatible; viento-punta-umbria)' };
const HARM_NAME = /^fc\d{10}\+\d{3}h00m_61_\d{1,2}-\d{1,2}_1HH_61_3857\.tif_color\.png$/;
export const harmName = (run, L) => `fc${run}+${String(L).padStart(3, '0')}h00m_61_${L - 1}-${L}_1HH_61_3857.tif_color.png`;

// Esquina y tamaño de píxel de un GeoTIFF (solo la cabecera): [minX, minY, maxX, maxY]
export function geoTiffBounds(buf) {
  const v = new DataView(buf);
  const le = v.getUint16(0) === 0x4949;
  if (v.getUint16(2, le) !== 42) throw new Error('No es un TIFF clásico');
  const ifd = v.getUint32(4, le), n = v.getUint16(ifd, le);
  const size = { 3: 2, 4: 4, 12: 8 };
  const tags = {};
  for (let k = 0; k < n; k++) {
    const e = ifd + 2 + k * 12, tag = v.getUint16(e, le), type = v.getUint16(e + 2, le), count = v.getUint32(e + 4, le);
    const bytes = (size[type] || 1) * count, off = bytes <= 4 ? e + 8 : v.getUint32(e + 8, le);
    const read = (i) => (type === 3 ? v.getUint16(off + i * 2, le) : type === 4 ? v.getUint32(off + i * 4, le) : type === 12 ? v.getFloat64(off + i * 8, le) : null);
    if ([256, 257, 33550, 33922].includes(tag)) tags[tag] = Array.from({ length: Math.min(count, 6) }, (_, i) => read(i));
  }
  const [w] = tags[256], [h] = tags[257], [sx, sy] = tags[33550], [i, j, , X, Y] = tags[33922];
  const minX = X - i * sx, maxY = Y + j * sy;
  return [minX, maxY - h * sy, minX + w * sx, maxY];
}

async function harmExists(name, log) {
  try {
    const r = await fetch(HARM + name, { headers: HARM_HEAD, cf: { cacheTtl: 600, cacheEverything: true } });
    const type = r.headers.get('Content-Type') || '';
    const ok = r.ok && type.startsWith('image');
    if (r.body) r.body.cancel();
    if (log) log.push(`${name.slice(0, 16)}: ${r.status} ${type.split(';')[0]}`);
    return ok;
  } catch (e) { if (log) log.push(`${name.slice(0, 16)}: ${e && e.message}`); return false; }
}

let harmBounds = null;
async function harmonieIndex() {
  const H = 3600000, now = Date.now(), last = Math.floor(now / (6 * H)) * 6 * H, log = [];
  for (let k = 0; k < 4; k++) {
    const runMs = last - k * 6 * H, run = new Date(runMs).toISOString().slice(0, 13).replace(/\D/g, '');
    const first = Math.max(1, Math.ceil((now - runMs) / H));
    if (first > 47 || !(await harmExists(harmName(run, first), log))) continue;
    if (!harmBounds) {
      const r = await fetch(HARM + harmName(run, first).replace('_color.png', ''), { headers: { ...HARM_HEAD, Range: 'bytes=0-65535' } });
      log.push(`tif: ${r.status} ${r.headers.get('Content-Type') || ''}`);
      if (!r.ok || !r.body) { if (r.body) r.body.cancel(); continue; }
      const reader = r.body.getReader(); const parts = []; let got = 0;
      while (got < 65536) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; }
      reader.cancel();
      const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
      try { harmBounds = geoTiffBounds(all.buffer); } catch (e) { log.push(`tif: ${e && e.message}`); }
      if (!harmBounds) continue;
    }
    const frames = [];
    for (let L = first; L < Math.min(first + 12, 49); L++) frames.push({ t: runMs + L * H, name: harmName(run, L) });
    return { run, bounds: harmBounds, frames, source: 'AEMET HARMONIE-AROME' };
  }
  return { run: null, frames: [], log }; // log: qué contestó AEMET (para ver por qué no hay imágenes)
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const h = { Vary: 'Origin' };
  if (origin && allowed.includes(origin)) {
    h['Access-Control-Allow-Origin'] = origin;
    h['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    h['Access-Control-Allow-Headers'] = 'Content-Type, X-Stats-Key';
  }
  return h;
}

function json(data, cors, maxAge = 0, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      ...cors,
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
    },
  });
}

// ---------------------------------------------------------------------------
// Récords históricos de temperatura
// ---------------------------------------------------------------------------

// Se queda con el valor más extremo de los dos (para 'temp_min' el menor, para 'temp_max' el mayor).
export function mergeRecord(key, old, cand) {
  if (!cand || cand.value === null || cand.value === undefined) return old || null;
  if (!old) return cand;
  const better = key === 'temp_min' ? cand.value < old.value : cand.value > old.value;
  return better ? cand : old;
}

async function readRecords(env) {
  const { results } = await env.DB.prepare('SELECT key, value, ts FROM records').all();
  const out = {};
  for (const r of results || []) out[r.key] = { value: r.value, ts: r.ts };
  return out;
}

// Busca mínima y máxima en las medias por minuto desde `since` y actualiza la tabla si hay récord nuevo.
async function refreshRecords(env, since) {
  const pick = (order) => env.DB.prepare(
    `SELECT minute AS ts, ROUND(temp_sum * 1.0 / n, 1) AS value FROM minutes
     WHERE minute >= ? AND n > 0 AND temp_sum IS NOT NULL ORDER BY value ${order} LIMIT 1`,
  ).bind(since).first();
  const [lo, hi] = await Promise.all([pick('ASC'), pick('DESC')]);
  const current = await readRecords(env);
  const stmts = [];
  for (const [key, cand] of [['temp_min', lo], ['temp_max', hi]]) {
    const best = mergeRecord(key, current[key], cand);
    if (best && best !== current[key]) {
      stmts.push(env.DB.prepare('INSERT INTO records (key, value, ts) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, ts = excluded.ts').bind(key, best.value, best.ts));
    }
  }
  if (stmts.length) await env.DB.batch(stmts);
}

async function getRecords(env) {
  let rec = await readRecords(env);
  if (!rec.temp_min || !rec.temp_max) { // primera vez: recorre todo el histórico una sola vez
    await refreshRecords(env, 0);
    rec = await readRecords(env);
  }
  return { temp_min: rec.temp_min || null, temp_max: rec.temp_max || null };
}

// ---------------------------------------------------------------------------
// Estadísticas de uso (anónimas: sin cookies, sin IP, sin identificadores)
// ---------------------------------------------------------------------------
const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|curl|wget|python|node-fetch/i;
const clip = (v, n) => (typeof v === 'string' && v ? v.slice(0, n) : null);

// Limpia lo que manda la web: solo se guardan valores conocidos y cortos.
export function cleanHit(body, cf = {}) {
  const kind = ['visit', 'ad_view', 'ad_click'].includes(body.k) ? body.k : null;
  if (!kind) return null;
  const secs = Number(body.s);
  let ref = null;
  try { ref = body.r ? new URL(body.r).hostname.replace(/^www\./, '').slice(0, 60) : null; } catch { ref = null; }
  return {
    kind,
    first: body.f ? 1 : 0,
    seconds: kind === 'visit' && Number.isFinite(secs) ? Math.max(0, Math.min(4 * 3600, Math.round(secs))) : null,
    country: clip(cf.country, 2),
    region: clip(cf.region, 40),
    lang: /^[a-z]{2}$/.test(body.l || '') ? body.l : null,
    device: ['movil', 'tablet', 'ordenador'].includes(body.d) ? body.d : null,
    app: body.a ? 1 : 0,
    referrer: ref,
    host: clip(body.h, 60),
    item: kind === 'visit' ? null : clip(body.i, 60),
  };
}

async function recordHit(request, env, cors) {
  const ok = new Response(null, { status: 204, headers: cors });
  if (BOT_RE.test(request.headers.get('User-Agent') || '')) return ok;
  let body;
  try { body = JSON.parse((await request.text()).slice(0, 2000)); } catch { return ok; }
  const h = cleanHit(body, request.cf || {});
  if (!h) return ok;
  await env.DB.prepare(
    `INSERT INTO visits (ts, kind, first, seconds, country, region, lang, device, app, referrer, host, item)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(Date.now(), h.kind, h.first, h.seconds, h.country, h.region, h.lang, h.device, h.app, h.referrer, h.host, h.item).run();
  return ok;
}

async function getStats(env, days) {
  const since = Date.now() - days * 86400000;
  const all = (sql) => env.DB.prepare(sql).bind(since).all().then((r) => r.results || []);
  // Día y hora en hora de España (aprox.: UTC+1; en verano el pico sale una hora antes)
  const [byDay, totals, countries, regions, langs, devices, refs, hours, ads] = await Promise.all([
    all(`SELECT date((ts + 3600000) / 1000, 'unixepoch') AS day, SUM(first) AS visits, SUM(COALESCE(seconds, 0)) AS seconds
         FROM visits WHERE kind = 'visit' AND ts >= ? GROUP BY day ORDER BY day`),
    all(`SELECT SUM(first) AS visits, SUM(COALESCE(seconds, 0)) AS seconds, SUM(CASE WHEN first = 1 AND app = 1 THEN 1 ELSE 0 END) AS app_visits
         FROM visits WHERE kind = 'visit' AND ts >= ?`),
    all(`SELECT country AS k, SUM(first) AS n FROM visits WHERE kind = 'visit' AND ts >= ? GROUP BY k ORDER BY n DESC LIMIT 10`),
    all(`SELECT region AS k, SUM(first) AS n FROM visits WHERE kind = 'visit' AND ts >= ? AND country = 'ES' GROUP BY k ORDER BY n DESC LIMIT 10`),
    all(`SELECT lang AS k, SUM(first) AS n FROM visits WHERE kind = 'visit' AND ts >= ? GROUP BY k ORDER BY n DESC LIMIT 10`),
    all(`SELECT device AS k, SUM(first) AS n FROM visits WHERE kind = 'visit' AND ts >= ? GROUP BY k ORDER BY n DESC`),
    all(`SELECT referrer AS k, SUM(first) AS n FROM visits WHERE kind = 'visit' AND ts >= ? GROUP BY k ORDER BY n DESC LIMIT 10`),
    all(`SELECT CAST(strftime('%H', (ts + 3600000) / 1000, 'unixepoch') AS INTEGER) AS k, SUM(first) AS n
         FROM visits WHERE kind = 'visit' AND ts >= ? GROUP BY k ORDER BY k`),
    all(`SELECT item AS k, SUM(kind = 'ad_view') AS views, SUM(kind = 'ad_click') AS clicks
         FROM visits WHERE kind IN ('ad_view', 'ad_click') AND ts >= ? GROUP BY k ORDER BY views DESC`),
  ]);
  const t = totals[0] || {};
  return {
    days, since,
    visits: t.visits || 0,
    avg_seconds: t.visits ? Math.round((t.seconds || 0) / t.visits) : 0,
    app_share: t.visits ? Math.round(((t.app_visits || 0) / t.visits) * 100) : 0,
    by_day: byDay, countries, regions_es: regions, langs, devices, referrers: refs, hours, ads,
  };
}

// ---------------------------------------------------------------------------
// Baterías y avisos privados por Telegram
// ---------------------------------------------------------------------------
// Las estaciones Ecowitt mandan campos *batt*: unos son 0/1 (1 = baja), otros nivel 0-5 y otros voltios.
const BATT_FLAG = /^(wh65|wh24|wh25|wh26|wh32)batt$|^batt\d+$/;
const BATT_LEVEL = /pm25batt|leakbatt|wh57batt|co2_batt|wh45batt|lds_batt/;
export function lowBatteries(f) {
  const low = [];
  for (const [k, raw] of Object.entries(f || {})) {
    if (!/batt/i.test(k)) continue;
    const v = Number(String(raw).replace(',', '.'));
    if (!Number.isFinite(v)) continue;
    const isLow = BATT_FLAG.test(k) ? v >= 1 : BATT_LEVEL.test(k) ? v <= 1 : v > 0 && (v >= 2 ? v < 2.4 : v < 1.2);
    if (isLow) low.push(k);
  }
  return low;
}

async function telegram(env, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return false;
  const res = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: String(env.TELEGRAM_CHAT_ID).trim(), text }),
  });
  if (!res.ok) console.error('Telegram:', res.status, await res.text());
  return res.ok;
}

const OFFLINE_ALERT_MS = 30 * 60 * 1000;
const SENSOR_NAMES = { wh65batt: 'sensor exterior (viento, lluvia, temperatura)', wh25batt: 'sensor interior', wh80batt: 'anemómetro ultrasónico', wh90batt: 'sensor exterior' };

// Decide qué avisar comparando con lo ya avisado (tabla records, claves alert_*). Devuelve los mensajes.
export function alertDecisions(row, state, now) {
  const msgs = [], next = { ...state };
  if (!row) return { msgs, next };
  const hhmm = new Date(row.ts).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });
  const simulated = /SIMUL/i.test(row.source || '');
  const off = now - row.ts > OFFLINE_ALERT_MS;
  if (off && !simulated && !state.offline) { msgs.push(`⚠️ La estación no envía datos desde las ${hhmm}.`); next.offline = 1; }
  if (!off && state.offline) { msgs.push('✅ La estación vuelve a enviar datos.'); next.offline = 0; }
  const low = (row.batt_low || '').split(',').filter(Boolean);
  if (low.length && !state.batt) { msgs.push(`🔋 Batería baja: ${low.map((k) => SENSOR_NAMES[k] || k).join(', ')}. Conviene cambiarla pronto.`); next.batt = 1; }
  if (!low.length && state.batt && !off) { msgs.push('🔋 Batería otra vez bien.'); next.batt = 0; }
  return { msgs, next };
}

async function checkAlerts(env) {
  if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
  const row = await env.DB.prepare('SELECT ts, source, batt_low FROM readings ORDER BY ts DESC LIMIT 1').first();
  const { results } = await env.DB.prepare("SELECT key, value FROM records WHERE key LIKE 'alert_%'").all();
  const state = {};
  for (const r of results || []) state[r.key.slice(6)] = r.value;
  const { msgs, next } = alertDecisions(row, state, Date.now());
  for (const m of msgs) await telegram(env, m);
  const changed = Object.keys(next).filter((k) => next[k] !== state[k]);
  if (changed.length) {
    await env.DB.batch(changed.map((k) => env.DB.prepare(
      'INSERT INTO records (key, value, ts) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, ts = excluded.ts',
    ).bind(`alert_${k}`, next[k], Date.now())));
  }
}
