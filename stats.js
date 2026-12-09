// Página de estadísticas de uso: lee /api/stats del servidor y lo pinta.
'use strict';
const WORKER_URL = 'https://punta-umbria-windts.javisanz-984.workers.dev';
const API = /(^|\.)github\.io$|^localhost$|^127\./.test(location.hostname)
  ? (new URLSearchParams(location.search).get('api') || WORKER_URL) : location.origin;
const $ = (id) => document.getElementById(id);
const nf = new Intl.NumberFormat('es-ES');
const countryName = (() => { try { const d = new Intl.DisplayNames(['es'], { type: 'region' }); return (c) => (c ? d.of(c) : 'Desconocido'); } catch { return (c) => c || 'Desconocido'; } })();
const langName = (() => { try { const d = new Intl.DisplayNames(['es'], { type: 'language' }); return (c) => (c ? d.of(c) : 'Desconocido'); } catch { return (c) => c || 'Desconocido'; } })();
// Cloudflare da las comunidades en inglés (Andalusia, Catalonia…): las pasamos a español.
const REGIONS_ES = {
  'andalusia': 'Andalucía', 'aragon': 'Aragón', 'asturias': 'Asturias', 'principality of asturias': 'Asturias',
  'balearic islands': 'Islas Baleares', 'illes balears': 'Islas Baleares', 'basque country': 'País Vasco',
  'canary islands': 'Canarias', 'cantabria': 'Cantabria', 'castille and león': 'Castilla y León',
  'castile and león': 'Castilla y León', 'castille and leon': 'Castilla y León', 'castile and leon': 'Castilla y León',
  'castille-la mancha': 'Castilla-La Mancha', 'castile-la mancha': 'Castilla-La Mancha', 'castilla-la mancha': 'Castilla-La Mancha',
  'catalonia': 'Cataluña', 'ceuta': 'Ceuta', 'extremadura': 'Extremadura', 'galicia': 'Galicia', 'la rioja': 'La Rioja',
  'madrid': 'Madrid', 'community of madrid': 'Madrid', 'melilla': 'Melilla', 'murcia': 'Región de Murcia',
  'region of murcia': 'Región de Murcia', 'navarre': 'Navarra', 'navarra': 'Navarra', 'chartered community of navarre': 'Navarra',
  'valencia': 'Comunidad Valenciana', 'valencian community': 'Comunidad Valenciana', 'comunitat valenciana': 'Comunidad Valenciana',
};
const regionName = (r) => (r ? REGIONS_ES[r.trim().toLowerCase()] || r : 'Desconocida');
const DEVICES = { movil: 'Móvil', tablet: 'Tablet', ordenador: 'Ordenador' };
const dur = (s) => (s >= 60 ? `${Math.floor(s / 60)} min ${Math.round(s % 60)} s` : `${Math.round(s)} s`);
const charts = {};

function bars(id, rows, label, value = (r) => r.n, extra = () => '') {
  const total = rows.reduce((a, r) => a + (value(r) || 0), 0) || 1;
  $(id).innerHTML = rows.length ? rows.map((r) => {
    const pct = Math.round(((value(r) || 0) / total) * 100);
    return `<li><span class="bl">${label(r)}</span><span class="bv">${nf.format(value(r) || 0)}${extra(r)} · ${pct}%</span><i style="width:${pct}%"></i></li>`;
  }).join('') : '<li class="empty">Aún sin datos</li>';
}

function chart(id, labels, data, color) {
  if (!window.Chart) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart($(id), {
    type: 'bar',
    data: { labels, datasets: [{ data, backgroundColor: color, borderRadius: 4 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { x: { ticks: { color: '#8a9ab5', maxRotation: 0, autoSkip: true } , grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: '#8a9ab5', precision: 0 }, grid: { color: 'rgba(255,255,255,.05)' } } } },
  });
}

async function load() {
  const days = $('days').value;
  const key = localStorage.getItem('statsKey') || '';
  let d;
  try {
    const r = await fetch(`${API}/api/stats?days=${days}`, { cache: 'no-store', headers: { 'X-Stats-Key': key } });
    if (r.status === 401) { showLogin(!!key); return; }
    d = await r.json();
  } catch { return; }
  $('login').hidden = true; $('panel').hidden = false;
  $('k-visits').textContent = nf.format(d.visits);
  $('k-perday').textContent = nf.format(Math.round((d.visits / d.days) * 10) / 10);
  $('k-time').textContent = dur(d.avg_seconds);
  $('k-app').textContent = `${d.app_share}%`;
  chart('c-days', d.by_day.map((r) => r.day.slice(5).split('-').reverse().join('/')), d.by_day.map((r) => r.visits), '#38bdf8');
  const hours = Array.from({ length: 24 }, (_, h) => (d.hours.find((r) => r.k === h) || { n: 0 }).n);
  chart('c-hours', hours.map((_, h) => `${h}h`), hours, '#22c55e');
  bars('l-countries', d.countries, (r) => countryName(r.k));
  bars('l-regions', d.regions_es, (r) => regionName(r.k));
  bars('l-langs', d.langs, (r) => langName(r.k));
  bars('l-devices', d.devices, (r) => DEVICES[r.k] || 'Otro');
  bars('l-refs', d.referrers, (r) => r.k || 'Directo / app / WhatsApp');
  bars('l-ads', d.ads, (r) => r.k, (r) => r.views, (r) => ` vistas · ${nf.format(r.clicks)} clics (${r.views ? Math.round((r.clicks / r.views) * 1000) / 10 : 0}%)`);
}

// Privadas: pide la clave (secreto STATS_KEY del servidor) y la recuerda en este aparato.
function showLogin(wrong) {
  $('panel').hidden = true; $('login').hidden = false; $('login-err').hidden = !wrong;
  if (wrong) localStorage.removeItem('statsKey');
  $('key').focus();
}

document.addEventListener('DOMContentLoaded', () => {
  $('days').addEventListener('change', load);
  $('login').addEventListener('submit', (e) => { e.preventDefault(); localStorage.setItem('statsKey', $('key').value.trim()); load(); });
  load();
});
