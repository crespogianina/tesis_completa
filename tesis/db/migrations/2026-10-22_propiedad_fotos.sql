-- ============================================================
-- Migración 2026-10-22: fotos de las propiedades (panel, WF-9).
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1 la aplica en cada arranque).
--
-- Las fotos se guardan en la base (no en una carpeta) para que viajen con el backup de Postgres y
-- n8n las sirva sin un volumen extra. El panel las achica antes de subirlas (máx. 1600 px, JPEG),
-- así que cada una pesa unos cientos de KB.
-- El id es un UUID para que el link de una foto no permita adivinar el de las demás: el endpoint
-- que las muestra es público (las fotos se mandan a los clientes).
-- Las columnas url_fotos / foto_principal de propiedades no se usan (ningún workflow las lee).
-- ============================================================
CREATE TABLE IF NOT EXISTS propiedad_fotos (
  id            UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  propiedad_id  BIGINT      NOT NULL REFERENCES propiedades(id) ON DELETE CASCADE,
  orden         INT         NOT NULL DEFAULT 0,   -- la de menor orden es la portada
  mime          TEXT        NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp')),
  datos         BYTEA       NOT NULL,
  bytes         INT         NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_propiedad_fotos_propiedad ON propiedad_fotos(propiedad_id, orden, created_at);

-- ------------------------------------------------------------
-- Datos de la ficha de la propiedad (página de detalle del panel). Columnas nuevas y opcionales:
-- WF-4 lee columnas con nombre, así que no le cambian nada.
-- ------------------------------------------------------------
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS latitud          NUMERIC(9,6);
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS longitud         NUMERIC(9,6);
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS antiguedad_anios INT;      -- 0 = a estrenar
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS apto_credito     BOOLEAN;  -- null = sin dato
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS acepta_mascotas  BOOLEAN;
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS disposicion      TEXT;     -- frente | contrafrente | interno | lateral
ALTER TABLE propiedades ADD COLUMN IF NOT EXISTS orientacion      TEXT;     -- norte | sur | este | oeste | ...

-- Ubicación aproximada (centro de la zona) para las 16 propiedades de ejemplo, así el mapa se ve en
-- la demo. Solo toca filas del seed (url_ficha de ejemplo) que todavía no tienen ubicación.
UPDATE propiedades p SET latitud = z.lat + (p.id % 5) * 0.0021, longitud = z.lng - (p.id % 3) * 0.0024
FROM (VALUES
  ('centro', -32.8895, -68.8458), ('palermo', -32.8935, -68.8420), ('godoy cruz', -32.9253, -68.8440),
  ('maipu', -32.9833, -68.7833), ('guaymallen', -32.8960, -68.8030), ('chacras de coria', -32.9880, -68.8750),
  ('lujan de cuyo', -33.0360, -68.8770), ('vistalba', -33.0230, -68.9000), ('villa carlos paz', -31.4241, -64.4978)
) AS z(zona, lat, lng)
WHERE lower(p.zona) = z.zona AND p.latitud IS NULL AND p.url_ficha LIKE 'https://marketflow.com.ar/propiedades/%';
