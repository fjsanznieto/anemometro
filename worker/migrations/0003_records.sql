-- Récords históricos (temperatura mínima y máxima de siempre), los mantiene la tarea diaria.
CREATE TABLE IF NOT EXISTS records (
  key   TEXT PRIMARY KEY,  -- 'temp_min' | 'temp_max'
  value REAL NOT NULL,
  ts    INTEGER NOT NULL   -- minuto en que se dio (ms UTC)
);
