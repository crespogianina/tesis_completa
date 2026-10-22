-- Límite de envíos al webhook público de ingesta (WF-1), por origen y por ventana de tiempo.
-- Cada fila cuenta los pedidos de un origen (IP o 'sin-origen') dentro de una ventana; WF-1 la incrementa
-- con un UPSERT y rechaza con HTTP 429 cuando la cuenta supera el máximo (Cap. 4, sección 4.7).
-- Las ventanas de más de un día se borran en el mismo UPSERT, así la tabla no crece.
CREATE TABLE IF NOT EXISTS ingesta_limites (
  clave    TEXT        NOT NULL,
  ventana  TIMESTAMPTZ NOT NULL,
  cuenta   INT         NOT NULL DEFAULT 0,
  PRIMARY KEY (clave, ventana)
);
