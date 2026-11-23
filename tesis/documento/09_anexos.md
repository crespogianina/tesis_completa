# Anexos

## Anexo A. Definición de los pesos del modelo de scoring

**A.1 Objetivo.** Este anexo documenta cómo se definieron los pesos del modelo de scoring (0,40 para la intención, 0,30 para la urgencia y 0,30 para la completitud) y los umbrales de prioridad. Como el sistema es un Producto Mínimo Viable sin datos históricos de conversión, el objetivo fue contar con un modelo inicial funcional e interpretable, no con un modelo calibrado.

**A.2 Procedimiento.** El equipo definió los pesos en tres pasos:

1. Selección de las variables. A partir de la bibliografía sobre gestión de leads (Chaffey y Ellis-Chadwick, 2019) y de la tipología de modelos de scoring (Wu et al., 2024), el equipo eligió tres variables que pueden obtenerse de una consulta inicial sin información adicional: la intención comercial expresada, la urgencia de la operación y la completitud de los datos de contacto e interés.
2. Consulta auxiliar a un modelo de lenguaje. El equipo consultó a un modelo de lenguaje de la familia Gemini, en español, sobre criterios habituales de priorización de consultas en ventas inmobiliarias. Las respuestas se usaron solo como orientación para ordenar las variables por importancia y no como fuente de evidencia.
3. Asignación de los pesos. El equipo asignó el mayor peso a la intención, con el criterio de que una consulta con interés explícito justifica una atención inmediata aun cuando falten datos, y pesos iguales a la urgencia y a la completitud, que refinan la prioridad sin determinarla por sí solas. Los umbrales (0,70 y 0,40) se fijaron para que la prioridad alta exija combinar una intención explícita con datos suficientes para el seguimiento.

> PENDIENTE (equipo): completar en el paso 2 la herramienta (API o aplicación de chat), la versión del modelo y la fecha real de la consulta. La versión anterior decía «Gemini 1.5 Pro, enero de 2026», pero ese modelo fue retirado en 2025 (observación de la auditoría). Si no hay registro, dejar el paso 2 como está y no agregar datos que no se puedan sostener.

**A.3 Alcance y limitaciones.** Los pesos y los umbrales son parámetros de inicialización definidos por criterio del equipo. No provienen de un consenso de la literatura ni de una validación con agentes comerciales, y la consulta al modelo de lenguaje no es reproducible: el mismo pedido puede producir respuestas distintas en sesiones diferentes. Además, un modelo de la misma familia asigna en el sistema la urgencia y la intención que esos pesos ponderan; por eso los resultados de clasificación del Capítulo 5 no se interpretan como una validación de los pesos (Capítulo 3, sección 3.5). La calibración de los pesos y de los umbrales con datos de conversión reales se propone como trabajo futuro (Capítulo 7).

## Anexo B. Rúbrica de anotación

Esta rúbrica define cómo se determinan los valores de referencia (ground truth) de cada caso del corpus. La aplican el equipo al construir el ground truth, el evaluador del Escenario A y el anotador externo (Capítulo 3, secciones 3.4, 3.5 y 3.8). La versión final se cerró el 21 de octubre de 2026, antes de la ejecución del experimento.

**Tabla B1**

_Reglas para los campos de texto_

| Campo | Qué se registra | Si no está en el mensaje |
|---|---|---|
| Nombre | El del formulario; si no hay, el que la persona da en el mensaje | Vacío |
| Zona | El departamento o barrio de interés; si nombra dos zonas, vale cualquiera de las dos | Vacío |
| Tipo de operación | Compra, alquiler o venta (la persona quiere vender), cuando el mensaje la expresa o la implica sin ambigüedad. Si duda entre dos, no se registra. En una consulta combinada, lo que pide resolver primero | Vacío (consulta general) |
| Presupuesto | Monto y moneda. Un rango se registra por su tope. En alquiler, un monto sin moneda es en pesos. «Lucas» equivale a miles de pesos y «verdes», a dólares | Vacío |

**Urgencia.** Se usan los cuatro niveles de la guía de las instrucciones del sistema (Anexo C), con el agregado de la expresión «para este mes» en el nivel máximo. Solo cuentan las expresiones que coinciden con la guía de forma literal; una paráfrasis como «el año que viene» no fija un nivel. Si el mensaje contiene expresiones de más de un nivel, se aplica la de mayor nivel.

**Tabla B2**

_Niveles de urgencia_

| Nivel | Expresiones |
|---|---|
| 1,0 | «urgente», «para esta semana», «ya», «lo antes posible», «para este mes» |
| 0,7 | «en los próximos meses», «estoy buscando activamente» |
| 0,4 | «estoy viendo opciones», «consultando precios» |
| 0,1 | «solo por curiosidad», «solo quería saber», o ninguna referencia temporal |

