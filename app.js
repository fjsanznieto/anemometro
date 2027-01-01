// Viento Punta Umbría: lee el servidor propio (estación, previsión de AEMET y mar de Copernicus). El sol se calcula aquí.
'use strict';

const WORKER_URL = 'https://punta-umbria-windts.javisanz-984.workers.dev';
const CONFIG = {
  // Desde GitHub Pages o en local se usa el servidor; si la web la sirve el propio Worker, su misma dirección.
  API: /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname) ? WORKER_URL : location.origin,
  LAT: 37.17, LON: -6.96, TZ: 'Europe/Madrid',
  NOW_EVERY: 5000,          // dato actual
  CHART_EVERY: 60000,       // gráfica 24 h
  VERSION_EVERY: 60000,      // mira si hay una versión nueva de la web
  // PostHog: visitas, toques y grabaciones. Sin KEY está apagado. KEY es la clave pública del proyecto (phc_...).
  // RECORD true: aviso pequeño y se graba solo a quien acepta. false: nadie ve aviso, no se graba y no hay cookies.
  POSTHOG: { KEY: 'phc_p6GAmoLp3rUxJRRm6BjaNpAzd4TSXqoYfrd4CbGfkN3X', HOST: 'https://eu.i.posthog.com', RECORD: true },
};
// Permite probar contra otro servidor: index.html?api=http://localhost:8787
const apiParam = new URLSearchParams(location.search).get('api');
if (apiParam) CONFIG.API = apiParam.replace(/\/$/, '');

const $ = (id) => document.getElementById(id);
const fmt1 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '--' : (Math.round(v * 10) / 10).toLocaleString(LOCALE()));
const fmt0 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '--' : Math.round(v).toString());
const hhmm = (d) => d.toLocaleTimeString(LOCALE(), { hour: '2-digit', minute: '2-digit', timeZone: CONFIG.TZ });
const cardinal = (deg) => t('sectors')[Math.round(deg / 22.5) % 16];

const BEAUFORT = [1, 4, 7, 11, 17, 22, 28, 34, 41, 48, 56, 64];
const beaufort = (kt) => { let b = 0; while (b < BEAUFORT.length && kt >= BEAUFORT[b]) b++; return b; };
const windColor = (kt) => (kt < 8 ? '#94a3b8' : kt < 12 ? '#60a5fa' : kt < 19 ? '#22c55e' : kt < 25 ? '#eab308' : kt < 32 ? '#f97316' : '#ef4444');

// Valoración para kite en Punta Umbría. La playa mira al sur-suroeste:
// viento del norte (de tierra, "offshore") te aleja de la orilla y es peligroso.
// Orientación de la playa: hacia dónde mira (de dónde llega el viento de mar de frente). Punta Umbría mira al SSO.
const BEACH_FACING = 200;
// Viento respecto a la playa, según el ángulo entre su origen y la dirección a la que mira la playa.
function shoreRelation(dir) {
  if (dir === null || dir === undefined || Number.isNaN(dir)) return null;
  const a = Math.abs((((dir - BEACH_FACING) % 360) + 540) % 360 - 180); // 0 = de frente desde el mar, 180 = desde tierra
  if (a <= 30) return { k: 'on', t: 'Onshore', h: t('shoreOn') };
  if (a <= 67.5) return { k: 'sideon', t: 'Side-onshore', h: t('shoreSideOn') };
  if (a <= 112.5) return { k: 'side', t: 'Sideshore', h: t('shoreSide') };
  if (a <= 150) return { k: 'sideoff', t: 'Side-offshore', h: t('shoreSideOff') };
  return { k: 'off', t: 'Offshore', h: t('shoreOff') };
}

const KITE = {
  MIN: 8, GOOD_MIN: 13, GOOD_MAX: 24, STRONG_MAX: 31, // nudos
  GUSTY: 12,                              // racha - media que hace el viento muy irregular
};
function kiteRating(wind, gust, dir) {
  if (wind === null || wind === undefined) return { e: '·', t: '' };
  const sr = shoreRelation(dir);
  const offshore = sr !== null && (sr.k === 'off' || sr.k === 'sideoff'); // viento de tierra
  const g = gust ?? wind;
  if (wind > KITE.STRONG_MAX || g > KITE.STRONG_MAX + 7) return { e: '⛔', t: t('kTooStrong') };
  if (offshore && wind >= KITE.MIN) return { e: '⚠️', t: t('kOffshore') };
  if (wind < KITE.MIN) return { e: '😴', t: t('kLight') };
  if (g - wind > KITE.GUSTY) return { e: '😟', t: t('kGusty') };
  if (wind < KITE.GOOD_MIN) return { e: '🙂', t: t('kMarginal') };
  if (wind <= KITE.GOOD_MAX) return { e: '😀', t: t('kGood') };
  return { e: '😬', t: t('kStrong') };
}

// Otras actividades: playa (público general) y SUP. Un solo emoticono dice para qué es buen momento.
function nowExtras() {
  const r = state.now && state.now.online ? state.now.reading : null;
  const c = state.meteo && state.meteo.current;
  const air = r && r.temp_c !== null && r.temp_c !== undefined ? r.temp_c : c ? c.temperature_2m : null;
  const uv = r && r.uv !== null && r.uv !== undefined ? r.uv : c && c.uv_index !== undefined ? c.uv_index : null;
  let rain = null, waveH = null, waveP = null;
  rain = fcNow('precipitation_probability');
  let water = null;
  if (state.marine && state.marine.hourly) { const h = state.marine.hourly, i = hourIndex(h.time); waveH = h.wave_height[i]; waveP = h.wave_period ? h.wave_period[i] : null; water = h.sea_surface_temperature ? h.sea_surface_temperature[i] : null; }
  return { air, uv, rain, waveH, waveP, water, raining: !!(r && r.rain_rate_mm > 0) };
}
function beachRating(wind, gust) {
  if (wind === null || wind === undefined) return { e: '·', t: '' };
  const x = nowExtras(), g = gust ?? wind;
  if (x.raining || (x.rain !== null && x.rain >= 60)) return { e: '🌧️', t: t('bRain') };
  if (wind >= 20 || g >= 28) return { e: '😣', t: t('bWindy') };
  if (wind >= 12) return { e: '😐', t: t('bBreezy') };
  if (x.air !== null && x.air >= 35) return { e: '🥵', t: t('tHot') };
  if (x.air !== null && x.air < 12) return { e: '🥶', t: t('tCold') };
  if (x.air !== null && x.air < 18) return { e: '🧥', t: t('bCool') };
  if (x.uv !== null && x.uv >= 8) return { e: '😎', t: t('bUv') };
  return { e: '😀', t: t('bGood') };
}
function supRating(wind, gust, dir) {
  if (wind === null || wind === undefined) return { e: '·', t: '' };
  const x = nowExtras(), g = gust ?? wind;
  const sr = shoreRelation(dir);
  const offshore = sr !== null && (sr.k === 'off' || sr.k === 'sideoff');
  if (offshore && wind >= 6) return { e: '⚠️', t: t('sOffshore') };
  if (wind >= 14 || g >= 18) return { e: '⛔', t: t('sTooWindy') };
  const wh = x.waveH ?? 0;
  if (wh >= 1) return { e: '😟', t: t('sWaves') };
  if (wh >= 0.5) return { e: '😬', t: t('sChop') };
  if (wind >= 9 || g >= 13) return { e: '😬', t: t('sExpert') };
  if (wind >= 5) return { e: '🙂', t: t('sOk') };
  if (wh >= 0.3) return { e: '🙂', t: t('sSmallWaves') };
  return { e: '😀', t: t('sFlat') };
}
// Surf: hacen falta olas (mejor con periodo largo) y viento flojo o de tierra, que las deja limpias.
function surfRating(wind, gust, dir) {
  const x = nowExtras();
  if (x.waveH === null || x.waveH === undefined) return { e: '·', t: '' };
  const sr = shoreRelation(dir);
  const offshore = sr !== null && (sr.k === 'off' || sr.k === 'sideoff');
  if (x.waveH < 0.4) return { e: '😴', t: t('uFlat') };
  if (x.waveH >= 2.5) return { e: '😬', t: t('uBig') };
  if (wind !== null && wind >= 20) return { e: '😣', t: t('uWindy') };
  if (wind !== null && wind >= 8 && !offshore) return { e: '😐', t: t('uOnshore') };
  if (x.waveH >= 0.8 && (x.waveP === null || x.waveP >= 7)) return { e: '😀', t: t('uGood') };
  return { e: '🙂', t: t('uSmall') };
}
// En kite, surf y SUP la temperatura solo cuenta si el viento está bien (si el viento es peligroso, manda el viento).
function withTemperature(r) {
  if (r.e !== '😀' && r.e !== '🙂') return r;
  const x = nowExtras();
  if (x.water !== null && x.water !== undefined && x.water < 15) return { e: '🥶', t: t('tColdWater') };
  if (x.air !== null && x.air >= 35) return { e: '🥵', t: t('tHot') };
  return r;
}
// Elige la actividad para la que es buen momento ahora (las condiciones son casi excluyentes:
// mucho viento = kite; poco viento y buen tiempo = playa; poco viento y agua tranquila = SUP).
// Si no es buen momento para ninguna, enseña la cara del problema principal.
// SUP no tiene emoji: icono propio (persona de pie en la tabla con remo). ACT_TXT = versión en texto.
const ACT_ICON = { kite: '🪁', surf: '🏄', sup: '<svg class="supicon" viewBox="0 0 24 24" aria-label="SUP"><path d="M1 22.3c2 1.2 4 1.2 6 0s4-1.2 6 0 4 1.2 6 0 3-1 4-.4" fill="none" stroke="#38bdf8" stroke-width="1.4" stroke-linecap="round"/><path d="M2 19.6h20c-.6 1.3-2 1.9-4 1.9H5.5c-1.8 0-3-.6-3.5-1.9z" fill="#f59e0b"/><line x1="18.2" y1="1.6" x2="15.4" y2="19" stroke="#cbd5e1" stroke-width="1.2" stroke-linecap="round"/><path d="M15.1 16.6l1.3.2-.6 3.6-1.3-.2z" fill="#64748b"/><path d="M10.2 13.6l-1.6 5.6M11.6 13.6l1.4 5.6" stroke="#1e40af" stroke-width="2" stroke-linecap="round"/><path d="M10.9 7.6v6" stroke="#f97316" stroke-width="3.2" stroke-linecap="round"/><path d="M11.2 8.6l6.2-3.4M11.2 10.4l5.4 2.2" stroke="#f5c08a" stroke-width="1.5" stroke-linecap="round"/><circle cx="10.9" cy="4.6" r="2.2" fill="#f5c08a"/></svg>', beach: '🏖️' };
const ACT_TXT = { ...ACT_ICON, sup: 'SUP' };
function activityRating(wind, gust, dir) {
  if (wind === null || wind === undefined) return { e: '·', t: '', act: null, all: null };
  const r = { kite: withTemperature(kiteRating(wind, gust, dir)), beach: beachRating(wind, gust), sup: withTemperature(supRating(wind, gust, dir)), surf: withTemperature(surfRating(wind, gust, dir)) };
  const ok = (a, faces) => faces.includes(r[a].e);
  const order = [['kite', ['😀']], ['beach', ['😀', '😎']], ['surf', ['😀']], ['sup', ['😀']], ['kite', ['🙂']], ['surf', ['🙂']], ['sup', ['🙂']]];
  for (const [a, faces] of order) if (ok(a, faces)) return { e: ACT_TXT[a], t: r[a].t, act: a, all: r };
  // Ninguna: con viento manda el kite (fuerte, racheado, de tierra…); sin viento, la playa (lluvia, frío…)
  const a = wind >= KITE.MIN ? 'kite' : 'beach';
  return { ...r[a], act: a, all: r };
}

const state = { now: null, points: [], meteo: null, marine: null, chart: null, detailChart: null };

