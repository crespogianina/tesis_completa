-- ============================================================
-- Migración 2026-10-21: datos que necesita el análisis del experimento (Cap. 3).
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1 la aplica en cada arranque).
-- ============================================================

-- Completitud calculada por WF-2 (Cap. 3, sección 3.4). La usa la descomposición de errores
-- de H3 (columna comp_B de la planilla consolidada). Antes solo quedaba como texto en el
-- evento ia_procesado.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS completitud NUMERIC(3,2);

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_completitud_check') THEN
    ALTER TABLE leads ADD CONSTRAINT leads_completitud_check CHECK (completitud BETWEEN 0 AND 1);
  END IF;
END $$;

-- Leads ya clasificados antes de esta migración: se recupera de la descripción del evento.
UPDATE leads l SET completitud = sub.c
FROM (
  SELECT DISTINCT ON (lead_id) lead_id,
         substring(descripcion FROM 'Completitud: ([0-9.]+)')::numeric AS c
  FROM lead_events
  WHERE tipo_evento = 'ia_procesado' AND descripcion ~ 'Completitud: [0-9.]+'
  ORDER BY lead_id, created_at
) sub
WHERE l.id = sub.lead_id AND l.completitud IS NULL;

-- Lead al que corresponde un error, cuando el nodo que lo registra lo conoce (por ahora WF-4,
-- fallos de email). Los errores del Error Trigger de n8n no traen el lead: resultados_escenario_b.sql
-- los asigna por ventana de tiempo (los casos se envían de a uno).
ALTER TABLE workflow_errors ADD COLUMN IF NOT EXISTS lead_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_errors_lead ON workflow_errors(lead_id);