**Intención.** Se aplica la primera condición que se cumple, en el orden de la Tabla B3.

**Tabla B3**

_Niveles de intención_

| Nivel | Condición |
|---|---|
| 1,0 | Menciona un presupuesto, pregunta el precio de una propiedad o pide visitarla |
| 0,7 | Indica el tipo de propiedad y la zona |
| 0,4 | Indica al menos uno de estos datos: tipo de propiedad, zona u operación |
| 0,1 | Ninguno de los anteriores |

Preguntar el precio de una propiedad incluye pedir la tasación de la propia, pero no preguntar la comisión. «Consultando precios» es una expresión de urgencia (nivel 0,4) y no cuenta como pregunta de precio: una misma frase no suma en la urgencia y en la intención.

**Completitud, score y prioridad.** La completitud es la proporción de seis campos presentes —nombre, teléfono, email, zona, tipo de operación (salvo consulta general) y presupuesto—, considerando tanto los datos del formulario como los del mensaje. El score es 0,40 × intención + 0,30 × urgencia + 0,30 × completitud, redondeado a dos decimales. La prioridad es alta si el score es mayor o igual a 0,70, media si se ubica entre 0,40 y 0,69, y baja si es menor a 0,40.

**Duplicados.** Un caso es duplicado cuando el mismo contacto reenvía la misma consulta, aunque cambie el formato del teléfono, agregue un email, use otro canal o reformule el texto. La etiqueta proviene de la construcción del corpus y no del mecanismo evaluado (Capítulo 3, sección 3.3.1).

## Anexo C. Material para la reproducción del estudio

**C.1 Repositorio.** El código fuente completo del sistema y del experimento se organiza en un repositorio con la siguiente estructura:

- `tesis/n8n/workflows/`: definición de los diez workflows en el formato de exportación de n8n.
- `tesis/db/`: esquema de la base de datos y migraciones.
- `tesis/scripts/`: arranque del entorno (`levantar.ps1`), generación del corpus (`generar_corpus.py`), envío de los casos del Escenario B (`run_experiment.py` y su versión en PowerShell, `escenario_b.ps1`, que fue la utilizada en las corridas; sección 5.1, desvío 5), consolidación de los resultados (`consolidar_planilla.py`), análisis estadístico (`analisis_estadistico.py`) y cálculo del tamaño muestral (`tamano_muestral.py`).
- `tesis/corpus/`: corpus, ground truth, planilla del evaluador y submuestra del anotador externo, con el resumen SHA-256 de cada archivo.
- `tesis/tests/`: pruebas automatizadas de la lógica de los workflows (sección 4.9).
- `lead-flow-pro/` y `marketflow-admin-hub/`: formulario web y panel de administración.

> PENDIENTE (decisión del equipo): el repositorio es privado. Para que el estudio sea reproducible por un tercero hay dos opciones: hacerlo público y citar su dirección aquí, o entregar una copia como material digital junto con la tesis. En cualquiera de los dos casos, citar la versión exacta (commit) usada en el experimento.

**C.2 Instrucciones del modelo de lenguaje.** WF-2 envía a Gemini el mensaje del cliente junto con las siguientes instrucciones, que se reproducen sin cambios. En la segunda llamada (sección 4.4), el último bloque de reglas se reemplaza por esta línea: `IMPORTANT: Previous attempt failed validation. Ensure urgencia and intencion are exactly one of 0.1, 0.4, 0.7 or 1.0, tipo_operacion is one of: compra|alquiler|venta|consulta_general.`

