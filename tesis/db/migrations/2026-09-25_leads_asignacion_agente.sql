-- Migración para bases creadas ANTES del 25/09/2026.
-- Los scripts de db/init solo corren con el volumen vacío; esta migración agrega a una base
-- existente las columnas de asignación que usan WF-8 (Asignar Agente) y WF-6 (Obtener Leads).
-- Es idempotente: se puede correr más de una vez.
-- Uso (PowerShell o bash):
--   docker exec -i tesis_postgres psql -U n8n -d n8n -v ON_ERROR_STOP=1 < db/migrations/2026-09-25_leads_asignacion_agente.sql

ALTER TABLE leads ADD COLUMN IF NOT EXISTS agente_id        BIGINT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS agente_nombre    TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS fecha_asignacion TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_leads_agente ON leads(agente_id);
