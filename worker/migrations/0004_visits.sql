-- Estadísticas de uso anónimas (sin cookies, sin IP, sin identificadores).
-- Una fila por tramo de visita visible y por evento de anuncio.
CREATE TABLE IF NOT EXISTS visits (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  ts       INTEGER NOT NULL,      -- ms UTC
  kind     TEXT NOT NULL,         -- 'visit' | 'ad_view' | 'ad_click'
  first    INTEGER NOT NULL,      -- 1 = empieza una visita (para contar visitas)
  seconds  INTEGER,               -- tiempo con la web a la vista en este tramo
  country  TEXT,                  -- país (lo da Cloudflare)
  region   TEXT,                  -- provincia/región aproximada (lo da Cloudflare)
  lang     TEXT,
  device   TEXT,                  -- 'movil' | 'tablet' | 'ordenador'
  app      INTEGER,               -- 1 = abierta como app instalada
  referrer TEXT,                  -- solo el dominio de origen
  host     TEXT,                  -- desde qué dirección se abrió la web
  item     TEXT                   -- anunciante (eventos de anuncio)
);
CREATE INDEX IF NOT EXISTS visits_ts ON visits (ts);
