-- ============================================================
-- Migración 2026-09-29: agentes del panel (login y asignación) y
-- estados comerciales que marca el agente.
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1
-- la aplica en cada arranque).
-- ============================================================

-- bcrypt para las contraseñas del panel (crypt / gen_salt)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ------------------------------------------------------------
-- AGENTES: personas que usan el panel y a quienes se asignan leads.
-- rol 'admin' puede crear agentes y asignar a cualquiera;
-- rol 'agente' puede tomar leads para sí y cambiar su estado.
-- password_hash NULL = el agente existe pero todavía no puede ingresar.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS agentes (
  id             BIGSERIAL PRIMARY KEY,
  nombre         TEXT        NOT NULL,
  email          TEXT        NOT NULL,
  telefono       TEXT,
  rol            TEXT        NOT NULL DEFAULT 'agente' CHECK (rol IN ('admin', 'agente')),
  password_hash  TEXT,
  activo         BOOLEAN     NOT NULL DEFAULT true,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT agentes_email_key UNIQUE (email)
);

-- leads.agente_id pasa a referenciar agentes. NOT VALID: no revisa filas viejas
-- (asignaciones de prueba anteriores a esta tabla), sí controla las nuevas.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_agente_id_fkey') THEN
    ALTER TABLE leads ADD CONSTRAINT leads_agente_id_fkey
      FOREIGN KEY (agente_id) REFERENCES agentes(id) ON DELETE SET NULL NOT VALID;
  END IF;
END $$;

COMMENT ON COLUMN leads.estado IS
  'Automáticos: nuevo | priorizado | en_seguimiento | revision_manual. '
  'Los marca el agente desde el panel: contactado | en_negociacion | cerrado (operación concretada) | perdido.';
