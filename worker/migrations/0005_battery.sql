-- Sensores con batería baja según la estación (nombres separados por comas; vacío = todo bien).
ALTER TABLE readings ADD COLUMN batt_low TEXT;
