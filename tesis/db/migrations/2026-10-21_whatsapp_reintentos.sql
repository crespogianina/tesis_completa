-- ============================================================
-- Migración 2026-10-21: reintentos de WF-WA cuando Gemini no responde.
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1 la aplica en cada arranque).
-- ============================================================

-- ------------------------------------------------------------
-- WA_SESSIONS: si Gemini falla, los mensajes vuelven a la cola y se reintentan más tarde en vez de
-- pedirle al cliente que los repita. ia_fallos cuenta los intentos fallidos seguidos (a los 3 se crea
-- el lead igual, para revisión manual); ia_reintentar_desde frena el reintento inmediato: hasta esa hora
-- solo un mensaje nuevo del cliente vuelve a llamar a Gemini.
-- ------------------------------------------------------------
ALTER TABLE wa_sessions ADD COLUMN IF NOT EXISTS ia_fallos           INT NOT NULL DEFAULT 0;
ALTER TABLE wa_sessions ADD COLUMN IF NOT EXISTS ia_reintentar_desde TIMESTAMPTZ;

-- ------------------------------------------------------------
-- WA_MENSAJES: tomado_por = id de la ejecución que tomó el mensaje y todavía no terminó. Al terminar
-- ("Liberar turno") vuelve a NULL. Si la ejecución se corta (reinicio de n8n, caída), el barrido de
-- cada 2 minutos devuelve esos mensajes a la cola en vez de darlos por atendidos sin respuesta.
-- ------------------------------------------------------------
ALTER TABLE wa_mensajes ADD COLUMN IF NOT EXISTS tomado_por TEXT;

CREATE INDEX IF NOT EXISTS idx_wa_mensajes_tomados ON wa_mensajes(procesado_at) WHERE tomado_por IS NOT NULL;
