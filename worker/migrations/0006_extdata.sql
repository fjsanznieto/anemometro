-- Datos externos que trae una tarea diaria de GitHub Actions (p. ej. Copernicus Marine: olas, agua, marea).
CREATE TABLE IF NOT EXISTS extdata (
  key TEXT PRIMARY KEY,
  json TEXT NOT NULL,
  updated INTEGER NOT NULL
);