// ---------------------------------------------------------------------------
// Datos
// ---------------------------------------------------------------------------
async function getJSON(url, ms = 8000) {
  const r = await fetch(url, { signal: AbortSignal.timeout(ms), cache: 'no-store' });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

async function loadNow() {
  try {
    state.now = await getJSON(`${CONFIG.API}/api/now`);
  } catch (e) {
    console.warn('Sin respuesta del servidor', e);
    state.now = null;
  }
  renderWind();
}

// Gráfica de 24 h: la primera vez (y cada 30 min, por si acaso) se pide entera; el resto de veces
// solo los tramos nuevos desde el último punto, que es mucho menos.
let full24At = 0;
async function load24h() {
  try {
    const last = state.points.length ? state.points[state.points.length - 1].t : null;
    if (last === null || Date.now() - full24At > 30 * 60000 || Date.now() - last > 3 * 3600000) {
      const d = await getJSON(`${CONFIG.API}/api/24h?step=5`);
      state.points = d.points || [];
      full24At = Date.now();
    } else {
      const d = await getJSON(`${CONFIG.API}/api/history?from=${last}&step=5`);
      const from = Date.now() - 24 * 3600000;
      state.points = state.points.filter((p) => p.t < last && p.t >= from).concat(d.points || []);
    }
  } catch (e) { console.warn('Sin gráfica 24 h', e); }
  renderChart();
  renderWind();
  renderTemp();
}

// Versión nueva de la web: mira cada minuto (y al volver a la app) si los ficheros de la web han cambiado.
// Usa solo las cabeceras (ETag / Last-Modified), así no se descarga nada; si no las hay, compara el contenido.
// Si algo ha cambiado (se ha publicado una versión), recarga la página sola.
const WEB_FILES = ['index.html', 'app.js', 'i18n.js', 'style.css', 'sponsors.json'];
let webFingerprint = null;
async function fileSignature(f) {
  try {
    const r = await fetch(f, { method: 'HEAD', cache: 'no-store' });
    const sig = r.ok && (r.headers.get('etag') || r.headers.get('last-modified'));
    if (sig) return sig;
  } catch { /* sigue con el contenido */ }
  const r = await fetch(f, { cache: 'no-store' });
  if (!r.ok) throw new Error(String(r.status));
  let h = 0;
  for (const ch of await r.text()) h = (Math.imul(h, 31) + ch.codePointAt(0)) | 0;
  return String(h);
}
async function checkNewVersion() {
  try {
    const sig = (await Promise.all(WEB_FILES.map(fileSignature))).join('|');
    if (webFingerprint === null) { webFingerprint = sig; return; }
    if (sig === webFingerprint) return;
    // Evita bucles: no recarga dos veces hacia la misma versión ni más de una vez por minuto
    if (sessionStorage.getItem('reloadedTo') === sig) { webFingerprint = sig; return; }
    if (Date.now() - Number(sessionStorage.getItem('reloadedAt') || 0) < 60000) return;
    sessionStorage.setItem('reloadedTo', sig);
    sessionStorage.setItem('reloadedAt', String(Date.now()));
    location.reload();
  } catch (e) { /* sin conexión: ya se mirará luego */ }
}

// ---------------------------------------------------------------------------
// Estadísticas de uso anónimas: sin cookies ni identificadores. Al ocultar la web se envía
// cuánto tiempo ha estado a la vista, el idioma, el tipo de aparato y de qué web venía.
// El país lo añade el servidor. Sirve para enseñar el uso de la web a los anunciantes.
// ---------------------------------------------------------------------------
const track = { shownAt: document.hidden ? null : Date.now(), first: true };
function deviceKind() {
  const ua = navigator.userAgent;
  if (/iPad|Tablet/i.test(ua) || (/Android/i.test(ua) && !/Mobile/i.test(ua)) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'tablet';
  return /Mobi|iPhone|Android/i.test(ua) ? 'movil' : 'ordenador';
}
function sendHit(data) {
  if (new URLSearchParams(location.search).has('nostats')) return;
  const body = JSON.stringify({
    ...data, l: LANG, d: deviceKind(), h: location.host,
    a: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true ? 1 : 0,
    r: document.referrer && !document.referrer.startsWith(location.origin) ? document.referrer : '',
  });
  try { navigator.sendBeacon(`${CONFIG.API}/api/hit`, new Blob([body], { type: 'text/plain' })); } catch { /* sin red */ }
}
function visitSegmentEnd() {
  if (track.shownAt === null) return;
  const s = (Date.now() - track.shownAt) / 1000;
  track.shownAt = null;
  if (s < 1 && !track.first) return;
  sendHit({ k: 'visit', f: track.first ? 1 : 0, s });
  track.first = false;
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) visitSegmentEnd(); else if (track.shownAt === null) track.shownAt = Date.now();
});
window.addEventListener('pagehide', visitSegmentEnd);

// ---------------------------------------------------------------------------
// PostHog (CONFIG.POSTHOG). Mientras no se acepta el aviso funciona sin cookies ni grabaciones;
// al aceptar, guarda un identificador y graba la visita. En el proyecto de PostHog hay que activar
// "Cookieless tracking" y "Session replay". Con ?nostats, en local o con otro servidor (?api=) no se carga.
// ---------------------------------------------------------------------------
let phConsent = null; // null: PostHog no cargado; 'pending', 'granted' o 'denied'
function setupPosthog() {
  const { KEY, HOST, RECORD } = CONFIG.POSTHOG;
  if (!KEY || apiParam || /^localhost$|^127\./.test(location.hostname) || new URLSearchParams(location.search).has('nostats')) return;
  loadPosthogSnippet();
  window.posthog.init(KEY, {
    api_host: HOST,
    defaults: '2026-08-30',
    // Sin respuesta cuenta como "no": visitas anónimas, sin guardar nada en el aparato.
    ...(RECORD ? { cookieless_mode: 'on_reject', opt_out_capturing_by_default: true } : { cookieless_mode: 'always' }),
    loaded: (ph) => {
      if (!RECORD) return;
      phConsent = ph.get_explicit_consent_status();
      renderConsent();
    },
  });
}
// Aviso de grabaciones y, en el pie, el enlace para cambiar de idea.
function renderConsent(ask = phConsent === 'pending') {
  if (phConsent === null) return;
  const foot = document.querySelector('[data-i18n="privacy"]');
  if (foot) {
    foot.textContent = `${t(phConsent === 'granted' ? 'privacyRec' : 'privacy')} · `;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'linkbtn'; b.textContent = t('consentChange');
    b.addEventListener('click', () => renderConsent(true));
    foot.append(b);
  }
  let box = $('consent');
  if (!ask) { if (box) box.remove(); return; }
  if (!box) {
    box = document.createElement('section');
    box.id = 'consent'; box.className = 'consent';
    document.body.append(box);
  }
  box.setAttribute('aria-label', t('consentTitle'));
  box.innerHTML = '<p></p><div><button type="button" data-ok="0"></button><button type="button" data-ok="1"></button></div>';
  box.querySelector('p').textContent = t('consentText');
  for (const b of box.querySelectorAll('button')) {
    const ok = b.dataset.ok === '1';
    b.textContent = t(ok ? 'consentYes' : 'consentNo');
    b.addEventListener('click', () => answerConsent(ok));
  }
}
function answerConsent(ok) {
  const was = phConsent;
  phConsent = ok ? 'granted' : 'denied';
  if (ok) window.posthog.opt_in_capturing(); else window.posthog.opt_out_capturing();
  renderConsent(false);
  // Al retirar el permiso se recarga para cortar la grabación en el acto.
  if (was === 'granted' && !ok) location.reload();
}
// Cargador oficial de PostHog (posthog.com/docs/libraries/js), sin tocar.
function loadPosthogSnippet() {
  /* eslint-disable */
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);
  /* eslint-enable */
}

// ---------------------------------------------------------------------------
// Patrocinadores (sponsors.json). Se ven si 'enabled' es true, o con ?anuncio=1 para probar.
// ---------------------------------------------------------------------------
async function loadSponsor() {
  const preview = new URLSearchParams(location.search).get('anuncio') === '1';
  let cfg;
  try { cfg = await getJSON('sponsors.json'); } catch { return; }
  if (!cfg || !(cfg.enabled || preview)) return;
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: CONFIG.TZ });
  const list = (cfg.sponsors || []).filter((s) => (!s.from || s.from <= today) && (!s.to || s.to >= today));
  if (!list.length) return;
  const sp = list[Math.floor(Math.random() * list.length)]; // si hay varios, se turnan
  const el = $('sponsor');
  state.sponsor = sp;
  el.href = sp.url || '#';
  $('sp-logo').src = sp.logo || '';
  $('sp-name').textContent = sp.name;
  el.hidden = false;
  renderSponsorText();
  if (!preview) {
    sendHit({ k: 'ad_view', i: sp.name });
    el.addEventListener('click', () => sendHit({ k: 'ad_click', i: sp.name }));
  }
}
function renderSponsorText() {
  const sp = state.sponsor;
  if (sp) $('sp-text').textContent = (sp.text && (sp.text[LANG] || sp.text.es)) || '';
}

async function loadRecords() {
  try {
    state.records = await getJSON(`${CONFIG.API}/api/records`);
    renderTemp();
  } catch (e) { console.warn('Sin récords de temperatura', e); }
}

// Orto y ocaso (ecuación del amanecer, ~1 min de error) para un día local "YYYY-MM-DD"
function sunTimes(day) {
  const rad = Math.PI / 180, J0 = 2451545;
  const n = Math.round(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10), 12) / 864e5 + 2440587.5 - J0);
  const Js = n - CONFIG.LON / 360;
  const M = (357.5291 + 0.98560028 * Js) % 360;
  const C = 1.9148 * Math.sin(M * rad) + 0.02 * Math.sin(2 * M * rad) + 0.0003 * Math.sin(3 * M * rad);
  const L = (M + C + 180 + 102.9372) % 360;
  const Jt = J0 + Js + 0.0053 * Math.sin(M * rad) - 0.0069 * Math.sin(2 * L * rad);
  const d = Math.asin(Math.sin(L * rad) * Math.sin(23.4397 * rad)), lat = CONFIG.LAT * rad;
  const w = Math.acos((Math.sin(-0.833 * rad) - Math.sin(lat) * Math.sin(d)) / (Math.cos(lat) * Math.cos(d))) / rad;
  const ms = (J) => (J - 2440587.5) * 864e5;
  return { rise: new Date(ms(Jt - w / 360)), set: new Date(ms(Jt + w / 360)) };
}
const localStr = (d) => d.toLocaleString('sv-SE', { timeZone: CONFIG.TZ }).slice(0, 16).replace(' ', 'T');

// "state.meteo" con la forma de siempre, pero hecho con la previsión de AEMET (por nuestro servidor) y el sol calculado.
function buildMeteo() {
  const now = new Date();
  const days = [0, 1].map((k) => localStr(new Date(now.getTime() + k * 864e5)).slice(0, 10));
  const sun = days.map(sunTimes);
  const daily = { sunrise: sun.map((x) => localStr(x.rise)), sunset: sun.map((x) => localStr(x.set)), daylight_duration: sun.map((x) => (x.set - x.rise) / 1000) };
  const hrs = (state.aemet && state.aemet.hours) || [];
  const col = (k) => hrs.map((o) => (o[k] === undefined ? null : o[k]));
  const hourly = { time: hrs.map((o) => o.t), cloud_cover: col('cloud'), precipitation_probability: col('rain_prob'),
    wind_speed_10m: col('wind_kt'), wind_gusts_10m: col('gust_kt'), wind_direction_10m: col('dir') };
  let current = null;
  if (hrs.length) {
    const o = hrs[hourIndex(hourly.time)];
    current = { wind_speed_10m: o.wind_kt, wind_gusts_10m: o.gust_kt ?? null, wind_direction_10m: o.dir, temperature_2m: o.temp ?? null, relative_humidity_2m: o.hum ?? null };
  }
  state.meteo = { daily, hourly, current };
}

// Índice de la hora actual en una serie horaria (horas locales "YYYY-MM-DDTHH:00").
function hourIndex(times) {
  const nowLocal = new Date().toLocaleString('sv-SE', { timeZone: CONFIG.TZ }).slice(0, 13).replace(' ', 'T');
  const i = times.findIndex((t) => t.startsWith(nowLocal));
  return i < 0 ? 0 : i;
}
// Convierte "YYYY-MM-DDTHH:MM" (hora de Madrid) a Date.
function localToDate(s) {
  const guess = new Date(s + 'Z');
  const off = new Date(guess.toLocaleString('en-US', { timeZone: CONFIG.TZ })) - new Date(guess.toLocaleString('en-US', { timeZone: 'UTC' }));
  return new Date(guess - off);
}

