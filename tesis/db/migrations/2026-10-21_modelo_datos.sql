-- ============================================================
-- Migración 2026-10-21: ajustes del modelo de datos (revisión, fase 4).
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1 la aplica en cada arranque).
-- ============================================================

-- ------------------------------------------------------------
-- 1. Teléfono normalizado del cliente. Misma regla que el hash de duplicados de WF-1
--    (nodo "Generar hash SHA-256"): +54 9 261 555-1234, 0261 5551234 y 2615551234 son el mismo número.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION normalizar_telefono(t TEXT) RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE d TEXT := regexp_replace(COALESCE(t, ''), '\D', '', 'g');
BEGIN
  IF d LIKE '00%' THEN d := substr(d, 3); END IF;
  IF d LIKE '54%' THEN d := substr(d, 3); END IF;
  IF length(d) = 11 AND d LIKE '9%' THEN d := substr(d, 2); END IF;
  IF d LIKE '0%' THEN d := substr(d, 2); END IF;
  RETURN NULLIF(d, '');
END $$;

-- Clientes duplicados por formato de teléfono: los leads pasan al cliente más antiguo, que conserva
-- el email y el nombre que le falten; los demás se borran. Después se normalizan los teléfonos.
-- (psql -f confirma cada sentencia por separado: la tabla temporal dura lo que dura esta sesión.)
DROP TABLE IF EXISTS clientes_dup;
CREATE TEMP TABLE clientes_dup AS
SELECT id, keep FROM (
  SELECT id, MIN(id) OVER (PARTITION BY normalizar_telefono(telefono)) AS keep
  FROM customers WHERE normalizar_telefono(telefono) IS NOT NULL
) x WHERE id <> keep;

UPDATE customers c SET email = COALESCE(c.email, o.email), nombre = COALESCE(c.nombre, o.nombre), updated_at = NOW()
FROM (SELECT DISTINCT ON (d.keep) d.keep, x.email, x.nombre
      FROM clientes_dup d JOIN customers x ON x.id = d.id ORDER BY d.keep, d.id) o
WHERE c.id = o.keep AND (c.email IS NULL OR c.nombre IS NULL);
UPDATE leads l SET customer_id = d.keep FROM clientes_dup d WHERE l.customer_id = d.id;
DELETE FROM customers c USING clientes_dup d WHERE c.id = d.id;
UPDATE customers SET telefono = normalizar_telefono(telefono)
WHERE telefono IS DISTINCT FROM normalizar_telefono(telefono);

-- Clientes sin teléfono: WF-1 los reconoce por el email.
CREATE INDEX IF NOT EXISTS idx_customers_email ON customers (lower(email));

-- ------------------------------------------------------------
-- 2. LEADS: urgencia e intención numéricas (eran TEXT) y presupuesto como monto + moneda.
-- ------------------------------------------------------------
DO $$
BEGIN
  IF (SELECT data_type FROM information_schema.columns WHERE table_name = 'leads' AND column_name = 'urgencia') = 'text' THEN
    ALTER TABLE leads
      ALTER COLUMN urgencia  TYPE NUMERIC(3,2) USING CASE WHEN trim(urgencia)  ~ '^[0-9]*\.?[0-9]+$' THEN trim(urgencia)::numeric  END,
      ALTER COLUMN intencion TYPE NUMERIC(3,2) USING CASE WHEN trim(intencion) ~ '^[0-9]*\.?[0-9]+$' THEN trim(intencion)::numeric END;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_urgencia_intencion_check') THEN
    ALTER TABLE leads ADD CONSTRAINT leads_urgencia_intencion_check
      CHECK (urgencia BETWEEN 0 AND 1 AND intencion BETWEEN 0 AND 1);
  END IF;
END $$;

-- Lo calcula WF-2 a partir del texto de presupuesto; WF-4 lo usa para buscar propiedades por precio.
ALTER TABLE leads ADD COLUMN IF NOT EXISTS presupuesto_monto  NUMERIC(14,2);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS presupuesto_moneda TEXT;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'leads_presupuesto_moneda_check') THEN
    ALTER TABLE leads ADD CONSTRAINT leads_presupuesto_moneda_check CHECK (presupuesto_moneda IN ('ARS', 'USD'));
  END IF;
END $$;

-- ------------------------------------------------------------
-- 3. SEGUIMIENTOS: estado 'procesando' (WF-4 reclama cada seguimiento antes de enviarlo) y a lo sumo
--    uno abierto por lead e intento.
-- ------------------------------------------------------------
-- Duplicados abiertos existentes: queda el más antiguo, el resto se cancela.
UPDATE seguimientos s SET estado = 'cancelado', updated_at = NOW()
FROM (SELECT id, ROW_NUMBER() OVER (PARTITION BY lead_id, intento_actual ORDER BY id) AS n
      FROM seguimientos WHERE estado IN ('pendiente', 'procesando')) d
WHERE s.id = d.id AND d.n > 1;
CREATE UNIQUE INDEX IF NOT EXISTS uq_seguimientos_abierto ON seguimientos (lead_id, intento_actual)
  WHERE estado IN ('pendiente', 'procesando');

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'seguimientos_estado_check') THEN
    ALTER TABLE seguimientos ADD CONSTRAINT seguimientos_estado_check CHECK (estado IN (
      'pendiente', 'procesando', 'enviado', 'notificado_agente', 'cancelado', 'completado'));
  END IF;
END $$;

-- ------------------------------------------------------------
-- 4. AGENTES: bloqueo por intentos de login (WF-7: 5 contraseñas incorrectas seguidas = 15 minutos).
-- ------------------------------------------------------------
ALTER TABLE agentes ADD COLUMN IF NOT EXISTS intentos_fallidos INT NOT NULL DEFAULT 0;
ALTER TABLE agentes ADD COLUMN IF NOT EXISTS bloqueado_hasta   TIMESTAMPTZ;

-- ------------------------------------------------------------
-- 5. PROPIEDADES: agente_id referencia a agentes (NOT VALID: no revisa los datos de ejemplo del seed).
-- ------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'propiedades_agente_id_fkey') THEN
    ALTER TABLE propiedades ADD CONSTRAINT propiedades_agente_id_fkey
      FOREIGN KEY (agente_id) REFERENCES agentes(id) ON DELETE SET NULL NOT VALID;
  END IF;
END $$;

-- ------------------------------------------------------------
-- 6. updated_at / fecha_actualizacion automáticos (antes solo propiedades tenía el trigger y el resto
--    dependía de que cada consulta se acordara de actualizarlo).
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

CREATE OR REPLACE FUNCTION set_fecha_actualizacion()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.fecha_actualizacion = NOW(); RETURN NEW; END;
$$;

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY['customers', 'seguimientos', 'agentes'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_' || t || '_updated_at') THEN
      EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()',
                     'trg_' || t || '_updated_at', t);
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'trg_leads_fecha_actualizacion') THEN
    CREATE TRIGGER trg_leads_fecha_actualizacion BEFORE UPDATE ON leads
      FOR EACH ROW EXECUTE FUNCTION set_fecha_actualizacion();
  END IF;
END $$;
