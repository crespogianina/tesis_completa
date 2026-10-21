-- ============================================================
--  MARKETFLOW — Datos de prueba de propiedades (Mendoza)
--  La tabla `propiedades` y sus índices se crean en 01_schema.sql.
--  Este archivo solo agrega el trigger updated_at y el seed.
--  (Antes duplicaba el CREATE TABLE y rompía el init de Postgres.)
-- ============================================================

-- ── Trigger updated_at ───────────────────────────────────────
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$;

CREATE TRIGGER trg_propiedades_updated_at
  BEFORE UPDATE ON propiedades
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();


-- ============================================================
-- 2. DATOS DE PRUEBA — MENDOZA
--    6 alquileres + 6 compras + 2 locales + 2 terrenos
-- ============================================================

INSERT INTO propiedades (
  titulo, descripcion_corta, tipo_operacion, tipo_propiedad,
  estado, zona, direccion, ciudad,
  ambientes, dormitorios, banos, superficie_m2, superficie_total,
  piso, cochera, amenities,
  precio, moneda, expensas,
  url_ficha, foto_principal,
  destacada, tags,
  agente_nombre, agente_telefono, agente_email
) VALUES

-- ── ALQUILERES ────────────────────────────────────────────────

(
  'Departamento moderno en el Centro',
  'Monoambiente a estrenar con balcón y excelente luminosidad. A pasos de la peatonal.',
  'alquiler', 'departamento', 'disponible',
  'centro', 'Av. San Martín 450', 'Mendoza',
  1, 0, 1, 42.00, 42.00,
  3, false, ARRAY['seguridad 24hs', 'portero eléctrico'],
  280000, 'ARS', 35000,
  'https://marketflow.com.ar/propiedades/1', null,
  true, ARRAY['a estrenar', 'luminoso', 'balcon'],
  'Lucas Fernández', '2614001001', 'lucas@marketflow.com.ar'
),
(
  'Departamento 2 ambientes en Godoy Cruz',
  'Planta baja con jardín privado. Ideal pareja o profesional. Cochera incluida.',
  'alquiler', 'departamento', 'disponible',
  'godoy cruz', 'Calle Mitre 820', 'Mendoza',
  2, 1, 1, 58.00, 65.00,
  0, true, ARRAY['jardín privado', 'lavadero'],
  350000, 'ARS', 28000,
  'https://marketflow.com.ar/propiedades/2', null,
  false, ARRAY['planta baja', 'jardin', 'cochera'],
  'Valentina Ruiz', '2614001002', 'valentina@marketflow.com.ar'
),
(
  'Casa 3 dormitorios en Maipú',
  'Casa amplia con patio y parrilla. Barrio tranquilo, a 10 minutos del centro.',
  'alquiler', 'casa', 'disponible',
  'maipu', 'Calle Las Heras 310', 'Mendoza',
  4, 3, 2, 110.00, 200.00,
  0, true, ARRAY['patio', 'parrilla', 'lavadero'],
  480000, 'ARS', null,
  'https://marketflow.com.ar/propiedades/3', null,
  true, ARRAY['amplia', 'parrilla', 'barrio tranquilo'],
  'Lucas Fernández', '2614001001', 'lucas@marketflow.com.ar'
),
(
  'Departamento 3 ambientes en Palermo Mendoza',
  'Piso alto con vista a la cordillera. Edificio con pileta y sum.',
  'alquiler', 'departamento', 'disponible',
  'palermo', 'Av. Colón 1200', 'Mendoza',
  3, 2, 1, 75.00, 75.00,
  8, true, ARRAY['pileta', 'sum', 'gimnasio', 'seguridad 24hs'],
  520000, 'ARS', 55000,
  'https://marketflow.com.ar/propiedades/4', null,
  false, ARRAY['vista cordillera', 'pileta', 'piso alto'],
  'Valentina Ruiz', '2614001002', 'valentina@marketflow.com.ar'
),
(
  'Casa en Villa Carlos Paz — Alquiler temporario',
  'Casa con pileta privada para alquiler mensual. A 2 cuadras del lago.',
  'alquiler', 'casa', 'disponible',
  'villa carlos paz', 'Calle Los Álamos 45', 'Villa Carlos Paz',
  3, 2, 2, 90.00, 150.00,
  0, false, ARRAY['pileta privada', 'parrilla', 'wifi'],
  600000, 'ARS', null,
  'https://marketflow.com.ar/propiedades/5', null,
  true, ARRAY['pileta', 'lago', 'temporario'],
  'Lucas Fernández', '2614001001', 'lucas@marketflow.com.ar'
),
(
  'Monoambiente en Guaymallén',
  'Ideal estudiante o joven profesional. Cerca de universidades y transporte.',
  'alquiler', 'departamento', 'disponible',
  'guaymallen', 'Av. Acceso Este 560', 'Mendoza',
  1, 0, 1, 35.00, 35.00,
  2, false, ARRAY['portero eléctrico'],
  210000, 'ARS', 22000,
  'https://marketflow.com.ar/propiedades/6', null,
  false, ARRAY['economico', 'estudiantes', 'transporte'],
  'Valentina Ruiz', '2614001002', 'valentina@marketflow.com.ar'
),