// ---------------------------------------------------------------------------
// Pintar
// ---------------------------------------------------------------------------
// Hora corta; si no es de hoy, con el día delante (p. ej. «7 dic 14:05»).
function whenShort(d) {
  const day = (x) => x.toLocaleDateString('sv-SE', { timeZone: CONFIG.TZ });
  if (day(d) === day(new Date())) return hhmm(d);
  return `${d.toLocaleDateString(LOCALE(), { day: 'numeric', month: 'short', timeZone: CONFIG.TZ })} ${hhmm(d)}`;
}

function setStatus(kind, text) {
  const el = $('status');
  el.className = `status ${kind}`;
  el.querySelector('span').textContent = text;
}

function renderWind() {
  const st = state.now;
  let wind, gust, maxg, dir, model = false;

  const reliable = !(st && st.quality && st.quality.reliable === false);
  if (st && st.reading && st.online && reliable) {
    ({ wind_kt: wind, gust_kt: gust, max_gust_kt: maxg, dir } = st.reading);
    setStatus('live', `${st.test ? t('test') : t('live')} · ${hhmm(new Date(st.reading.ts))}`);
  } else if (state.meteo && state.meteo.current) {
    const c = state.meteo.current;
    wind = c.wind_speed_10m; gust = c.wind_gusts_10m; dir = c.wind_direction_10m; maxg = null; model = true;
    const ago = st && st.reading && st.online && !reliable ? ` · ${t('stationReview')}`
      : ''; // la hora del último dato va en el aviso morado
    setStatus('model', `${t('model')}${ago}`);
  } else {
    setStatus(st ? 'off' : 'wait', st ? t('noData') : t('connecting'));
  }
  if (maxg === null && state.points.length) maxg = Math.max(...todayPoints().map((p) => p.gust_kt));

  $('wind').textContent = fmt1(wind);
  $('wind').style.color = wind !== undefined ? windColor(wind) : '';
  // La flecha toma el mismo color que la fuerza del viento
  if (wind !== undefined && wind !== null) {
    const c = windColor(wind);
    $('arrow').style.fill = c;
    $('arrow').style.filter = `drop-shadow(0 0 6px ${c})`;
  }
  $('gust').textContent = fmt1(gust);
  $('maxgust').textContent = fmt1(maxg);
  if (dir !== undefined && dir !== null) {
    // La flecha sale del lado de donde viene el viento y apunta hacia el centro.
    $('arrow').style.transform = `rotate(${dir}deg)`;
    $('dirtxt').textContent = cardinal(dir);
    $('dirdeg').textContent = `${Math.round(dir)}°`;
    // Dirección escrita dentro de la flecha, a lo largo de ella, girada para que nunca quede boca abajo
    const fin = (((dir - 90) % 360) + 360) % 360;
    $('arrow-txt').textContent = `${cardinal(dir)} ${Math.round(dir)}°`;
    $('arrow-txt').setAttribute('transform', `rotate(${fin <= 90 || fin >= 270 ? -90 : 90} 0 -78)`);
  }
  const sr = shoreRelation(dir);
  $('shore').textContent = sr ? sr.t : '';
  $('shore').className = sr ? `shore-tag ${sr.k}` : 'shore-tag';
  $('shore').title = sr ? sr.h : '';
  const k = activityRating(wind, gust, dir);
  state.acts = k;
  $('kite-emoji').textContent = k.e;
  // Sin texto visible: la frase queda como ayuda al pasar el dedo o el ratón.
  $('kite').title = k.act ? `${t('act_' + k.act)}: ${k.t}` + (model && k.t ? ` (${t('modelLower')})` : '') : '';
  $('kite').setAttribute('aria-label', $('kite').title);
  // Pistas para cada actividad: icono + cara
  const nt = nightTip();
  $('acts').innerHTML = nt ? `<span class="act night" data-txt="${nt.e} ${t(nt.k)}" title="${t('nightAll')}">${nt.e} ${t(nt.k)}</span>` : k.all ? Object.keys(ACT_ICON).map((a) =>
    `<span class="act" data-txt="${ACT_TXT[a]}${k.all[a].e}" title="${t('act_' + a)}: ${k.all[a].t}">${ACT_ICON[a]}${k.all[a].e}</span>`).join('') : '';
  $('test-banner').hidden = !(st && st.online && st.test);
  // Aviso cuando no hay datos de la estación y se muestra el modelo de previsión.
  $('model-banner').hidden = !model;
  if (model) {
    const since = st && st.reading ? ` ${t('modelBannerSince', { t: whenShort(new Date(st.reading.ts)) })}` : '';
    $('model-banner').textContent = `${t('modelBanner')}${since}`;
  }
  renderDirRange();
  if (st && st.reading && st.online) renderTemp();
  const warn = st && st.quality && st.quality.issues && st.quality.issues.includes('racha_menor_que_media');
  $('gust').title = warn ? t('gustWarn') : '';
  renderCorners();
}

function todayPoints() {
  const today = new Date().toLocaleDateString('sv-SE', { timeZone: CONFIG.TZ });
  return state.points.filter((p) => new Date(p.t).toLocaleDateString('sv-SE', { timeZone: CONFIG.TZ }) === today);
}

// Mapa de calor sobre el anillo: 72 porciones de 5° con la última hora, suavizadas.
// Grosor e intensidad = cuánto tiempo ha soplado de ahí; color = fuerza media en esa dirección.
const HEAT_N = 72, HEAT_STEP = 360 / HEAT_N, HEAT_KERNEL = [0.25, 0.6, 1, 0.6, 0.25];
function renderDirRange() {
  const g = $('dir-heat');
  const pts = state.points.filter((p) => p.t > Date.now() - 3600000 && p.dir !== null && p.dir !== undefined);
  g.querySelectorAll('path').forEach((el) => el.remove());
  if (!pts.length) return;
  const n = new Array(HEAT_N).fill(0), sum = new Array(HEAT_N).fill(0), raw = new Array(HEAT_N).fill(0);
  const half = (HEAT_KERNEL.length - 1) / 2;
  for (const p of pts) {
    const i = Math.round(p.dir / HEAT_STEP) % HEAT_N;
    raw[i]++;
    HEAT_KERNEL.forEach((w, k) => {
      const j = (i + k - half + HEAT_N) % HEAT_N;
      n[j] += w; sum[j] += w * (p.wind_kt || 0);
    });
  }
  const max = Math.max(...n);
  const pol = (a, r) => [r * Math.sin((a * Math.PI) / 180), -r * Math.cos((a * Math.PI) / 180)];
  const f1 = (v) => v.toFixed(1);
  for (let i = 0; i < HEAT_N; i++) {
    const f = n[i] / max;
    if (f < 0.04) continue;
    const a0 = i * HEAT_STEP - HEAT_STEP / 2, a1 = a0 + HEAT_STEP;
    const ro = 101, ri = 101 - (5 + 13 * f);
    const [x0, y0] = pol(a0, ro), [x1, y1] = pol(a1, ro), [x2, y2] = pol(a1, ri), [x3, y3] = pol(a0, ri);
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    el.setAttribute('d', `M${f1(x0)},${f1(y0)} A${ro},${ro} 0 0 1 ${f1(x1)},${f1(y1)} L${f1(x2)},${f1(y2)} A${ri},${ri} 0 0 0 ${f1(x3)},${f1(y3)} Z`);
    el.setAttribute('class', 'heat');
    el.style.fill = windColor(sum[i] / n[i]);
    el.style.fillOpacity = (0.15 + 0.85 * f).toFixed(2);
    if (raw[i]) {
      const tt = document.createElementNS('http://www.w3.org/2000/svg', 'title');
      tt.textContent = `${Math.round(i * HEAT_STEP)}° · ${Math.round((100 * raw[i]) / pts.length)} % · ${Math.round(sum[i] / n[i])} kt`;
      el.appendChild(tt);
    }
    g.appendChild(el);
  }
}

// Sensación térmica: índice de calor con calor, sensación por viento con frío; si no, la temperatura.
function feelsLike(t, rh, kmh) {
  if (t === null || t === undefined) return null;
  if (t >= 27 && rh !== null && rh !== undefined) {
    const f = t * 9 / 5 + 32;
    const hi = -42.379 + 2.04901523 * f + 10.14333127 * rh - 0.22475541 * f * rh - 6.83783e-3 * f * f
      - 5.481717e-2 * rh * rh + 1.22874e-3 * f * f * rh + 8.5282e-4 * f * rh * rh - 1.99e-6 * f * f * rh * rh;
    return (hi - 32) * 5 / 9;
  }
  if (t <= 10 && kmh !== null && kmh > 4.8) {
    const v = Math.pow(kmh, 0.16);
    return 13.12 + 0.6215 * t - 11.37 * v + 0.3965 * t * v;
  }
  return t;
}

// UV (estación o, si no, previsión) con su color de riesgo, y lluvia medida por la estación.
const uvColor = (u) => (u < 3 ? '#4ade80' : u < 6 ? '#facc15' : u < 8 ? '#fb923c' : u < 11 ? '#f87171' : '#c084fc');
function renderUvRain() {
  const r = state.now && state.now.online ? state.now.reading : null;
  const c = state.meteo && state.meteo.current;
  const uv = r && r.uv !== null && r.uv !== undefined ? r.uv : c && c.uv_index !== undefined ? c.uv_index : null;
  // El índice UV en palabras (escala de la OMS): 0-2 bajo, 3-5 moderado, 6-7 alto, 8-10 muy alto, 11+ extremo.
  const lvl = uv === null ? null : uv < 2.5 ? 0 : uv < 5.5 ? 1 : uv < 7.5 ? 2 : uv < 10.5 ? 3 : 4;
  $('uv').textContent = lvl === null ? '--' : t('uvWords')[lvl];
  $('uv').style.color = uv === null ? '' : uvColor(uv);
  $('uv-wrap').title = lvl === null ? t('uvTitle') : `${t('uvTitle')} ${fmt0(uv)}: ${t('uvAdvice')[lvl]}`;
  const day = r ? r.rain_day_mm : null;
  $('rain-st').hidden = day === null || day === undefined;
  if (!$('rain-st').hidden) {
    $('rain').textContent = r.rain_rate_mm > 0 ? `${fmt1(r.rain_rate_mm)} mm/h · ${t('raining')}` : `${fmt1(day)} mm`;
  }
}

// Presión: en vez del número suelto, cómo cambia en las últimas 3 horas y qué suele significar.
// Baja rápido = llega viento o mal tiempo; sube = tiempo más estable.
function pressureTrend(press) {
  if (press === null || press === undefined) return null;
  const ago = Date.now() - 3 * 3600000;
  let past = null;
  const pts = state.points.filter((p) => p.pressure_hpa !== null && p.pressure_hpa !== undefined && Math.abs(p.t - ago) < 20 * 60000);
  if (pts.length) past = pts.reduce((a, b) => (Math.abs(b.t - ago) < Math.abs(a.t - ago) ? b : a)).pressure_hpa;
  if (past === null || past === undefined) return { d: null };
  return { d: press - past };
}
function renderPressure(press) {
  const tr = pressureTrend(press);
  const el = $('press'), lbl = $('press-lbl');
  el.className = '';
  if (!tr) { el.textContent = '--'; lbl.textContent = t('pressure'); return; }
  let key = 'pStable', cls = 'p-ok';
  if (tr.d !== null) {
    if (tr.d <= -3) { key = 'pFallFast'; cls = 'p-bad'; }
    else if (tr.d <= -1) { key = 'pFall'; cls = 'p-warn'; }
    else if (tr.d >= 1) { key = 'pRise'; cls = 'p-good'; }
  }
  const arrow = tr.d === null ? '' : tr.d <= -1 ? ' ↘' : tr.d >= 1 ? ' ↗' : '';
  el.textContent = tr.d === null ? `${fmt0(press)} hPa` : t(key) + arrow;
  el.className = tr.d === null ? '' : cls;
  lbl.textContent = tr.d === null ? t('pressure') : `${t('weatherWord')}:`;
  const dTxt = tr.d === null ? '' : ` (${tr.d > 0 ? '+' : ''}${fmt1(tr.d)} hPa ${t('in3h')})`;
  $('press-wrap').title = `${t('pressure')}: ${fmt0(press)} hPa${dTxt}. ${t('pressHelp')}`;
}

