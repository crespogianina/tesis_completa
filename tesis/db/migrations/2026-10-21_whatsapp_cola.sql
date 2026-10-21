-- ============================================================
-- Migración 2026-10-22: cola de mensajes de WhatsApp y turno por teléfono (WF-WA).
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1 la aplica en cada arranque).
-- ============================================================

-- ------------------------------------------------------------
-- WA_MENSAJES: cada mensaje entrante de WhatsApp. WF-WA los atiende por turno: si el cliente manda
-- varios seguidos, se responden juntos en vez de pisarse. message_sid es único: un reintento de Twilio
-- con el mismo MessageSid no se procesa dos veces. Los mensajes quedan guardados después de crear el
-- lead (wa_sessions se borra), así que la conversación del cliente no se pierde.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS wa_mensajes (
  id            BIGSERIAL PRIMARY KEY,
  telefono      TEXT        NOT NULL,
  message_sid   TEXT,
  texto         TEXT        NOT NULL,
  recibido_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  procesado_at  TIMESTAMPTZ,
  CONSTRAINT wa_mensajes_message_sid_key UNIQUE (message_sid)
);

CREATE INDEX IF NOT EXISTS idx_wa_mensajes_pendientes ON wa_mensajes(telefono, recibido_at)
  WHERE procesado_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_wa_mensajes_telefono ON wa_mensajes(telefono, recibido_at);

-- ------------------------------------------------------------
-- WA_SESSIONS: turno de procesamiento. Una sola ejecución de WF-WA por teléfono a la vez;
-- procesando_por = id de la ejecución que lo tomó. Vence solo (procesando_hasta) si una
-- ejecución se corta sin liberarlo.
-- ------------------------------------------------------------
ALTER TABLE wa_sessions ADD COLUMN IF NOT EXISTS procesando_hasta TIMESTAMPTZ;
ALTER TABLE wa_sessions ADD COLUMN IF NOT EXISTS procesando_por   TEXT;