-- ── COMPRAS ───────────────────────────────────────────────────

(
  'Departamento 2 ambientes en venta — Centro',
  'Semipiso con vista panorámica. Ideal inversión o vivienda. Escritura inmediata.',
  'compra', 'departamento', 'disponible',
  'centro', 'Av. España 890', 'Mendoza',
  2, 1, 1, 55.00, 55.00,
  6, false, ARRAY['vista panorámica', 'seguridad 24hs'],
  85000, 'USD', 42000,
  'https://marketflow.com.ar/propiedades/7', null,
  true, ARRAY['inversion', 'semipiso', 'escritura inmediata'],
  'Martín López', '2614001003', 'martin@marketflow.com.ar'
),
(
  'Casa en venta — Chacras de Coria',
  'Casa de categoría con pileta, jardín y triple altura. Barrio privado.',
  'compra', 'casa', 'disponible',
  'chacras de coria', 'Calle Palmares 220', 'Mendoza',
  5, 4, 3, 280.00, 500.00,
  0, true, ARRAY['pileta', 'jardín', 'triple altura', 'barrio privado', 'seguridad 24hs'],
  320000, 'USD', null,
  'https://marketflow.com.ar/propiedades/8', null,
  true, ARRAY['lujo', 'barrio privado', 'pileta'],
  'Martín López', '2614001003', 'martin@marketflow.com.ar'
),
(
  'Departamento 3 ambientes en venta — Godoy Cruz',
  'En pozo, entrega 2026. Financiación directa con el desarrollador.',
  'compra', 'departamento', 'disponible',
  'godoy cruz', 'Av. San Martín 1540', 'Mendoza',
  3, 2, 2, 72.00, 72.00,
  4, true, ARRAY['en pozo', 'financiación'],
  95000, 'USD', null,
  'https://marketflow.com.ar/propiedades/9', null,
  false, ARRAY['en pozo', 'financiacion', 'entrega 2026'],
  'Valentina Ruiz', '2614001002', 'valentina@marketflow.com.ar'
),
(
  'Casa de campo en Luján de Cuyo',
  'Finca con viñedo de 2 hectáreas, casa principal y dependencias.',
  'compra', 'casa', 'disponible',
  'lujan de cuyo', 'Ruta 15 km 8', 'Mendoza',
  6, 4, 3, 350.00, 20000.00,
  0, true, ARRAY['viñedo', 'finca', 'dependencias', 'pozo de agua'],
  450000, 'USD', null,
  'https://marketflow.com.ar/propiedades/10', null,
  false, ARRAY['campo', 'finca', 'viñedo'],
  'Martín López', '2614001003', 'martin@marketflow.com.ar'
),
(
  'Monoambiente en venta — ideal inversión',
  'Rentado actualmente. Renta del 6% anual en USD. Documentación en orden.',
  'compra', 'departamento', 'disponible',
  'centro', 'Calle Rivadavia 320', 'Mendoza',
  1, 0, 1, 38.00, 38.00,
  2, false, ARRAY['rentado', 'inversion'],
  42000, 'USD', 18000,
  'https://marketflow.com.ar/propiedades/11', null,
  true, ARRAY['inversion', 'rentado', 'renta dolares'],
  'Lucas Fernández', '2614001001', 'lucas@marketflow.com.ar'
),
(
  'Departamento 2 ambientes en Maipú',
  'A estrenar. Complejo con seguridad, pileta y sum. Excelente calidad constructiva.',
  'compra', 'departamento', 'disponible',
  'maipu', 'Av. Libertador 780', 'Mendoza',
  2, 1, 1, 62.00, 62.00,
  1, true, ARRAY['a estrenar', 'pileta', 'sum', 'seguridad 24hs'],
  78000, 'USD', 35000,
  'https://marketflow.com.ar/propiedades/12', null,
  false, ARRAY['a estrenar', 'pileta', 'complejo'],
  'Valentina Ruiz', '2614001002', 'valentina@marketflow.com.ar'
),