```
You are a data extraction assistant for a real estate CRM in Argentina.

Your ONLY task is to extract structured information from the user message.

Rules:
- Respond ONLY with a valid JSON object. No markdown, no backticks, no explanation.
- All field values must be in Spanish.
- If a field cannot be inferred, use null — never invent data.
- urgencia and intencion must be exactly one of these four values: 0.1, 0.4, 0.7 or 1.0 (pick the closest level of the classification guide; never use any other number).

Required JSON schema:
{
  "nombre":          "string or null — full name if mentioned",
  "telefono":        "string or null — phone number if mentioned",
  "email":           "string or null — email if mentioned",
  "zona_interes":    "string or null — city or neighborhood",
  "tipo_operacion":  "compra | alquiler | venta | consulta_general",
  "tipo_propiedad":  "departamento | casa | local | terreno | cochera | otro",
  "presupuesto":     "string or null — amount with currency if mentioned",
  "urgencia":        0.1 | 0.4 | 0.7 | 1.0 — see the classification guide,
  "intencion":       0.1 | 0.4 | 0.7 | 1.0 — see the classification guide,
  "resumen":         "string — one sentence summary of the inquiry in Spanish"
}

Field rules (the same rubric used to build the reference values):
- nombre: the name the person gives in the message, if any.
- zona_interes: the department or neighborhood of interest; if two zones are named, either one.
- tipo_operacion: compra, alquiler or venta (venta = the person wants to sell their own property), only when the message states or implies it unambiguously. If it could be either of two operations, use consulta_general. In a combined inquiry, use what the person wants to solve first.
- presupuesto: amount and currency. For a range, use the upper limit. In alquiler, an amount without currency is in pesos (ARS). 'lucas' means thousands of pesos and 'verdes' means US dollars.

Classification guide for urgencia. Only expressions that literally match the list count; a paraphrase such as 'el año que viene' does not set a level. If the message contains expressions of more than one level, use the highest:
  1.0 → 'urgente', 'para esta semana', 'ya', 'lo antes posible', 'para este mes'
  0.7 → 'en los próximos meses', 'estoy buscando activamente'
  0.4 → 'estoy viendo opciones', 'consultando precios'
  0.1 → 'solo por curiosidad', 'solo quería saber', or no time reference at all

Classification guide for intencion. Apply the FIRST condition that holds, in this order:
  1.0 → mentions a budget, asks the price of a property (asking for an appraisal of their own property counts; asking about the commission does not) or asks to visit it
  0.7 → states both the property type and the zone
  0.4 → states at least one of: property type, zone or operation
  0.1 → none of the above
'consultando precios' is an urgency expression (0.4), not a price question: the same phrase does not count for both urgencia and intencion.


Your ONLY task is to extract structured information from the user message.
Rules:
- Respond ONLY with a valid JSON object. No markdown, no backticks, no explanation.
- Do NOT wrap the JSON in any key like "output", "result", or "data".
- The response must start with { and end with }. Nothing before, nothing after.
- All field values must be in Spanish.
- If a field cannot be inferred, use null — never invent data.
- urgencia and intencion must be exactly one of these four values: 0.1, 0.4, 0.7 or 1.0 (pick the closest level of the classification guide; never use any other number).
```

**C.3 Entorno de ejecución.** Las tres corridas del Escenario B se ejecutaron el 11 de noviembre de 2026 con n8n 2.12.2 y PostgreSQL 15.17, en contenedores Docker. En WF-2, el script de arranque reemplazó los dos nodos de Gemini (`gemini-3.5-flash`, la configuración prevista) por el modelo local `qwen2.5:7b`, servido por Ollama en la misma computadora, con temperatura 0,1, salida restringida a JSON, ventana de contexto de 8192 tokens y un límite de 1024 tokens de salida; el prompt, la validación, el reintento y la derivación a revisión manual no cambiaron (sección 5.1, desvío 1). El script de arranque registra estos datos y un resumen SHA-256 de los workflows y de la base en el archivo `experimento/entorno.txt` antes de cada corrida. La copia del sistema usada no estaba bajo control de versiones, por lo que la versión se identifica por su huella SHA-256: `d98b820a42f66c3f1287a4815fbfbcacd192ff3ba9cf6f5f62fd1f86dbffd24d`. Horarios de las corridas válidas (UTC−3): corrida 1 de 22:14 a 22:26, corrida 2 de 22:27 a 22:38 y corrida 3 de 22:39 a 22:51. Una ejecución anterior del mismo día se descartó por la credencial de Gmail vencida (sección 5.1, desvío 4); sus archivos se conservan en `experimento/descartadas_gmail_vencido`.

**C.4 Cálculo del tamaño muestral.** La Tabla 4 del Capítulo 3 se calculó con el script `tamano_muestral.py`, que aplica la fórmula de Connor (1987) para la prueba de McNemar con α = 0,05 bilateral y potencia 0,80, y obtiene la diferencia mínima detectable con 90 casos resolviendo la misma fórmula para δ. Para los escenarios con errores independientes entre A y B, la proporción de pares discordantes se calcula como ψ = p_A (1 − p_B) + p_B (1 − p_A).

**Tabla C1**

_Salida del cálculo del tamaño muestral_

| ψ | n (δ = 10 pp) | n (δ = 15 pp) | n (δ = 20 pp) | Diferencia mínima detectable con n = 90 |
|---|---|---|---|---|
| 0,20 | 155 | 68 | 37 | 13,0 pp |
| 0,30 | 234 | 103 | 57 | 16,0 pp |
| 0,40 | 312 | 138 | 77 | 18,4 pp |

**Tabla C2**

_Casos necesarios con errores independientes entre escenarios_

| p_A | p_B | ψ | n |
|---|---|---|---|
| 0,65 | 0,85 | 0,395 | 76 |
| 0,70 | 0,85 | 0,360 | 124 |
| 0,70 | 0,90 | 0,340 | 65 |

_Nota._ δ = p_B − p_A. Elaboración propia con `tamano_muestral.py`.

**C.5 Consulta de los resultados del Escenario B.** Después de cada corrida, la siguiente consulta extrae de la base de datos los valores que alimentan el análisis.

```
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
```
