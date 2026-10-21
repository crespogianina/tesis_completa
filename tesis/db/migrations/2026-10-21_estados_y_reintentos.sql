-- ============================================================
-- Migración 2026-10-21: lista única de estados del lead y tope de
-- reintentos de email. Idempotente: se puede correr más de una vez
-- (scripts/levantar.ps1 la aplica en cada arranque).
-- ============================================================

-- ------------------------------------------------------------
-- Estados del lead. Automáticos: nuevo | en_seguimiento | revision_manual.
-- Los marca el agente desde el panel: contactado | en_negociacion | cerrado | perdido.
-- Estados viejos que ya no usa ningún workflow:
--   calificado / en_proceso / baja_prioridad (los ponía WF-2) y priorizado (no lo ponía nadie).
--   Esos leads tienen prioridad pero WF-3 no les programó seguimiento: vuelven a 'nuevo'.
--   Cualquier otro valor desconocido pasa a revisión manual para que lo vea una persona.
-- ------------------------------------------------------------
UPDATE leads SET estado = 'nuevo', fecha_actualizacion = NOW()
WHERE estado IN ('calificado', 'en_proceso', 'baja_prioridad', 'priorizado');

UPDATE leads SET estado = 'revision_manual', fecha_actualizacion = NOW()
WHERE estado NOT IN ('nuevo', 'en_seguimiento', 'revision_manual',
                     'contactado', 'en_negociacion', 'cerrado', 'perdido');

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_estado_check') THEN
    ALTER TABLE leads ADD CONSTRAINT leads_estado_check CHECK (estado IN (
      'nuevo', 'en_seguimiento', 'revision_manual',
      'contactado', 'en_negociacion', 'cerrado', 'perdido'));
  END IF;
END $$;

COMMENT ON COLUMN leads.estado IS
  'Automáticos: nuevo | en_seguimiento | revision_manual. '
  'Los marca el agente desde el panel: contactado | en_negociacion | cerrado (operación concretada) | perdido. '
  'Estos cuatro y revision_manual detienen el seguimiento automático (WF-3 y WF-4).';

-- ------------------------------------------------------------
-- SEGUIMIENTOS: fallos de envío de email. WF-4 reintenta cada 1 h y,
-- al tercer fallo, cancela el seguimiento y registra un evento en el lead.
-- ------------------------------------------------------------
ALTER TABLE seguimientos ADD COLUMN IF NOT EXISTS fallos_envio INT NOT NULL DEFAULT 0;
