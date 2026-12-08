-- Origen de cada lectura (stationtype que envía la estación o el simulador).
ALTER TABLE readings ADD COLUMN source TEXT;