function renderTemp() {
  const r = state.now && state.now.online ? state.now.reading : null;
  const c = state.meteo && state.meteo.current;
  const air = r ? r.temp_c : c ? c.temperature_2m : null;
  const hum = r ? r.humidity : c ? c.relative_humidity_2m : null;
  const press = r ? r.pressure_hpa : null;
  let water = null;
  if (state.marine) { const h = state.marine.hourly; water = h.sea_surface_temperature[hourIndex(h.time)]; }
  $('air').textContent = air === null ? '--' : `${fmt1(air)}°`;
  $('water').textContent = water === null ? '--' : `${fmt1(water)}°`;
  $('hum').textContent = hum === null ? '--' : `${fmt0(hum)}%`;
  const windKmh = r ? r.wind_kt * 1.852 : c ? c.wind_speed_10m * 1.852 : null;
  const fl = feelsLike(air, hum, windKmh);
  $('feels').textContent = fl === null ? '--' : `${fmt1(fl)}°`;
  renderUvRain();
  renderPressure(press);
  // Mínima y máxima de hoy (aire)
  const temps = todayPoints().map((p) => p.temp_c).filter((t) => t !== null && !Number.isNaN(t));
  if (air !== null && r) temps.push(air);
  const tMin = temps.length ? Math.min(...temps) : null;
  const tMax = temps.length ? Math.max(...temps) : null;
  // Récords de siempre (del servidor). Si hoy se superan, manda lo de hoy.
  const rec = state.records || {};
  const rMin = rec.temp_min ? rec.temp_min.value : null;
  const rMax = rec.temp_max ? rec.temp_max.value : null;
  // Escala del tubo: de la mínima de siempre a la máxima de siempre (con un poco de margen),
  // así los valores de hoy no quedan apelotonados.
  const vals = [air, tMin, tMax, rMin, rMax].filter((v) => v !== null && v !== undefined && !Number.isNaN(v));
  let lo = vals.length ? Math.floor(Math.min(...vals) - 1) : 5;
  let hi = vals.length ? Math.ceil(Math.max(...vals) + 1) : 35;
  if (hi - lo < 12) { const mid = (hi + lo) / 2; lo = Math.floor(mid - 6); hi = Math.ceil(mid + 6); }
  const scale = (t) => Math.max(0, Math.min(100, ((t - lo) / (hi - lo)) * 100));
  if (air !== null) $('thermo-fill').style.height = `${Math.max(3, scale(air))}%`;
  // Números de la escala cada 5 °C (cada 10 si el rango es muy grande)
  const step = hi - lo > 30 ? 10 : 5;
  const ticks = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) ticks.push(`<span style="bottom:${scale(t)}%">${t}°</span>`);
  $('t-ticks').innerHTML = ticks.join('');
  // Marcas: hoy (color) y récords (gris, discontinuo). Si hoy iguala o bate el récord, se marca solo una vez.
  const marks = [
    ['t-max', tMax, `${t('today')} ${fmt1(tMax)}°`],
    ['t-min', tMin, `${t('today')} ${fmt1(tMin)}°`],
    ['t-rmax', rMax !== null && (tMax === null || rMax > tMax) ? rMax : null, `${t('rec')} ${fmt1(rMax)}°`],
    ['t-rmin', rMin !== null && (tMin === null || rMin < tMin) ? rMin : null, `${t('rec')} ${fmt1(rMin)}°`],
  ];
  const H = 150, GAP = 12; // alto del tubo en px y separación mínima entre textos
  const shown = [];
  for (const [id, val, txt] of marks) {
    const el = $(id);
    el.hidden = val === null;
    if (val === null) continue;
    el.style.bottom = `${scale(val)}%`;
    el.querySelector('span').textContent = txt;
    shown.push({ el, y: (scale(val) / 100) * H });
  }
  // Separa los textos que caerían encima unos de otros (la rayita se queda en su sitio)
  shown.sort((a, b) => a.y - b.y);
  const pos = shown.map((m) => m.y);
  for (let i = 1; i < pos.length; i++) pos[i] = Math.max(pos[i], pos[i - 1] + GAP);
  const over = pos.length ? Math.max(0, pos[pos.length - 1] - (H + 4)) : 0;
  for (let i = pos.length - 1; i >= 0; i--) {
    pos[i] -= over;
    if (i < pos.length - 1) pos[i] = Math.min(pos[i], pos[i + 1] - GAP);
  }
  shown.forEach((m, i) => { m.el.querySelector('span').style.top = `${m.y - pos[i]}px`; });
}

// Pleamares y bajamares a partir de la serie horaria del nivel del mar (interpolación parabólica).
function tideExtremes(times, levels) {
  const out = [];
  for (let i = 1; i < levels.length - 1; i++) {
    const [a, b, c] = [levels[i - 1], levels[i], levels[i + 1]];
    const high = b > a && b >= c, low = b < a && b <= c;
    if (!high && !low) continue;
    const den = a - 2 * b + c;
    const off = den ? (0.5 * (a - c)) / den : 0;
    const t = new Date(localToDate(times[i]).getTime() + off * 3600000);
    out.push({ t, h: b - 0.25 * (a - c) * off, high });
  }
  return out;
}

// Nivel de marea interpolado en un instante (y una hora después, para saber hacia dónde va).
function tideAt(ms) {
  const { time, sea_level_height_msl: lv } = state.marine.hourly;
  const xs = time.map((x) => localToDate(x).getTime());
  const at = (m) => {
    for (let i = 0; i < xs.length - 1; i++) {
      if (m >= xs[i] && m <= xs[i + 1] && lv[i] !== null && lv[i + 1] !== null) return lv[i] + ((lv[i + 1] - lv[i]) * (m - xs[i])) / (xs[i + 1] - xs[i]);
    }
    return null;
  };
  const y = at(ms), next = at(ms + 3600000);
  if (y === null || next === null) return null;
  return { y, next, ext: tideExtremes(time, lv) };
}

function renderTide() {
  if (!state.marine) return;
  const { time, sea_level_height_msl: lv } = state.marine.hourly;
  if (!lv || lv.every((v) => v === null)) return;
  const i = hourIndex(time);
  const nowMs = Date.now();
  // Nivel en este minuto (interpolado), igual que la gráfica y la esquina de la brújula;
  // antes se usaba el valor de la hora en punto y podía diferir hasta medio metro.
  const td = tideAt(nowMs);
  const now = td ? td.y : lv[i];
  const ext = tideExtremes(time, lv);
  const nextHigh = ext.find((e) => e.high && e.t > nowMs);
  const nextLow = ext.find((e) => !e.high && e.t > nowMs);
  const day = lv.slice(Math.max(0, i - 12), i + 13).filter((v) => v !== null);
  const min = Math.min(...day), max = Math.max(...day);
  $('tide-fill').style.height = `${max > min ? Math.round(((now - min) / (max - min)) * 100) : 50}%`;
  $('tide-now').textContent = `${fmt1(now)} m`;
  const nx = ext.find((e) => e.t > nowMs);
  const [arrow, ...word] = ((nx ? nx.high : (td ? td.next > now : lv[i + 1] > now)) ? t('rising') : t('falling')).split(' ');
  $('tide-trend').innerHTML = '';
  const ar = document.createElement('span'); ar.className = 'tide-arrow'; ar.textContent = arrow;
  $('tide-trend').append(ar, ` ${word.join(' ')}`);
  const lbl = (e) => (e ? `${hhmm(e.t)}\u2003${fmt1(e.h)} m` : '--');
  $('tide-next-high').textContent = lbl(nextHigh);
  $('tide-next-low').textContent = lbl(nextLow);
}

function moonPhase(date = new Date()) {
  const synodic = 29.530588853;
  const age = (((date - Date.UTC(2000, 0, 6, 18, 14)) / 86400000) % synodic + synodic) % synodic;
  const illum = (1 - Math.cos((2 * Math.PI * age) / synodic)) / 2;
  const icons = ['🌑', '🌒', '🌓', '🌔', '🌕', '🌖', '🌗', '🌘'];
  return { illum, icon: icons[Math.round((age / synodic) * 8) % 8] };
}

// Duración del crepúsculo civil (de -0,833° a -6° de altura del sol) para la fecha dada
function twilightMs(date) {
  const rad = Math.PI / 180, lat = CONFIG.LAT * rad;
  const day = (date - new Date(date.getFullYear(), 0, 0)) / 864e5;
  const decl = -23.44 * rad * Math.cos(2 * Math.PI / 365 * (day + 10));
  const ha = (h) => Math.acos(Math.max(-1, Math.min(1, (Math.sin(h * rad) - Math.sin(lat) * Math.sin(decl)) / (Math.cos(lat) * Math.cos(decl))))) / rad;
  return (ha(-6) - ha(-0.833)) * 4 * 60000;
}

// Cuatro esquinas de la brújula: tendencia, previsión a 3 h, marea y luz
// Etiqueta onshore/offshore: en la fila de abajo, centrada bajo la S. Si choca con la marea o la luz, se encoge.
function placeShore() {
  const box = document.querySelector('.shore-pos');
  if (!box) return;
  box.classList.remove('tight');
  const b = box.getBoundingClientRect();
  const hit = (id) => { if ($(id).hidden) return false; const r = $(id).getBoundingClientRect(); return r.right > b.left - 4 && r.left < b.right + 4; };
  if (hit('c-tide') || hit('c-light')) box.classList.add('tight');
}

