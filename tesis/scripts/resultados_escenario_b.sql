-- Resultados del Escenario B (automatizado) listos para la planilla compartida.
-- Uso: docker exec -i tesis_postgres psql -U $POSTGRES_USER -d $POSTGRES_DB -A -F',' --csv \
--        -f - < scripts/resultados_escenario_b.sql > resultados_db_B.csv
-- Se une con resultados_B.csv (run_experiment.py) por lead_id en scripts/consolidar_planilla.py.
--
-- Atribución de errores (H4): workflow_errors no siempre sabe a qué lead corresponde un error
-- (el Error Trigger de n8n no lo trae). Como los casos se envían de a uno (Cap. 3, 3.7), un error sin
-- lead_id se asigna al caso cuya ventana lo contiene: desde su recepción hasta la recepción del caso
-- siguiente (el último caso, hasta 10 minutos después). Errores de clasificación = WF-1, WF-2, WF-3;
-- de notificación = WF-4, WF-5 (ocurren después de que la prioridad quedó guardada).
WITH ventanas AS (
  SELECT id, fecha_creacion AS desde,
         COALESCE(LEAD(fecha_creacion) OVER (ORDER BY fecha_creacion, id),
                  fecha_creacion + INTERVAL '10 minutes') AS hasta
  FROM leads
),
errores AS (
  SELECT v.id AS lead_id,
         COUNT(*) FILTER (WHERE e.workflow_name ~ '^WF-[123] ')  AS errores_clasificacion,
         COUNT(*) FILTER (WHERE e.workflow_name ~ '^WF-[45] ')   AS errores_notificacion
  FROM ventanas v
  JOIN workflow_errors e
    ON e.lead_id = v.id
    OR (e.lead_id IS NULL AND e.created_at >= v.desde AND e.created_at < v.hasta)
  GROUP BY v.id
)
SELECT l.id AS lead_id,
       l.fecha_creacion,
       l.telefono_cliente, l.email_cliente, l.nombre_cliente,
       l.canal, l.estado, l.intencion, l.urgencia, l.completitud, l.score, l.prioridad,
       l.zona_interes, l.tipo_operacion, l.tipo_propiedad, l.presupuesto,
       -- Monto y moneda por separado: el presupuesto es correcto si coinciden los dos (Cap. 3, 3.4)
       l.presupuesto_monto, l.presupuesto_moneda,
       l.resumen_ia,
       -- t1 = evento 'ia_procesado' de WF-2 (prioridad persistida). No se usa fecha_actualizacion:
       -- WF-3, WF-4 y WF-8 la vuelven a modificar después de clasificar.
       EXTRACT(EPOCH FROM ((SELECT MIN(e.created_at) FROM lead_events e
                            WHERE e.lead_id = l.id AND e.tipo_evento = 'ia_procesado')
                           - l.fecha_creacion)) AS seg_hasta_clasificar,
       (SELECT COUNT(*) FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'duplicado_detectado') AS n_duplicados_detectados,
       -- Intento de WF-2 que clasificó el caso: 1 = primer modelo, 2 = reintento con el modelo de respaldo
       -- (los modelos de cada intento quedan en experimento/entorno.txt). Vacío si no llegó a clasificarse.
       (SELECT substring(e.descripcion FROM 'Intento: (\d)')::int FROM lead_events e
         WHERE e.lead_id = l.id AND e.tipo_evento = 'ia_procesado' ORDER BY e.created_at LIMIT 1) AS intento_ia,
       -- Componentes de H4 (Cap. 3, 3.4)
       EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'seguimiento_programado') AS seguimiento_programado,
       EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'revision_manual_requerida') AS revision_manual,
       COALESCE(er.errores_clasificacion, 0) AS errores_clasificacion,
       COALESCE(er.errores_notificacion, 0)  AS errores_notificacion,
       -- flujo_completo_B: clasificado, con seguimiento programado, sin revisión manual y sin errores de
       -- clasificación. La variante _estricto también exige cero errores de notificación.
       -- Usar la que el equipo fijó en 3.4 antes de la corrida.
       (l.prioridad IS NOT NULL
        AND EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'seguimiento_programado')
        AND NOT EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'revision_manual_requerida')
        AND COALESCE(er.errores_clasificacion, 0) = 0)::int AS flujo_completo_B,
       (l.prioridad IS NOT NULL
        AND EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'seguimiento_programado')
        AND NOT EXISTS (SELECT 1 FROM lead_events e WHERE e.lead_id = l.id AND e.tipo_evento = 'revision_manual_requerida')
        AND COALESCE(er.errores_clasificacion, 0) = 0
        AND COALESCE(er.errores_notificacion, 0) = 0)::int AS flujo_completo_B_estricto
FROM leads l
LEFT JOIN errores er ON er.lead_id = l.id
ORDER BY l.fecha_creacion;
-- Duplicados: no crean fila en leads. Cada duplicado detectado suma 1 en n_duplicados_detectados del
-- caso original; para H4 un duplicado detectado cuenta como completado (estado final esperado).
