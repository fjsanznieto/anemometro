-- Lecturas brutas (cada ~5 s). Se guardan 48 h.
CREATE TABLE IF NOT EXISTS readings (
  ts           INTEGER PRIMARY KEY,  -- hora de llegada, ms UTC
  wind_kt      REAL,                 -- viento medio (nudos)
  gust_kt      REAL,                 -- racha (nudos)
  max_gust_kt  REAL,                 -- racha máxima del día según la estación
  dir          INTEGER,              -- dirección (grados, de donde viene)
  temp_c       REAL,
  humidity     INTEGER,
  pressure_hpa REAL,
  uv           REAL,
  solar_wm2    REAL,
  rain_rate_mm REAL,
  rain_day_mm  REAL
);

-- Medias por minuto. Se guardan para siempre (histórico).
CREATE TABLE IF NOT EXISTS minutes (
  minute       INTEGER PRIMARY KEY,  -- inicio del minuto, ms UTC
  n            INTEGER NOT NULL,     -- lecturas en ese minuto
  wind_sum     REAL NOT NULL,        -- para la media
  wind_max     REAL,
  gust_max     REAL,
  dir_u        REAL NOT NULL,        -- suma de vectores para la dirección media
  dir_v        REAL NOT NULL,
  temp_sum     REAL,
  hum_sum      REAL,
  press_sum    REAL,
  uv_max       REAL,
  solar_sum    REAL,
  rain_day_mm  REAL                  -- último valor del minuto
);