function renderCorners() {
  const set = (id, html) => { const el = $(id); el.hidden = !html; el.innerHTML = html || ''; };
  const now = Date.now();
  // Tendencia: media de los últimos 10 min frente a la de hace 60-70 min (solo con datos reales)
  let trend = null;
  const st = state.now;
  if (st && st.online && state.points.length) {
    const ts = (p) => new Date(p.t).getTime();
    const L = ts(state.points[state.points.length - 1]);
    const avg = (a, b) => { const v = state.points.filter((p) => ts(p) > L - a && ts(p) <= L - b).map((p) => p.wind_kt); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
    const a = avg(10 * 60000, 0), b = avg(70 * 60000, 60 * 60000); // ahora frente a hace una hora
    if (now - L < 15 * 60000 && a !== null && b !== null) {
      const d = Math.round(a - b);
      const h1 = '<sup class="in1h">-1h</sup>';
      const arr = d >= 2 ? '<b class="tarr up">↑</b>' : d <= -2 ? '<b class="tarr down">↓</b>' : '<b class="tarr same">→</b>';
      const num = d === 0 ? '' : ` <span class="tnum ${d > 0 ? 'up' : 'down'}">${d > 0 ? '+' : ''}${d}</span> <small class="cu">kn</small>`;
      trend = `${d >= 2 ? '📈' : d <= -2 ? '📉' : '➖'}${h1} ${arr}${num}`; // icono + flecha + nudos que sube o baja
    }
  }
  set('c-trend', trend);
  // Previsión dentro de 1 hora
  let fc = null;
  {
    const s = fcSeries('wind_speed_10m'), x = now + 3600000;
    for (let i = 0; i < s.length - 1; i++) {
      if (x >= s[i].x && x <= s[i + 1].x) {
        const v = s[i].y + ((s[i + 1].y - s[i].y) * (x - s[i].x)) / (s[i + 1].x - s[i].x);
        fc = `🔮<sup class="in1h">+1h</sup> <span style="color:${windColor(v)}">${Math.round(v)}</span> <small class="cu">kn</small>`; break;
      }
    }
  }
  set('c-fc', fc);
  // Marea
  let tide = null;
  if (state.marine && state.marine.hourly && state.marine.hourly.sea_level_height_msl) {
    const td = tideAt(now);
    if (td) tide = `<svg class="sea" viewBox="0 0 24 16" aria-hidden="true"><path d="M1 5q2.75-3 5.5 0t5.5 0t5.5 0t5.5 0M1 11q2.75-3 5.5 0t5.5 0t5.5 0t5.5 0"/></svg>${td.next >= td.y ? '↑' : '↓'} ${fmt1(td.y)} <small class="cu">m</small>`;
  }
  set('c-tide', tide);
  // Luz
  let light = null;
  if (state.light) {
    const m = Math.max(0, Math.round(state.light.ms / 60000));
    const d = m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`;
    const rise = '<svg class="sunicon rise" viewBox="0 0 32 28" aria-hidden="true"><path class="ray" d="M16 2v3M6.5 6.5l2 2M25.5 6.5l-2 2M3 14h3M26 14h3"/><path class="disc" d="M9 16.5a7 7 0 0 1 14 0z"/><path class="hz" d="M2 17.5h28"/><path class="arr" d="M16 27v-6.5M12.5 24l3.5-3.5 3.5 3.5"/></svg>';
    light = `${state.light.day ? '☀️' : rise} ${d}`;
  }
  set('c-light', light);
  placeShore();
}

function renderDay() {
  const m = moonPhase();
  $('moon').textContent = `${Math.round(m.illum * 100)}%`;
  $('moon-icon').textContent = m.icon;
  $('moon-wrap').title = `${t('moonTitle')}: ${Math.round(m.illum * 100)}%`;
  if (!state.meteo) return;
  const d = state.meteo.daily;
  const rise = localToDate(d.sunrise[0]), set = localToDate(d.sunset[0]);
  $('sunrise').textContent = hhmm(rise);
  $('sunset').textContent = hhmm(set);
  // Luz que queda (o cuánto falta para que amanezca)
  const dur = (ms) => { const m = Math.max(0, Math.round(ms / 60000)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };
  const now = new Date();
  const nextRise = now < rise ? rise : d.sunrise[1] ? localToDate(d.sunrise[1]) : null;
  // Tras la puesta aún se ve: contamos hasta el final del crepúsculo civil (sol 6° bajo el horizonte)
  const dusk = new Date(set.getTime() + twilightMs(set));
  let txt;
  if (now >= rise && now < dusk) txt = t('daylightLeft', { d: dur(dusk - now) });
  else txt = nextRise ? t('sunriseIn', { d: dur(nextRise - now) }) : t('night');
  $('daylight').innerHTML = txt;
  state.light = now >= rise && now < dusk ? { day: true, ms: dusk - now } : nextRise ? { day: false, ms: nextRise - now } : null;
  renderCorners();
  $('daylight').title = t('daylightTotal', { d: dur(d.daylight_duration[0] * 1000) });
  const midnight = localToDate(d.sunrise[0].slice(0, 10) + 'T00:00');
  const pct = (t) => `${Math.max(0, Math.min(100, ((t - midnight) / 864000)))}%`;
  $('day-light').style.left = pct(rise);
  $('day-light').style.width = `${((set - rise) / 864000)}%`;
  $('day-now').style.left = pct(new Date());
  $('ds-rise').style.left = pct(rise); $('ds-rise').textContent = hhmm(rise);
  $('ds-set').style.left = pct(set); $('ds-set').textContent = hhmm(set);
  const hi = hourIndex(state.meteo.hourly.time);
  $('clouds').textContent = `${fmt0(state.meteo.hourly.cloud_cover[hi])}%`;
  $('rainprob').textContent = `${fmt0(fcNow('precipitation_probability'))}%`;
}

function renderWaves() {
  if (!state.marine) return;
  const h = state.marine.hourly, i = hourIndex(h.time);
  $('wave-h').textContent = h.wave_height[i] === null ? '--' : `${fmt1(h.wave_height[i])} m`;
  $('wave-p').textContent = h.wave_period[i] === null ? '--' : `${fmt0(h.wave_period[i])} s`;
  const d = h.wave_direction[i];
  if (d !== null) {
    $('wave-d').textContent = `${cardinal(d)} ${Math.round(d)}°`;
    const fin = (((d - 90) % 360) + 360) % 360; // texto a lo largo de la flecha, nunca boca abajo
    $('wave-arrow-txt').textContent = `${cardinal(d)} ${Math.round(d)}°`;
    $('wave-arrow-txt').setAttribute('transform', `rotate(${fin <= 90 || fin >= 270 ? -90 : 90} 0 -70)`);
    $('wave-arrow').style.transform = `rotate(${d}deg)`; // en el borde, del lado de donde vienen, apuntando hacia dentro
  }
}

// ---------------------------------------------------------------------------
// Gráficas
// ---------------------------------------------------------------------------
// Día corto ("mar 8") y etiquetas del eje: la hora, y debajo el día cuando cambia (o en la primera)
const dayShort = (d) => d.toLocaleDateString(LOCALE(), { weekday: 'short', day: 'numeric', timeZone: CONFIG.TZ });
const dayKey = (d) => d.toLocaleDateString('sv-SE', { timeZone: CONFIG.TZ });
// Marcas del eje en horas en punto de Madrid (cada 3 h, o 6 h si el tramo es largo), para que las 00:00 marquen el día
const localHour = (ms) => Number(new Date(ms).toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: CONFIG.TZ })) % 24;
function hourTicks(scale) {
  const H = 3600000, step = scale.max - scale.min > 30 * H ? 6 : 3, out = [];
  for (let t = Math.ceil(scale.min / H) * H; t <= scale.max; t += H) if (localHour(t) % step === 0) out.push({ value: t });
  scale.ticks = out;
}
function hourDayTick(v) { return hhmm(new Date(v)); }
// Franjas por día (de 00:00 a 23:59), alternando el fondo, con una raya en cada medianoche y el nombre del día
const dayBandsPlugin = {
  id: 'dayBands',
  beforeDatasetsDraw(chart) {
    const { ctx, chartArea: a, scales: { x } } = chart;
    if (!x || !isFinite(x.min) || !isFinite(x.max)) return;
    let start = localToDate(`${dayKey(new Date(x.min))}T00:00`).getTime(), k = 0;
    ctx.save();
    while (start < x.max && k < 20) {
      const end = localToDate(`${dayKey(new Date(start + 36 * 3600000))}T00:00`).getTime();
      const l = Math.max(a.left, x.getPixelForValue(start)), r = Math.min(a.right, x.getPixelForValue(end));
      if (r > l) {
        if (k % 2) { ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(l, a.top, r - l, a.bottom - a.top); }
        const mx = x.getPixelForValue(start);
        if (mx > a.left + 1 && mx < a.right) { ctx.strokeStyle = 'rgba(138,154,181,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(mx, a.top); ctx.lineTo(mx, a.bottom); ctx.stroke(); }
        if (r - l > 44) {
          ctx.fillStyle = 'rgba(138,154,181,.85)'; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
          const lbl = dayShort(new Date(start + 12 * 3600000));
          ctx.fillText(lbl.charAt(0).toUpperCase() + lbl.slice(1), (l + r) / 2, a.bottom - 4);
        }
      }
      start = end; k++;
    }
    ctx.restore();
  },
};
const AXIS = { grid: { color: 'rgba(255,255,255,.05)' }, ticks: { color: '#8a9ab5', font: { size: 10 } } };

// Corta la línea donde faltan datos (más de 15 min sin puntos) en vez de unirla con una recta.
function withGaps(points, key) {
  const out = [];
  points.forEach((p, i) => {
    if (i && p.t - points[i - 1].t > 15 * 60000) out.push({ x: points[i - 1].t + 60000, y: null });
    out.push({ x: p.t, y: p[key], dir: p.dir });
  });
  return out;
}

// Dirección media de cada hora (media de vectores, para que 350° y 10° den norte) y fuerza media.
function hourlyDirections(points) {
  const by = new Map();
  for (const p of points) {
    if (p.dir === null || p.dir === undefined) continue;
    const h = Math.floor(p.t / 3600000);
    const b = by.get(h) || { u: 0, v: 0, kt: 0, n: 0 };
    const rad = (p.dir * Math.PI) / 180;
    b.u += Math.sin(rad); b.v += Math.cos(rad); b.kt += p.wind_kt || 0; b.n++;
    by.set(h, b);
  }
  return [...by].map(([h, b]) => ({ t: h * 3600000 + 1800000, dir: (Math.round((Math.atan2(b.u, b.v) * 180) / Math.PI) + 360) % 360, kt: b.kt / b.n }));
}

// Franja de flechas de dirección encima de la gráfica: una por hora, del color de la fuerza,
// apuntando hacia donde va el viento (como en la brújula), con el nombre (OSO, N…) debajo.
const dirStripPlugin = {
  id: 'dirStrip',
  afterDatasetsDraw(chart, _args, opts) {
    const hours = opts && opts.hours;
    if (!hours || !hours.length) return;
    const { ctx, chartArea: area, scales: { x } } = chart;
    const pxPerHour = x.getPixelForValue(3600000) - x.getPixelForValue(0);
    const every = pxPerHour >= 30 ? 1 : pxPerHour >= 14 ? 3 : 6; // cada cuántas horas se escribe el nombre
    ctx.save();
    ctx.font = '600 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
    for (const hd of hours) {
      const px = x.getPixelForValue(hd.t);
      if (px < area.left - 2 || px > area.right + 2) continue;
      const cy = area.top - 26;
      ctx.save(); ctx.translate(px, cy); ctx.rotate(((hd.dir + 180) * Math.PI) / 180);
      ctx.fillStyle = windColor(hd.kt);
      ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 0); ctx.lineTo(1.8, 0); ctx.lineTo(1.8, 8); ctx.lineTo(-1.8, 8); ctx.lineTo(-1.8, 0); ctx.lineTo(-5.5, 0); ctx.closePath(); ctx.fill();
      ctx.restore();
      if (Math.floor(hd.t / 3600000) % every === 0) { ctx.fillStyle = '#8a9ab5'; ctx.fillText(cardinal(hd.dir), px, area.top - 14); }
    }
    ctx.restore();
  },
};

// Deja hueco entre la leyenda y la gráfica (para la franja de flechas de dirección).
const legendGapPlugin = {
  id: 'legendGap',
  beforeInit(chart) {
    const lg = chart.legend;
    if (!lg) return;
    const fit = lg.fit;
    lg.fit = function () { fit.call(this); const o = chart.options.plugins.legendGap; if (o && o.gap) this.height += o.gap; };
  },
};

// Altura en píxeles de la línea ya dibujada (curva suavizada de Chart.js) en una x de píxel.
function tideCurveY(chart) {
  const els = chart.getDatasetMeta(0).data;
  return (x) => {
    for (let i = 0; i < els.length - 1; i++) {
      const p = els[i], q = els[i + 1];
      if (x < p.x || x > q.x) continue;
      const c1x = p.cp2x ?? p.x, c1y = p.cp2y ?? p.y, c2x = q.cp1x ?? q.x, c2y = q.cp1y ?? q.y;
      const bz = (t, a, b, c, d) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
      let lo = 0, hi = 1;
      for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (bz(m, p.x, c1x, c2x, q.x) < x) lo = m; else hi = m; }
      return bz((lo + hi) / 2, p.y, c1y, c2y, q.y);
    }
    return null;
  };
}

// Marca de "ahora" en la gráfica de marea: línea, punto en el nivel actual, flecha hacia donde va
// y etiquetas de pleamar (P) y bajamar (B).
const nowMarkPlugin = {
  id: 'nowMark',
  afterDatasetsDraw(chart, _args, o) {
    if (!o || o.x === undefined || o.y === undefined) return;
    const { ctx, chartArea: area, scales: { x: sx, y: sy } } = chart;
    const px = sx.getPixelForValue(o.x), py = sy.getPixelForValue(o.y);
    if (px < area.left || px > area.right) return;
    ctx.save();
    // Pleamares y bajamares
    ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (const e of o.ext || []) {
      const ex = sx.getPixelForValue(e.t.getTime()), ey = sy.getPixelForValue(e.h);
      if (ex < area.left + 14 || ex > area.right - 14) continue;
      ctx.fillStyle = '#8a9ab5';
      ctx.fillText(`${e.high ? o.hi : o.lo} ${hhmm(e.t)}`, ex, e.high ? ey - 8 : ey + 16);
    }
    // Línea vertical de ahora
    ctx.strokeStyle = 'rgba(250,204,21,.7)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, area.top); ctx.lineTo(px, area.bottom); ctx.stroke(); ctx.setLineDash([]);
    // Flecha montada sobre la línea de la marea: tramo amarillo desde ahora hasta 60 min después,
    // calculado sobre la misma curva que dibuja la gráfica, con la punta hacia donde va.
    const curveY = tideCurveY(chart);
    const yAt = (x) => { const v = curveY(x); return v === null ? py : v; };
    const x0 = px, x1 = Math.min(sx.getPixelForValue(o.x + 60 * 60000), area.right);
    const pts = [];
    for (let x = x0; x <= x1; x += 1.5) pts.push([x, yAt(x)]);
    if (pts.length < 4) pts.push([x1, yAt(x1)]);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const path = () => { ctx.beginPath(); pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); };
    ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 5; path(); ctx.stroke();
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2.5; path(); ctx.stroke();
    const [ex, ey] = pts[pts.length - 1], [bx, by] = pts[Math.max(0, pts.length - 3)];
    const ang = Math.atan2(ey - by, ex - bx);
    ctx.translate(ex, ey); ctx.rotate(ang);
    ctx.fillStyle = '#facc15'; ctx.strokeStyle = '#0b1220'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(7, 0); ctx.lineTo(-2, -5); ctx.lineTo(-2, 5); ctx.closePath(); ctx.stroke(); ctx.fill();
    ctx.setTransform(chart.currentDevicePixelRatio, 0, 0, chart.currentDevicePixelRatio, 0, 0);
    const cy = yAt(px);
    ctx.beginPath(); ctx.arc(px, cy, 4, 0, 2 * Math.PI); ctx.fillStyle = '#facc15'; ctx.fill(); ctx.stroke();
    // Texto arriba
    ctx.font = '800 12px system-ui, sans-serif'; ctx.fillStyle = '#facc15';
    ctx.textAlign = px > area.right - 90 ? 'right' : px < area.left + 90 ? 'left' : 'center';
    ctx.fillText(o.label, px, area.top - 8);
    ctx.restore();
  },
};

function windDatasets(points) {
  return [
    { id: 'mean', label: t('chMean'), data: withGaps(points, 'wind_kt'), borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,.12)', fill: true, tension: .3, borderWidth: 2, pointRadius: 0 },
    { id: 'gust', label: t('chGust'), data: withGaps(points, 'gust_kt'), borderColor: '#fb923c', tension: .3, borderWidth: 1.2, pointRadius: 0 },
  ];
}

function timeChartOptions(extra = {}) {
  return {
    responsive: true, maintainAspectRatio: false, animation: false, parsing: false,
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: { callbacks: {
        title: (items) => (items.length ? `${dayShort(new Date(items[0].parsed.x))} · ${hhmm(new Date(items[0].parsed.x))}` : ''),
        label: (it) => `${it.dataset.label}: ${fmt1(it.parsed.y)}${it.dataset.id === 'mean' && it.raw.dir !== undefined && it.raw.dir !== null ? ` · ${cardinal(it.raw.dir)} ${it.raw.dir}°` : ''}`,
      } },
    },
    scales: {
      x: { type: 'linear', ...AXIS, afterBuildTicks: hourTicks, ticks: { ...AXIS.ticks, maxRotation: 0, autoSkip: false, callback: hourDayTick } },
      y: { ...AXIS, beginAtZero: true, ...extra.y },
    },
  };
}

function renderChart() {
  if (!window.Chart || !state.points.length) return;
  const ds = windDatasets(state.points);
  const now = Date.now();
  // Previsión (AEMET) en verde discontinuo, desde ahora hasta 12 h por delante
  const fc = fcSeries('wind_speed_10m').filter((p) => p.x >= now - 3600000 && p.x <= now + 12 * 3600000);
  ds.push({ id: 'fc', label: t('chWindFc'), data: fc, borderColor: '#22c55e', borderDash: [6, 4], borderWidth: 1.6, pointRadius: 0, tension: .3 });
  const max = fc.length ? now + 12 * 3600000 : now;
  $('l-fc-wrap').hidden = !fc.length;
  if (state.chart) {
    state.chart.data.datasets.forEach((d, i) => { d.data = ds[i].data; });
    state.chart.options.plugins.dirStrip.hours = hourlyDirections(state.points);
    state.chart.options.plugins.nowLine.x = now;
    Object.assign(state.chart.options.scales.x, { min: now - 86400000, max });
    state.chart.update('none');
  } else {
    const opts = timeChartOptions({ y: { title: { display: true, text: t('yKnots'), color: '#8a9ab5' } } });
    Object.assign(opts.scales.x, { min: now - 86400000, max });
    opts.plugins.dirStrip = { hours: hourlyDirections(state.points) };
    opts.plugins.nowLine = { x: now, label: t('nowWord') };
    opts.layout = { padding: { top: 36 } };
    state.chart = new Chart($('chart24'), { type: 'line', data: { datasets: ds }, options: opts, plugins: [dayBandsPlugin, dirStripPlugin, nowLinePlugin] });
  }
}

// Línea vertical fina en «ahora» (separa lo medido de la previsión)
const nowLinePlugin = { id: 'nowLine', afterDatasetsDraw(c, _a, o) {
  if (!o || !o.x) return;
  const { ctx, chartArea: a, scales: { x } } = c; const px = x.getPixelForValue(o.x);
  if (px < a.left || px > a.right - 2) return;
  ctx.save(); ctx.strokeStyle = 'rgba(226,232,240,.55)'; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
  ctx.setLineDash([]); ctx.fillStyle = '#cbd5e1'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(o.label, px, a.top - 4); ctx.restore();
} };

// Previsión de viento y lluvia: AEMET (por nuestro servidor).
const AEMET_KEYS = { wind_speed_10m: 'wind_kt', precipitation_probability: 'rain_prob' };
function fcSeries(key) {
  const h = state.aemet && state.aemet.hours;
  if (h && h.length && AEMET_KEYS[key]) {
    const s = h.map((o) => ({ x: localToDate(o.t).getTime(), y: o[AEMET_KEYS[key]] })).filter((p) => p.y !== null && p.y !== undefined);
    if (s.length) return s;
  }
  return state.meteo && state.meteo.hourly ? hourlySeries(state.meteo, key) : [];
}
// Valor de la hora en curso
function fcNow(key) {
  const now = Date.now(), s = fcSeries(key);
  let v = null;
  for (const p of s) if (p.x <= now) v = p.y;
  return v;
}
// Mar: Copernicus Marine (tarea diaria, por nuestro servidor).
function mergeMarine() {
  const cop = state.cop;
  state.marine = cop && cop.time && cop.time.length ? { hourly: { time: cop.time, ...Object.fromEntries(['sea_level_height_msl', 'sea_surface_temperature', 'wave_height', 'wave_direction', 'wave_period'].map((k) => [k, cop[k] || cop.time.map(() => null)])) } } : null;
}
async function loadCopernicus() {
  try { state.cop = await getJSON(`${CONFIG.API}/api/marine`, 10000); }
  catch (e) { console.warn('Sin datos de Copernicus', e); return; }
  mergeMarine(); renderTemp(); renderTide(); renderWaves(); renderWind();
}

async function loadAemet() {
  try { state.aemet = await getJSON(`${CONFIG.API}/api/aemet/forecast`, 10000); }
  catch (e) { console.warn('Sin previsión AEMET', e); }
  buildMeteo(); renderWind(); renderTemp(); renderDay(); renderChart();
}

function hourlySeries(src, key) {
  return src.hourly.time.map((t, i) => ({ x: localToDate(t).getTime(), y: src.hourly[key][i] })).filter((p) => p.y !== null);
}

// Texto centrado cuando una gráfica no tiene datos (p. ej. AEMET no contesta)
const emptyMsgPlugin = { id: 'emptyMsg', afterDraw(c, _a, o) {
  if (!o || !o.text) return;
  const { ctx, chartArea: a } = c; ctx.save(); ctx.fillStyle = '#8a9ab5'; ctx.font = '600 16px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.text, (a.left + a.right) / 2, (a.top + a.bottom) / 2); ctx.restore();
} };

function openDetail(kind) {
  if (!window.Chart) return;
  let title, datasets, yTitle, tideNow = null;
  if (kind === 'wind') {
    title = t('dWind'); yTitle = t('yKnots'); datasets = windDatasets(state.points);
    // Previsión del modelo, en verde discontinuo, hasta 12 h por delante
    {
      const lim = Date.now() + 12 * 3600000;
      datasets.push({ id: 'fc', label: t('chWindFc'), data: fcSeries('wind_speed_10m').filter((p) => p.x <= lim), borderColor: '#22c55e', borderDash: [6, 4], borderWidth: 1.6, pointRadius: 0, tension: .3 });
    }
  } else if (kind === 'temp') {
    title = t('dTemp'); yTitle = '°C';
    datasets = [{ label: t('chAir'), data: state.points.map((p) => ({ x: p.t, y: p.temp_c })), borderColor: '#f97316', pointRadius: 0, tension: .3 }];
    if (state.marine) datasets.push({ label: t('chWater'), data: hourlySeries(state.marine, 'sea_surface_temperature'), borderColor: '#38bdf8', pointRadius: 0, tension: .3 });
  } else if (kind === 'tide' && state.marine) {
    title = t('dTide'); yTitle = 'm';
    datasets = [{ label: t('chLevel'), data: hourlySeries(state.marine, 'sea_level_height_msl'), borderColor: '#0ea5e9', backgroundColor: 'rgba(14,165,233,.15)', fill: true, pointRadius: 0, tension: .4 }];
    tideNow = tideAt(Date.now());
  } else if (kind === 'waves' && state.marine) {
    title = t('dWaves'); yTitle = 'm';
    datasets = [{ label: t('chHeight'), data: hourlySeries(state.marine, 'wave_height'), borderColor: '#38bdf8', pointRadius: 0, tension: .3 }];
  } else if (kind === 'sky' && state.meteo) {
    title = t('dSky'); yTitle = t('ySky');
    datasets = [
      { label: t('chClouds'), data: hourlySeries(state.meteo, 'cloud_cover'), borderColor: '#94a3b8', pointRadius: 0 },
      { label: t('chRain'), data: fcSeries('precipitation_probability'), borderColor: '#60a5fa', pointRadius: 0 },
    ];
  } else return;

  $('detail-title').textContent = title;
  const empty = datasets.every((d) => !d.data.length);
  if (state.detailChart) state.detailChart.destroy();
  const opts = timeChartOptions({ y: { beginAtZero: kind !== 'tide' && kind !== 'temp', title: { display: true, text: yTitle, color: '#8a9ab5' } } });
  opts.plugins.legend = { display: datasets.length > 1, labels: { color: '#8a9ab5' } };
  if (kind === 'sky') opts.scales.y.max = 100;
  if (empty) { const now = Date.now(); Object.assign(opts.scales.x, { min: now, max: now + 36 * 3600000 }); opts.scales.y.max = 100; opts.plugins.emptyMsg = { text: t('noData') + ' (AEMET)' }; }
  if (kind === 'wind') { const now = Date.now(); Object.assign(opts.scales.x, { min: now - 86400000, max: now + (state.meteo ? 12 * 3600000 : 0) }); opts.plugins.dirStrip = { hours: hourlyDirections(state.points) }; opts.plugins.legendGap = { gap: 38 }; }
  if (tideNow) {
    const now = Date.now();
    Object.assign(opts.scales.x, { min: now - 12 * 3600000, max: now + 36 * 3600000 });
    const nx = tideNow.ext.find((e) => e.t > now);
    const up = nx ? nx.high : tideNow.next > tideNow.y;
    opts.plugins.nowMark = { x: now, up, y: tideNow.y, yNext: tideNow.next, ext: tideNow.ext, hi: t('tideHi'), lo: t('tideLo'),
      label: `${t('nowWord')} · ${fmt1(tideNow.y)} m ${up ? t('rising') : t('falling')}` };
    opts.layout = { padding: { top: 22 } };
  }
  state.detailChart = new Chart($('detail-chart'), { type: 'line', data: { datasets }, options: opts, plugins: [dayBandsPlugin, dirStripPlugin, nowMarkPlugin, legendGapPlugin, emptyMsgPlugin] });
  $('detail').showModal();
}

// ---------------------------------------------------------------------------
// Arranque
// ---------------------------------------------------------------------------
// Fondo de la brújula: foto de satélite (Esri World Imagery), oscurecida y recortada en círculo.
// (El mapa estándar de OpenStreetMap dibujaba una línea de límite sobre la costa.)
// MAP_KM = kilómetros que hay del centro al borde del anillo.
const MAP_KM = 10, MAP_ZOOM = 13;
// Fondos guardados en la propia web (fondos/*.jpg): si están, no se pide nada a Esri.
// costa.jpg: ortofoto PNOA (IGN), 20,8 km de lado centrado en CONFIG; radar.jpg: Sentinel-2 cloudless 2016 (EOX), ~250 km.
const LOCAL_MAPS = { costa: 'fondos/costa.jpg', radar: 'fondos/radar.jpg' };
let MAP_CREDIT = 'Esri, Maxar, Earthstar Geographics';
const imageExists = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(true); i.onerror = () => ok(false); i.src = src; });
async function buildMap() {
  if (await imageExists(LOCAL_MAPS.costa)) {
    const im = `<image href="${LOCAL_MAPS.costa}" x="-100" y="-100" width="200" height="200" preserveAspectRatio="none"/>`;
    $('map-tiles').innerHTML = im;
    if ($('wave-map')) $('wave-map').innerHTML = im;
    MAP_CREDIT = 'PNOA © IGN';
    applyStaticTexts();
  } else buildMapTiles();
}

function buildMapTiles() {
  const g = $('map-tiles');
  if (!g) return;
  const lat = CONFIG.LAT, lon = CONFIG.LON, n = 2 ** MAP_ZOOM;
  const fx = ((lon + 180) / 360) * n;
  const lr = (lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * n;
  const tileKm = (40075.016 * Math.cos(lr)) / n;
  const T = (tileKm * 96) / MAP_KM; // tamaño de una tesela en unidades de la brújula
  const span = Math.ceil(100 / T);
  for (let tx = Math.floor(fx) - span; tx <= Math.floor(fx) + span; tx++) {
    for (let ty = Math.floor(fy) - span; ty <= Math.floor(fy) + span; ty++) {
      const x = (tx - fx) * T, y = (ty - fy) * T;
      if (x > 100 || y > 100 || x + T < -100 || y + T < -100) continue;
      const im = document.createElementNS('http://www.w3.org/2000/svg', 'image');
      im.setAttribute('href', `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${MAP_ZOOM}/${ty}/${tx}`);
      im.setAttribute('x', x.toFixed(2)); im.setAttribute('y', y.toFixed(2));
      im.setAttribute('width', (T + 0.3).toFixed(2)); im.setAttribute('height', (T + 0.3).toFixed(2));
      im.setAttribute('preserveAspectRatio', 'none');
      g.appendChild(im);
    }
  }
  // La misma imagen, en pequeño, de fondo en la tarjeta de olas
  const w = $('wave-map');
  if (w) w.replaceChildren(...[...g.children].map((c) => c.cloneNode(true)));
}

function buildTicks() {
  const g = $('ticks');
  for (let a = 0; a < 360; a += 22.5) {
    const major = a % 90 === 0;
    const r0 = major ? 84 : 88, r1 = 96, s = Math.sin((a * Math.PI) / 180), c = -Math.cos((a * Math.PI) / 180);
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', r0 * s); l.setAttribute('y1', r0 * c); l.setAttribute('x2', r1 * s); l.setAttribute('y2', r1 * c);
    l.setAttribute('class', major ? 'tick major' : 'tick');
    g.appendChild(l);
  }
}

// Radar: zoom 7 (el máximo que da RainViewer gratis) ampliado para ver la costa de Huelva (~250 km);
// el satélite de fondo va a zoom 9 para que se vea nítido.
const RADAR_Z = 7, RADAR_BASE_Z = 9, RADAR_VIEW = 256;
let radarTimer = null;
// Dos pestañas sobre el mismo mapa: radar de la última hora (RainViewer) y lluvia prevista por AEMET (HARMONIE-AROME).
let radarMode = 'aemet', harmLoaded = 0; // solo la previsión de AEMET (RainViewer no permite uso comercial)
// Fotogramas de AEMET: imágenes de toda la Península en Web Mercator, colocadas sobre nuestro cuadro.
async function loadHarmonie() {
  if (Date.now() - harmLoaded < 20 * 60000 && $('harm-frames').childElementCount) return true;
  try {
    const h = await getJSON(`${CONFIG.API}/api/aemet/harmonie`, 15000);
    if (!h.frames || !h.frames.length || !h.bounds) return false;
    const R = 20037508.34, lr = (CONFIG.LAT * Math.PI) / 180;
    const cx = (CONFIG.LON * R) / 180, cy = (Math.log(Math.tan(lr) + 1 / Math.cos(lr)) * R) / Math.PI;
    const half = (RADAR_VIEW / 2) * ((2 * R) / (256 * 2 ** RADAR_Z)), k = RADAR_VIEW / (2 * half);
    const [x0, y0, x1, y1] = h.bounds;
    const x = (x0 - (cx - half)) * k, y = ((cy + half) - y1) * k, w = (x1 - x0) * k, hh = (y1 - y0) * k;
    $('harm-frames').innerHTML = h.frames.map((f) => `<g data-t="${f.t}" visibility="hidden"><image href="${CONFIG.API}/api/aemet/harmonie/img/${encodeURIComponent(f.name)}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${hh.toFixed(1)}" preserveAspectRatio="none" opacity=".85"/></g>`).join('');
    harmLoaded = Date.now();
    return true;
  } catch (e) { console.warn('Sin previsión de lluvia de AEMET', e); return false; }
}
// Anima los fotogramas de un grupo; "pausa" en el último (radar) o en el primero (previsión)
function animate(group, hold) {
  clearInterval(radarTimer);
  const frames = [...group.children];
  if (!frames.length) { $('radar-time').textContent = t('noData'); return; }
  let i = hold, pause = 0;
  const fmt = (ms) => (radarMode === 'aemet' ? `${hhmm(new Date(ms))} · ${t('forecastShort')}` : hhmm(new Date(ms)));
  const show = () => {
    frames.forEach((g, k) => g.setAttribute('visibility', k === i ? 'visible' : 'hidden'));
    $('radar-time').textContent = fmt(Number(frames[i].dataset.t));
  };
  show();
  radarTimer = setInterval(() => {
    if (i === hold && pause++ < 3) return;
    pause = 0; i = (i + 1) % frames.length; show();
  }, 700);
}

// De noche (desde el fin del crepúsculo hasta el amanecer) no hay actividad posible:
// antes de medianoche, a tomar algo; después, a dormir.
function nightTip() {
  if (!state.light || state.light.day) return null;
  const now = new Date();
  const h = Number(now.toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: CONFIG.TZ }));
  if (h < 12) return { e: '😴', k: 'nightSleep' }; // pasada la medianoche
  // Por la tarde-noche: a tomar algo si es viernes, sábado o víspera de festivo
  const ymd = (d) => d.toLocaleDateString('sv-SE', { timeZone: CONFIG.TZ });
  const today = ymd(now), tomorrow = ymd(new Date(now.getTime() + 86400000));
  const wd = new Date(`${today}T12:00:00Z`).getUTCDay(); // 5 = viernes, 6 = sábado
  return wd === 5 || wd === 6 || isHoliday(tomorrow) ? { e: '🍻', k: 'nightDrink' } : { e: '😴', k: 'nightSleep' };
}
// Festivos nacionales y de Andalucía (fijos + Jueves y Viernes Santo). "YYYY-MM-DD".
function isHoliday(day) {
  const y = Number(day.slice(0, 4)), md = day.slice(5);
  if (['01-01', '01-06', '02-28', '05-01', '08-15', '10-12', '11-01', '12-06', '12-08', '12-25'].includes(md)) return true;
  // Domingo de Pascua (algoritmo de Butcher)
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), hh = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - hh - k) % 7, m = Math.floor((a + 11 * hh + 22 * l) / 451);
  const easter = Date.UTC(y, Math.floor((hh + l - 7 * m + 114) / 31) - 1, ((hh + l - 7 * m + 114) % 31) + 1);
  const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
  return day === iso(easter - 3 * 86400000) || day === iso(easter - 2 * 86400000);
}
const ACT_GUIDE = { kite: 'gKite', surf: 'gSurf', sup: 'gSup', beach: 'gBeach' };
function openActs() {
  const all = state.acts && state.acts.all;
  const nt = nightTip();
  const head = nt ? `<div class="actrow nightrow"><span class="big">${nt.e}</span><div><b>${t(nt.k)}</b><span>${t('nightAll')}</span>` +
    `<small>${t('nightRise', { t: hhmm(new Date(Date.now() + state.light.ms)) })}</small></div></div><p class="note">${t('nightIf')}</p>` : '';
  $('acts-list').innerHTML = head + (all ? Object.keys(ACT_ICON).map((a) => `<div class="actrow"><span class="big">${ACT_ICON[a]}${all[a].e}</span>
    <div><b>${t('act_' + a)}</b><span>${all[a].t}</span><small>${t(ACT_GUIDE[a])}</small></div></div>`).join('') : `<p>${t('noData')}</p>`);
  $('acts-list').classList.toggle('isnight', !!nt);
  $('acts-dlg').showModal();
}

async function openRadar() {
  clearInterval(radarTimer);
  const lr = (CONFIG.LAT * Math.PI) / 180;
  const worldPx = (z) => [((CONFIG.LON + 180) / 360) * 2 ** z * 256, ((1 - Math.log(Math.tan(lr) + 1 / Math.cos(lr)) / Math.PI) / 2) * 2 ** z * 256];
  // Cuadrícula de teselas a zoom z que cubre el cuadro, en unidades del cuadro (px a zoom 7)
  const grid = (z) => {
    const k = 2 ** (z - RADAR_Z), [px, py] = worldPx(z), half = (RADAR_VIEW / 2) * k, size = 256 / k, out = [];
    for (let tx = Math.floor((px - half) / 256); tx <= Math.floor((px + half - 1) / 256); tx++)
      for (let ty = Math.floor((py - half) / 256); ty <= Math.floor((py + half - 1) / 256); ty++)
        out.push([tx, ty, (tx * 256 - px + half) / k, (ty * 256 - py + half) / k, size]);
    return out;
  };
  const img = (href, x, y, w, op) => `<image href="${href}" x="${x.toFixed(2)}" y="${y.toFixed(2)}" width="${(w + 0.3).toFixed(2)}" height="${(w + 0.3).toFixed(2)}"${op ? ` opacity="${op}"` : ''}/>`;
  if (!$('radar-base').childElementCount && await imageExists(LOCAL_MAPS.radar))
  { $('radar-base').innerHTML = `<image href="${LOCAL_MAPS.radar}" x="0" y="0" width="${RADAR_VIEW}" height="${RADAR_VIEW}" preserveAspectRatio="none"/>`;
    $('radar-base').removeAttribute('filter'); // dibujo propio, ya viene oscuro
    $('radar-credit').textContent = 'Natural Earth'; }
  if (!$('radar-base').childElementCount)
    $('radar-base').innerHTML = grid(RADAR_BASE_Z).map(([tx, ty, x, y, w]) => img(`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${RADAR_BASE_Z}/${ty}/${tx}`, x, y, w)).join('');
  if (radarMode === 'aemet') {
    if (!(await loadHarmonie())) { $('radar-time').textContent = t('noData'); return; }
    animate($('harm-frames'), 0);
    return;
  }
}

function tickClock() {
  renderDay();
  $('clock').textContent = new Date().toLocaleString(LOCALE(), { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: CONFIG.TZ });
}

// Imagen para compartir: una tarjeta con lo que se ve en pantalla (ya traducido).
const loadImg = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });
async function makeShareImage() {
  const W = 1080, H = 1350, c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const txt = (id) => ($(id) ? $(id).textContent.replace(/\s+/g, ' ').trim() : '');
  const font = (px, w = 600) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  const center = (str, x, y, px, color, w) => { g.font = font(px, w); g.fillStyle = color; g.textAlign = 'center'; g.fillText(str, x, y); };
  const pill = (x, y, w, h, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); };
  const box = (x, y, w, h, fill) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, 28); g.fill(); };
  // Fondo
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b1220'); bg.addColorStop(1, '#131f38');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // Cabecera: nombre, fecha y estado
  g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.font = font(66, 800); g.fillStyle = '#f1f5f9'; g.fillText('Punta Umbría', 64, 112);
  g.font = font(34, 500); g.fillStyle = '#8a9ab5'; g.fillText(txt('clock'), 64, 162);
  const st = txt('status'), live = $('status').classList.contains('ok') || /\d\d:\d\d/.test(st);
  g.font = font(32, 700); const sw = g.measureText(st).width + 76;
  pill(W - 64 - sw, 70, sw, 60, '#1e2a44');
  g.fillStyle = live ? '#22c55e' : '#a78bfa'; g.beginPath(); g.arc(W - 64 - sw + 34, 100, 10, 0, 2 * Math.PI); g.fill();
  g.fillStyle = '#e2e8f0'; g.textAlign = 'left'; g.fillText(st, W - 64 - sw + 56, 112);
  if (!$('test-banner').hidden) center(t('testBanner'), W / 2, 214, 36, '#facc15', 800);
  // Brújula con la foto de la costa
  const cx = W / 2, cy = 530, R = 282;
  const map = await loadImg(LOCAL_MAPS.costa);
  g.save(); g.beginPath(); g.arc(cx, cy, R, 0, 2 * Math.PI); g.clip();
  if (map) { g.drawImage(map, cx - R, cy - R, 2 * R, 2 * R); g.fillStyle = 'rgba(8,14,28,.62)'; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
  else { g.fillStyle = '#0f1a2e'; g.fillRect(cx - R, cy - R, 2 * R, 2 * R); }
  g.restore();
  g.lineWidth = 26; g.strokeStyle = '#1e2a44'; g.beginPath(); g.arc(cx, cy, R + 13, 0, 2 * Math.PI); g.stroke();
  g.strokeStyle = '#475569'; g.lineWidth = 5;
  for (let a = 0; a < 360; a += 30) { const r = (a * Math.PI) / 180, l = a % 90 ? 14 : 26; g.beginPath(); g.moveTo(cx + (R - 4) * Math.sin(r), cy - (R - 4) * Math.cos(r)); g.lineTo(cx + (R - 4 - l) * Math.sin(r), cy - (R - 4 - l) * Math.cos(r)); g.stroke(); }
  g.font = font(44, 800); g.fillStyle = '#94a3b8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const sec = t('sectors');
  [[0, sec[0]], [90, sec[4]], [180, sec[8]], [270, sec[12]]].forEach(([a, l]) => {
    const r = R + 58, rad = (a * Math.PI) / 180;
    g.fillText(l, cx + r * Math.sin(rad), cy - r * Math.cos(rad));
  });
  const color = $('wind').style.color || '#38bdf8';
  const dir = parseFloat(txt('dirdeg'));
  if (!Number.isNaN(dir)) { // flecha desde el lado de donde viene el viento, apuntando al centro (como en la web)
    g.save(); g.translate(cx, cy); g.rotate((dir * Math.PI) / 180);
    g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 30;
    g.beginPath(); g.moveTo(0, -R + 120); g.lineTo(46, -R + 50); g.lineTo(18, -R + 50); g.lineTo(18, -R - 8); g.lineTo(-18, -R - 8); g.lineTo(-18, -R + 50); g.lineTo(-46, -R + 50); g.closePath(); g.fill();
    g.restore();
  }
  g.textBaseline = 'alphabetic';
  g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 18;
  center(txt('wind'), cx, cy + 62, 220, color, 800);
  g.shadowBlur = 0;
  center(t('knots').toUpperCase() + ' (kn)', cx, cy + 122, 34, '#cbd5e1', 700);
  g.font = font(44, 700); g.textAlign = 'center';
  const gl = `${t('gust')} `, gv = txt('gust'), ml = ` · ${t('max')} `, mv = txt('maxgust');
  const parts = [[gl, '#cbd5e1'], [gv, '#fb923c'], [ml, '#cbd5e1'], [mv, '#f1f5f9']];
  let x = cx - parts.reduce((s2, [p]) => s2 + g.measureText(p).width, 0) / 2; g.textAlign = 'left';
  parts.forEach(([p, col]) => { g.fillStyle = col; g.fillText(p, x, cy + 186); x += g.measureText(p).width; });
  // Dirección y tipo de viento
  const shore = txt('shore');
  center(`${txt('dirtxt')} ${txt('dirdeg')}${shore ? ' · ' + shore : ''}`, cx, 958, 44, '#e2e8f0', 700);
  // Tendencia y previsión
  const trend = $('c-trend') && $('c-trend').querySelector('.tarr') ? txt('c-trend').replace(/^\S+\s*-1h\s*/, '').trim() : '';
  const fcm = txt('c-fc').match(/(\d+)\s*kn/);
  const extra = [trend && `-1 h: ${trend}`, fcm && `🔮 +1 h: ${fcm[1]} kn`].filter(Boolean).join('    ');
  if (extra) center(extra, cx, 1012, 36, '#94a3b8', 600);
  // Actividades
  const acts = [...document.querySelectorAll('#acts .act')].map((e) => e.dataset.txt);
  if (acts.length) {
    g.font = font(46, 600);
    const ws = acts.map((a) => g.measureText(a).width + 44), tot = ws.reduce((p, q) => p + q, 0) + 18 * (acts.length - 1);
    let ax = cx - tot / 2;
    acts.forEach((a, i) => { pill(ax, 1040, ws[i], 70, '#1e2a44'); g.fillStyle = '#f1f5f9'; g.textAlign = 'center'; g.fillText(a, ax + ws[i] / 2, 1092); ax += ws[i] + 18; });
  }
  // Datos
  const items = [[t('air'), txt('air'), '#fb923c'], [t('water'), txt('water'), '#38bdf8'], [t('waves'), txt('wave-h'), '#e2e8f0'], [t('tide'), `${txt('tide-now')} ${(txt('tide-trend').match(/[↑↓]/) || [''])[0]}`, '#e2e8f0']];
  const bw = (W - 128 - 3 * 20) / 4;
  items.forEach(([label, val, col], i) => {
    const bx = 64 + i * (bw + 20);
    box(bx, 1132, bw, 116, '#162238');
    center(val || '--', bx + bw / 2, 1196, 46, col, 800);
    center(label.toUpperCase(), bx + bw / 2, 1232, 24, '#8a9ab5', 700);
  });
  // Pie con la dirección de la web
  g.fillStyle = '#0ea5e9'; g.fillRect(0, H - 76, W, 76);
  center(`${location.host}${location.pathname.replace(/index\.html$/, '')}`, W / 2, H - 26, 34, '#ffffff', 700);
  return new Promise((res, rej) => c.toBlob((bl) => (bl ? res(bl) : rej(new Error('toBlob'))), 'image/png'));
}

function shareText(url) {
  const txt = (id) => ($(id) ? $(id).textContent.replace(/\s+/g, ' ').trim() : '');
  const L = [`🌬️ *Punta Umbría* · ${txt('clock')}`];
  L.push(`💨 ${t('shareWind', { w: txt('wind'), g: txt('gust'), d: `${txt('dirtxt')} ${txt('dirdeg')}` })}`);
  const fcm = txt('c-fc').match(/(\d+)\s*kn/);
  if (fcm) L.push(`🔮 ${t('shareFc', { f: fcm[1] })}`);
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);
  const temp = [txt('air') && `${cap(t('air'))} ${txt('air')}`, txt('water') && txt('water') !== '--' && `${t('water')} ${txt('water')}`].filter(Boolean).join(' · ');
  if (temp) L.push(`🌡️ ${temp}`);
  if (txt('wave-h') && txt('wave-h') !== '--') L.push(`🌊 ${t('waves')} ${txt('wave-h')}`);
  const acts = [...document.querySelectorAll('#acts .act')].map((e) => e.dataset.txt).join('  ');
  if (acts) L.push(acts);
  L.push(`👉 ${url}`);
  return L.join('\n');
}

async function share() {
  const url = `${location.origin}${location.pathname.replace(/index\.html$/, '')}`;
  const txt = shareText(url);
  try {
    const blob = await makeShareImage();
    const file = new File([blob], 'viento-punta-umbria.png', { type: 'image/png' });
    // Móvil: abre el menú de compartir del sistema (WhatsApp, Telegram…) con la imagen
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], text: txt });
      return;
    }
    // Ordenador: descarga la imagen para adjuntarla, y abre WhatsApp con el texto
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  } catch (e) {
    if (e && e.name === 'AbortError') return; // ha cancelado
    console.warn('Compartir imagen', e);
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
}

// Selector de idioma: cambia los textos al momento y recuerda la elección.
// Windows no dibuja banderas con emoji (salen letras): en ese caso cargamos una fuente con solo las banderas
// (Twemoji Country Flags, CC-BY 4.0, fichero local fonts/). Detección: si 🇪🇸 sale en blanco y negro, no hay banderas.
function flagsPolyfill() {
  try {
    const c = document.createElement('canvas'); c.width = c.height = 1;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.textBaseline = 'top'; g.font = '100px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.scale(.01, .01);
    const px = (txt, col) => { g.clearRect(0, 0, 100, 100); g.fillStyle = col; g.fillText(txt, 0, 0); return g.getImageData(0, 0, 1, 1).data.join(','); };
    const color = (txt) => { const a = px(txt, '#fff'), b = px(txt, '#000'); return a === b && !b.startsWith('0,0,0,'); };
    if (color('😊') && !color('🇪🇸')) {
      const st = document.createElement('style');
      st.textContent = '@font-face{font-family:"Twemoji Country Flags";unicode-range:U+1F1E6-1F1FF;src:url("fonts/TwemojiCountryFlags.woff2") format("woff2");font-display:swap}';
      document.head.appendChild(st);
    }
  } catch { /* sin canvas: se quedan las letras */ }
}

function setupLang() {
  flagsPolyfill();
  const sel = $('lang');
  const FLAGS = { es: '🇪🇸', en: '🇬🇧', fr: '🇫🇷', de: '🇩🇪', pt: '🇵🇹' };
  sel.innerHTML = Object.entries(LANGS).map(([k, v]) => `<option value="${k}" title="${v}" aria-label="${v}">${FLAGS[k] || k.toUpperCase()}</option>`).join('');
  sel.value = LANG;
  applyStaticTexts();
  sel.addEventListener('change', () => {
    LANG = sel.value;
    try { localStorage.setItem('lang', LANG); } catch { /* modo privado */ }
    applyStaticTexts();
    if (state.chart) { state.chart.destroy(); state.chart = null; }
    tickClock(); renderWind(); renderTemp(); renderTide(); renderDay(); renderWaves(); renderChart(); renderSponsorText(); renderConsent($('consent') !== null);
  });
}

document.addEventListener('DOMContentLoaded', () => {
  setupLang();
  buildMap(); buildTicks(); tickClock(); renderDay();
  document.querySelectorAll('[data-detail]').forEach((el) => {
    el.addEventListener('click', (e) => { if (e.target.closest('a, button, select, input')) return; openDetail(el.dataset.detail); });
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target === el) openDetail(el.dataset.detail); });
  });
  $('share').addEventListener('click', share);
  window.addEventListener('resize', placeShore);
  // Tocar fuera de una ventana (en la zona oscura) la cierra.
  // Tocar los pares de caras abre una ventana con las caras grandes y la explicación.
  $('kite').addEventListener('click', (e) => { e.stopPropagation(); openActs(); });
  $('kite').setAttribute('role', 'button'); $('kite').tabIndex = 0;
  for (const id of ['detail', 'radar', 'acts-dlg']) {
    $(id).addEventListener('click', (e) => {
      const r = $(id).getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) $(id).close();
    });
  }
  // Radar de lluvia en una ventana: mapa propio con las imágenes de radar de RainViewer (última hora, animada).
  $('radar-link').addEventListener('click', (e) => {
    if (!$('radar').showModal) return;
    e.preventDefault();
    $('radar').showModal();
    openRadar();
  });
  $('radar').addEventListener('close', () => clearInterval(radarTimer));
  buildMeteo(); loadNow(); load24h(); loadAemet(); loadCopernicus(); loadRecords(); loadSponsor(); setupPosthog();
  setInterval(loadRecords, 3600000);
  // Con la web en segundo plano o la pantalla apagada no se pide nada; al volver, se pone al día.
  const visible = (fn) => () => { if (!document.hidden) fn(); };
  setInterval(visible(loadNow), CONFIG.NOW_EVERY);
  setInterval(visible(load24h), CONFIG.CHART_EVERY);
  setInterval(visible(loadAemet), 30 * 60000);
  setInterval(visible(loadCopernicus), 60 * 60000);
  let hiddenAt = null;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt === null) return;
    const away = Date.now() - hiddenAt;
    hiddenAt = null;
    if (away > CONFIG.NOW_EVERY) loadNow();
    if (away > CONFIG.CHART_EVERY) load24h();
    if (away > 30 * 60000) { loadAemet(); loadCopernicus(); }
  });
  setInterval(tickClock, 15000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  checkNewVersion();
  setInterval(visible(checkNewVersion), CONFIG.VERSION_EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkNewVersion(); });
  window.addEventListener('pageshow', (e) => { if (e.persisted) checkNewVersion(); }); // vuelta desde la caché del navegador
  window.addEventListener('focus', checkNewVersion);
});
