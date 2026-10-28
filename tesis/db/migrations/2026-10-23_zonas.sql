-- ============================================================
-- Migración 2026-10-23: zonas de Mendoza (sugerencias de propiedades del panel, WF-9).
-- Idempotente: se puede correr más de una vez (scripts/levantar.ps1 la aplica en cada arranque).
--
-- Para qué: los clientes escriben la zona de muchas formas ("5ta Sección", "Quinta", "calle Arístides",
-- "Maipú", "maipu") y la búsqueda necesita saber qué zona es y dónde queda, para ordenar las
-- propiedades por cercanía (una de Godoy Cruz está más cerca de Maipú que una del centro).
-- Coordenadas aproximadas del centro de cada zona. Los alias se escriben sin tildes y en minúsculas.
-- Ningún workflow del experimento (WF-1 a WF-8, WF-WA) usa esta tabla.
-- ============================================================
CREATE TABLE IF NOT EXISTS zonas (
  id            SERIAL PRIMARY KEY,
  nombre        TEXT NOT NULL UNIQUE,      -- como se muestra: "Quinta Sección"
  departamento  TEXT NOT NULL,             -- departamento de Mendoza al que pertenece
  latitud       NUMERIC(9,6) NOT NULL,
  longitud      NUMERIC(9,6) NOT NULL,
  alias         TEXT[] NOT NULL DEFAULT '{}'
);

INSERT INTO zonas (nombre, departamento, latitud, longitud, alias) VALUES
  ('Centro',              'Capital',       -32.8895, -68.8458, '{centro,microcentro,ciudad de mendoza,capital,mendoza capital,ciudad,peatonal,plaza independencia}'),
  ('Primera Sección',     'Capital',       -32.8790, -68.8400, '{primera seccion,1ra seccion,1era seccion,parque central}'),
  ('Cuarta Sección',      'Capital',       -32.8720, -68.8450, '{cuarta seccion,4ta seccion}'),
  ('Quinta Sección',      'Capital',       -32.8890, -68.8560, '{quinta seccion,5ta seccion,quinta,aristides,aristides villanueva,emilio civit}'),
  ('Sexta Sección',       'Capital',       -32.8810, -68.8520, '{sexta seccion,6ta seccion}'),
  ('Barrio Cívico',       'Capital',       -32.8960, -68.8530, '{barrio civico}'),
  ('Parque San Martín',   'Capital',       -32.8880, -68.8740, '{parque san martin,parque general san martin,el parque,uncuyo,ciudad universitaria}'),
  ('Godoy Cruz',          'Godoy Cruz',    -32.9253, -68.8440, '{godoy cruz}'),
  ('Barrio Bombal',       'Godoy Cruz',    -32.9100, -68.8490, '{bombal,barrio bombal}'),
  ('Palmares',            'Godoy Cruz',    -32.9470, -68.8650, '{palmares}'),
  ('Guaymallén',          'Guaymallén',    -32.9000, -68.7850, '{guaymallen,villa nueva}'),
  ('Dorrego',             'Guaymallén',    -32.9060, -68.8180, '{dorrego}'),
  ('San José',            'Guaymallén',    -32.8880, -68.8160, '{san jose}'),
  ('Rodeo de la Cruz',    'Guaymallén',    -32.9170, -68.7400, '{rodeo de la cruz}'),
  ('Las Heras',           'Las Heras',     -32.8500, -68.8270, '{las heras}'),
  ('El Challao',          'Las Heras',     -32.8640, -68.8790, '{challao,el challao}'),
  ('El Plumerillo',       'Las Heras',     -32.8330, -68.8090, '{plumerillo,el plumerillo}'),
  ('Maipú',               'Maipú',         -32.9833, -68.7833, '{maipu}'),
  ('Luzuriaga',           'Maipú',         -32.9420, -68.7980, '{luzuriaga}'),
  ('Coquimbito',          'Maipú',         -32.9670, -68.7560, '{coquimbito}'),
  ('Russell',             'Maipú',         -33.0170, -68.8160, '{russell}'),
  ('Luján de Cuyo',       'Luján de Cuyo', -33.0360, -68.8770, '{lujan de cuyo,lujan}'),
  ('Chacras de Coria',    'Luján de Cuyo', -32.9880, -68.8750, '{chacras de coria,chacras}'),
  ('Vistalba',            'Luján de Cuyo', -33.0230, -68.9000, '{vistalba}'),
  ('Carrodilla',          'Luján de Cuyo', -32.9700, -68.8550, '{carrodilla}'),
  ('Mayor Drummond',      'Luján de Cuyo', -33.0000, -68.8640, '{mayor drummond,drummond}'),
  ('Perdriel',            'Luján de Cuyo', -33.0670, -68.8970, '{perdriel}')
ON CONFLICT (nombre) DO UPDATE SET
  departamento = EXCLUDED.departamento, latitud = EXCLUDED.latitud,
  longitud = EXCLUDED.longitud, alias = EXCLUDED.alias;