-- ── LOCALES COMERCIALES ───────────────────────────────────────

(
  'Local comercial en alquiler — Peatonal',
  'Excelente ubicación sobre peatonal Sarmiento. 80m², vidriera doble. Gran flujo peatonal.',
  'alquiler', 'local', 'disponible',
  'centro', 'Peatonal Sarmiento 120', 'Mendoza',
  null, null, 1, 80.00, 80.00,
  0, false, ARRAY['vidriera doble', 'depósito', 'baño'],
  750000, 'ARS', null,
  'https://marketflow.com.ar/propiedades/13', null,
  true, ARRAY['peatonal', 'alta visibilidad', 'comercial'],
  'Martín López', '2614001003', 'martin@marketflow.com.ar'
),
(
  'Local en venta — Godoy Cruz',
  'Local esquina de 120m² con estacionamiento propio. Apto cualquier rubro.',
  'compra', 'local', 'disponible',
  'godoy cruz', 'Av. San Martín 890', 'Mendoza',
  null, null, 1, 120.00, 120.00,
  0, true, ARRAY['esquina', 'estacionamiento propio'],
  180000, 'USD', null,
  'https://marketflow.com.ar/propiedades/14', null,
  false, ARRAY['esquina', 'estacionamiento', 'inversion comercial'],
  'Martín López', '2614001003', 'martin@marketflow.com.ar'
),

-- ── TERRENOS ──────────────────────────────────────────────────

(
  'Terreno en venta — Vistalba',
  'Lote de 600m² en barrio cerrado con vista a la cordillera. Todos los servicios.',
  'compra', 'terreno', 'disponible',
  'vistalba', 'Barrio Los Aromos, Lote 42', 'Mendoza',
  null, null, null, null, 600.00,
  null, false, ARRAY['barrio cerrado', 'vista cordillera', 'todos los servicios'],
  65000, 'USD', null,
  'https://marketflow.com.ar/propiedades/15', null,
  true, ARRAY['barrio cerrado', 'cordillera', 'lote'],
  'Martín López', '2614001003', 'martin@marketflow.com.ar'
),
(
  'Terreno en venta — Maipú',
  'Lote urbano de 400m² en zona residencial. Apto construcción inmediata.',
  'compra', 'terreno', 'disponible',
  'maipu', 'Calle Urquiza 450', 'Mendoza',
  null, null, null, null, 400.00,
  null, false, ARRAY['urbano', 'construccion inmediata'],
  28000, 'USD', null,
  'https://marketflow.com.ar/propiedades/16', null,
  false, ARRAY['urbano', 'residencial', 'lote'],
  'Lucas Fernández', '2614001001', 'lucas@marketflow.com.ar'
);

-- ============================================================
-- 3. VERIFICACIÓN
-- ============================================================
SELECT 
  tipo_operacion,
  tipo_propiedad,
  COUNT(*) as cantidad,
  MIN(precio) as precio_min,
  MAX(precio) as precio_max,
  moneda
FROM propiedades
GROUP BY tipo_operacion, tipo_propiedad, moneda
ORDER BY tipo_operacion, tipo_propiedad;