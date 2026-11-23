-- ============================================================
-- Duplicados: el mismo contacto que vuelve a escribir dentro de 24 h es un duplicado solo si el mensaje
-- nuevo no contradice la consulta original: no nombra otra operación, otro tipo de propiedad ni una zona
-- de otro departamento (Cap. 4, 4.6). Si nombra algo distinto, es otra consulta y se registra como lead
-- nuevo. La usa el nodo «WF1 · Buscar lead en DB». Idempotente.
-- ============================================================

-- Minúsculas, sin tildes ni signos, con un espacio al principio y al final para buscar palabras enteras.
CREATE OR REPLACE FUNCTION normalizar_texto(t TEXT) RETURNS TEXT
LANGUAGE sql IMMUTABLE AS $$
  SELECT ' ' || btrim(regexp_replace(translate(lower(COALESCE(t, '')), 'áéíóúüñàèìòù', 'aeiouunaeiou'),
                                     '[^a-z0-9]+', ' ', 'g')) || ' '
$$;

-- Operaciones que nombra un texto: compra, alquiler o venta (la persona quiere vender o tasar).
CREATE OR REPLACE FUNCTION consulta_operaciones(t TEXT) RETURNS TEXT[]
LANGUAGE sql IMMUTABLE AS $$
  SELECT ARRAY_REMOVE(ARRAY[
    CASE WHEN n ~ ' (compr|adquir)' THEN 'compra' END,
    CASE WHEN n ~ ' alquil' THEN 'alquiler' END,
    CASE WHEN n ~ ' (vend|venta |tasa)' THEN 'venta' END
  ], NULL)
  FROM (SELECT normalizar_texto(t) AS n) x
$$;

-- Tipos de propiedad que nombra un texto.
CREATE OR REPLACE FUNCTION consulta_propiedades(t TEXT) RETURNS TEXT[]
LANGUAGE sql IMMUTABLE AS $$
  SELECT ARRAY_REMOVE(ARRAY[
    CASE WHEN n ~ ' (departamento|depto|dpto|monoambiente)' THEN 'departamento' END,
    CASE WHEN n ~ ' (casa|casas|chalet) ' THEN 'casa' END,
    CASE WHEN n ~ ' (local|locales) ' THEN 'local' END,
    CASE WHEN n ~ ' (terreno|lote)' THEN 'terreno' END,
    CASE WHEN n ~ ' (cochera|garage|garaje)' THEN 'cochera' END
  ], NULL)
  FROM (SELECT normalizar_texto(t) AS n) x
$$;

-- Departamentos de Mendoza que nombra un texto, a partir de la tabla zonas (nombre, alias y departamento).
CREATE OR REPLACE FUNCTION consulta_departamentos(t TEXT) RETURNS TEXT[]
LANGUAGE sql STABLE AS $$
  SELECT COALESCE(array_agg(DISTINCT z.departamento), '{}')
  FROM zonas z
  WHERE EXISTS (
    SELECT 1 FROM unnest(z.alias || ARRAY[z.nombre, z.departamento]) a
    WHERE btrim(normalizar_texto(a)) <> '' AND normalizar_texto(t) LIKE '%' || normalizar_texto(a) || '%'
  )
$$;

-- TRUE si el mensaje nuevo nombra, en alguna dimensión, solo valores distintos de los de la consulta original.
-- Una dimensión que uno de los dos no nombra no contradice («les escribí por la casa» no dice la zona).
CREATE OR REPLACE FUNCTION consulta_contradice(nuevo TEXT, original TEXT) RETURNS BOOLEAN
LANGUAGE sql STABLE AS $$
  SELECT bool_or(cardinality(a) > 0 AND cardinality(b) > 0 AND NOT (a && b))
  FROM (VALUES
    (consulta_operaciones(nuevo),   consulta_operaciones(original)),
    (consulta_propiedades(nuevo),   consulta_propiedades(original)),
    (consulta_departamentos(nuevo), consulta_departamentos(original))
  ) d(a, b)
$$;
