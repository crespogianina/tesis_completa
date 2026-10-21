-- ============================================================
--  MARKETFLOW — Schema de base de datos PostgreSQL
--  Tablas base del sistema. Los cambios posteriores están en db/migrations
--  (se aplican en orden en cada arranque, ver scripts/levantar.ps1).
-- ============================================================

-- ============================================================
-- 1. CUSTOMERS
--    Registra personas de contacto, desduplicadas por teléfono.
--    Un customer puede tener múltiples leads.
-- ============================================================
CREATE TABLE customers (
  id          BIGSERIAL PRIMARY KEY,
  telefono    TEXT UNIQUE,                  -- clave de dedup (puede ser NULL)
  email       TEXT,
  nombre      TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================
-- 2. LEADS
--    Consulta entrante de un potencial cliente.
--    Enriquecida por IA en WF-2 (scoring, entidades, resumen).
-- ============================================================
CREATE TABLE leads (
  id                  BIGSERIAL PRIMARY KEY,
  customer_id         BIGINT REFERENCES customers(id),

  -- Datos de contacto (desnormalizados para acceso rápido)
  nombre_cliente      TEXT,
  telefono_cliente    TEXT,
  email_cliente       TEXT,

  -- Datos de ingesta (WF-1)
  canal               TEXT    NOT NULL,     -- ej: 'web', 'whatsapp', 'instagram'
  mensaje             TEXT,                 -- mensaje original del lead
  lead_hash           TEXT    NOT NULL,     -- SHA-256 para deduplicación
  estado              TEXT    NOT NULL DEFAULT 'nuevo',
    -- estados: nuevo | en_seguimiento | revision_manual (automáticos)
    --          contactado | en_negociacion | cerrado | perdido (panel)
    -- el CHECK lo agrega db/migrations/2026-10-21_estados_y_reintentos.sql

  -- Campos enriquecidos por IA (WF-2)
  zona_interes        TEXT,
  tipo_operacion      TEXT,                 -- ej: 'compra', 'alquiler'
  tipo_propiedad      TEXT,                 -- ej: 'departamento', 'casa'
  presupuesto         TEXT,
  urgencia            TEXT,                 -- 0.0 a 1.0 (valor devuelto por Gemini)
  intencion           TEXT,                 -- 0.0 a 1.0 (valor devuelto por Gemini)
  score               NUMERIC(5,2),         -- 0.00 a 1.00 (0,40·intención + 0,30·urgencia + 0,30·completitud)
  prioridad           TEXT,                 -- 'alta' | 'media' | 'baja'
  resumen_ia          TEXT,                 -- resumen generado por Gemini

  -- Asignación a agente comercial (WF-8, desde el panel de administración)
  agente_id           BIGINT,
  agente_nombre       TEXT,
  fecha_asignacion    TIMESTAMPTZ,

  -- Timestamps
  fecha_creacion      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_actualizacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_leads_hash       ON leads(lead_hash);
CREATE INDEX idx_leads_estado     ON leads(estado);
CREATE INDEX idx_leads_agente     ON leads(agente_id);
CREATE INDEX idx_leads_prioridad  ON leads(prioridad);
CREATE INDEX idx_leads_customer   ON leads(customer_id);
CREATE INDEX idx_leads_fecha      ON leads(fecha_creacion DESC);

-- ============================================================
-- 3. LEAD_INTERACTIONS
--    Guarda el mensaje raw original de cada lead.
--    Permite auditoría del texto sin transformar.
-- ============================================================
CREATE TABLE lead_interactions (
  id          BIGSERIAL PRIMARY KEY,
  lead_id     BIGINT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  mensaje_raw TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_interactions_lead ON lead_interactions(lead_id);

-- ============================================================
-- 4. LEAD_EVENTS
--    Log de eventos del ciclo de vida de cada lead.
--    Todos los workflows escriben aquí (append-only).
-- ============================================================
CREATE TABLE lead_events (
  id          BIGSERIAL PRIMARY KEY,
  lead_id     BIGINT NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  tipo_evento TEXT    NOT NULL,
    -- valores usados:
    --   lead_recibido | duplicado_detectado | ia_procesado
    --   wf2_rechazado | revision_manual_requerida | score_discrepancia
    --   seguimiento_omitido | seguimiento_programado | seguimiento_enviado
    --   seguimiento_cancelado | reintento_programado | ciclo_seguimiento_cerrado
    --   notificacion_agente | notificacion_resumen
  descripcion TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_events_lead      ON lead_events(lead_id);
CREATE INDEX idx_events_tipo      ON lead_events(tipo_evento);
CREATE INDEX idx_events_created   ON lead_events(created_at DESC);

-- ============================================================
-- 5. SEGUIMIENTOS
--    Programa y rastrea cada intento de contacto al cliente.
--    WF-3 inserta; WF-4 lee y actualiza.
-- ============================================================
CREATE TABLE seguimientos (
  id              BIGSERIAL PRIMARY KEY,
  lead_id         BIGINT  NOT NULL REFERENCES leads(id) ON DELETE CASCADE,

  -- Configuración del seguimiento
  prioridad       TEXT    NOT NULL,         -- 'alta' | 'media' | 'baja'
  delay_horas     NUMERIC NOT NULL,
  accion_agente   TEXT    NOT NULL,         -- ej: 'email_cliente', 'discord_rrhh'
  asunto_email    TEXT,
  cuerpo_email    TEXT,
  intentos_max    INT     NOT NULL DEFAULT 3,
  intento_actual  INT     NOT NULL DEFAULT 1,

  -- Estado y timing
  estado          TEXT    NOT NULL DEFAULT 'pendiente',
    -- pendiente | procesando | enviado | notificado_agente | cancelado | completado
    -- (procesando = reclamado por WF-4 antes de enviar; ver 2026-10-21_modelo_datos.sql)
  programado_para TIMESTAMPTZ NOT NULL,
  enviado_at      TIMESTAMPTZ,

  -- Timestamps
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_seg_estado        ON seguimientos(estado);
CREATE INDEX idx_seg_programado    ON seguimientos(programado_para);
CREATE INDEX idx_seg_lead          ON seguimientos(lead_id);
-- Índice compuesto para la query de WF-4 (sweep de pendientes)
CREATE INDEX idx_seg_sweep ON seguimientos(estado, programado_para)
  WHERE estado = 'pendiente';

-- ============================================================
-- 6. NOTIFICACIONES
--    Registro de cada notificación enviada al agente o equipo.
--    WF-5 inserta (log de Discord + email).
-- ============================================================
CREATE TABLE notificaciones (
  id              BIGSERIAL PRIMARY KEY,
  lead_id         BIGINT REFERENCES leads(id) ON DELETE SET NULL,
  seguimiento_id  BIGINT REFERENCES seguimientos(id) ON DELETE SET NULL,

  tipo            TEXT NOT NULL,            -- 'notificacion_agente' | 'notificacion_resumen'
  canal_notif     TEXT NOT NULL DEFAULT 'discord+email',
  destinatario    TEXT,                     -- email del agente o equipo
  asunto          TEXT,
  estado          TEXT NOT NULL DEFAULT 'enviado',

  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_notif_lead         ON notificaciones(lead_id);
CREATE INDEX idx_notif_seguimiento  ON notificaciones(seguimiento_id);
CREATE INDEX idx_notif_tipo         ON notificaciones(tipo);

-- ============================================================
-- 7. WORKFLOW_ERRORS
--    Centraliza errores de todos los workflows.
--    Cada WF tiene un nodo "Guardar error en DB" que escribe aquí.
-- ============================================================
CREATE TABLE workflow_errors (
  id              BIGSERIAL PRIMARY KEY,
  workflow_name   TEXT NOT NULL,
  node_name       TEXT,
  error_message   TEXT,
  error_stack     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_errors_workflow ON workflow_errors(workflow_name);
CREATE INDEX idx_errors_created  ON workflow_errors(created_at DESC);


-- ============================================================
-- RESUMEN DE TABLAS
-- ============================================================
-- customers          → personas de contacto (dedup por teléfono)
-- leads              → consultas entrantes + enriquecimiento IA
-- lead_interactions  → mensaje raw original
-- lead_events        → log de ciclo de vida (append-only)
-- seguimientos       → tareas de seguimiento programadas
-- notificaciones     → registro de alertas enviadas
-- workflow_errors    → log centralizado de errores n8n

-- ============================================================
-- 8. PROPIEDADES
--    Catálogo de propiedades disponibles para matching con leads.
--    WF-4 la consulta para incluir opciones en el email al cliente.
-- ============================================================
CREATE TABLE propiedades (
  id                BIGSERIAL PRIMARY KEY,

  -- Identificación
  titulo            TEXT    NOT NULL,
  descripcion_corta TEXT,
  descripcion_larga TEXT,

  -- Clasificación (debe coincidir con valores de leads)
  tipo_operacion    TEXT    NOT NULL,  -- 'compra' | 'alquiler' | 'venta'
  tipo_propiedad    TEXT    NOT NULL,  -- 'departamento' | 'casa' | 'local' | 'terreno' | 'cochera'
  estado            TEXT    NOT NULL DEFAULT 'disponible',
    -- disponible | reservada | vendida | alquilada | pausada

  -- Ubicación
  zona              TEXT,             -- ej: 'Palermo', 'Centro', 'Villa Carlos Paz'
  direccion         TEXT,
  ciudad            TEXT,
  provincia         TEXT    DEFAULT 'Mendoza',

  -- Características
  ambientes         INT,
  dormitorios       INT,
  banos             INT,
  superficie_m2     NUMERIC(8,2),
  superficie_total  NUMERIC(8,2),
  piso              INT,
  cochera           BOOLEAN DEFAULT false,
  amenities         TEXT[],           -- ej: ['pileta', 'gimnasio', 'seguridad']

  -- Precio
  precio            NUMERIC(12,2),
  moneda            TEXT    DEFAULT 'ARS',  -- 'ARS' | 'USD'
  expensas          NUMERIC(10,2),

  -- Multimedia y links
  url_ficha         TEXT,             -- link a la ficha completa
  url_fotos         TEXT[],           -- array de URLs de fotos
  foto_principal    TEXT,             -- URL foto destacada para el email

  -- Matching con leads
  destacada         BOOLEAN DEFAULT false,   -- aparece primero en resultados
  tags              TEXT[],           -- ej: ['luminosa', 'reciclada', 'a estrenar']

  -- Agente responsable
  agente_id         BIGINT,
  agente_nombre     TEXT,
  agente_telefono   TEXT,
  agente_email      TEXT,

  -- Timestamps
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Índices para las queries de matching
CREATE INDEX idx_prop_estado        ON propiedades(estado);
CREATE INDEX idx_prop_tipo_op       ON propiedades(tipo_operacion);
CREATE INDEX idx_prop_tipo_prop     ON propiedades(tipo_propiedad);
CREATE INDEX idx_prop_zona          ON propiedades(zona);
CREATE INDEX idx_prop_precio        ON propiedades(precio);
CREATE INDEX idx_prop_destacada     ON propiedades(destacada DESC);

-- Índice compuesto para la query principal de WF-4
CREATE INDEX idx_prop_matching ON propiedades(tipo_operacion, estado, zona);

-- ============================================================
-- 9. WA_SESSIONS
--    Estado de conversaciones activas del chatbot de WhatsApp.
--    WF-WA escribe y lee aquí en cada mensaje entrante.
--    Se elimina el registro cuando la conversación se completa
--    y el lead es enviado al WF-1 Ingesta.
-- ============================================================
CREATE TABLE wa_sessions (
  telefono              TEXT PRIMARY KEY,   -- número sin + (ej: 5492615001234)
  nombre_perfil         TEXT,               -- nombre del perfil de WhatsApp
  nombre                TEXT,               -- nombre que el cliente confirma
  consulta              TEXT,               -- descripción acumulada de lo que busca
  email                 TEXT,               -- email si lo provee
  contacto_confirmado   BOOLEAN NOT NULL DEFAULT false,
    -- true cuando el cliente prefiere ser contactado solo por WhatsApp
  historial             JSONB   NOT NULL DEFAULT '[]'::jsonb,
    -- array de strings ["Cliente: msg", "Bot: msg", ...]
    -- se recorta a los últimos 20 turnos automáticamente
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_wa_sessions_updated ON wa_sessions(updated_at DESC);