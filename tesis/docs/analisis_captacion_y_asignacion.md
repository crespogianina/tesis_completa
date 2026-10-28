# Captación y asignación de leads inmobiliarios: diagnóstico y propuesta

Fecha de consulta: 22 de octubre de 2026.

Este informe es un relevamiento documental exploratorio de funcionalidades comerciales y una auditoría del repositorio. No es una encuesta representativa de inmobiliarias argentinas, no mide participación de mercado y no acredita mejoras comerciales. La propuesta no está implementada ni evaluada; no modifica las hipótesis ni los resultados actuales de la tesis. La auditoría se refiere a archivos locales exportados de n8n, no a una verificación de la instancia desplegada.

## 1. Respuesta al problema

Actualmente MarketFlow automatiza la recepción, normalización, extracción, priorización y seguimiento inicial de consultas; la responsabilidad comercial se define mediante asignación manual o toma voluntaria de un lead libre. No existe cobertura territorial de agentes ni recomendación automática de responsable.

Conviene distinguir tres decisiones independientes:

- Prioridad del lead: qué consulta atender antes.
- Compatibilidad con propiedades: qué inmuebles pueden responder a la necesidad.
- Derivación comercial: qué agente debe hacerse responsable.

Un lead de prioridad alta no identifica por sí mismo al agente adecuado. Una propiedad sugerida tampoco transfiere la responsabilidad del cliente al agente del inmueble.

## 2. Qué tenemos hoy y dónde se comprueba

| Aspecto | Implementación observada | Evidencia local |
|---|---|---|
| Entrada web | Formulario que envía una consulta a WF-1 | `lead-flow-pro/src/routes/index.tsx` |
| Entrada WhatsApp | Conversación previa con recopilación de datos y posterior ingesta | WF-WA y capítulo 4 |
| Identidad | Customers y leads separados; normalización y detección de duplicados | WF-1 y esquema de PostgreSQL |
| Clasificación | Extracción de zona, operación, tipo, presupuesto, urgencia e intención; score por reglas | WF-2 / WF-3 |
| Propiedades sugeridas | Ranking por coincidencia de zona, tipo, cercanía de presupuesto y destacada; disponibles de la operación compatible | WF-9, nodo Buscar sugeridas |
| Asignación | Administrador asigna/reasigna; agente toma para sí un lead libre o ya propio | WF-8, validación y UPDATE condicional |
| Ayuda al administrador | Agentes activos ordenados por cantidad de leads abiertos y luego nombre | `AgentPickerDialog.tsx`; WF-7 Listar agentes |
| Trazabilidad | Evento `agente_asignado`, nombre del responsable y quién asignó | WF-8 Registrar evento |
| Notificación | Avisos del seguimiento al correo configurado del equipo y resumen diario | WF-5, `EMAIL_EQUIPO_COMERCIAL` |
| Perfil territorial | No hay tablas de zonas cubiertas ni disponibilidad o cupos por agente | Tabla agentes y migraciones revisadas |
| Continuidad del cliente | Identidad compartida disponible, pero la asignación se guarda por lead; no se observó una regla de herencia al crear otra consulta | WF-1 Insertar lead nuevo; customers/leads |
| Fuente detallada | Se conserva canal; el contrato de ingesta revisado no conserva referencia estructurada a anuncio/propiedad, portal o campaña | WF-1 Validar payload, Normalizar datos, Insertar lead nuevo |

La carga actual es un conteo de leads no cerrados/perdidos. No considera dificultad, tiempo de dedicación, jornada ni cupo. Ordenar por ese conteo es una ayuda manual, no un motor de recomendación.

La zona del lead y la zona de la propiedad sí se consideran para sugerir inmuebles. La zona atendida por cada agente no está modelada. Las coordenadas de una propiedad no permiten deducir qué territorios cubre un agente.

Captar demanda y procesarla tampoco son equivalentes: el prototipo recibe consultas del formulario y WhatsApp, pero no ejecuta adquisición publicitaria ni integra actualmente los principales portales. Esta limitación está declarada en los capítulos 1 y 7.

## 3. Patrones documentados en productos del mercado

| Fuente primaria | Funcionalidad documentada | Lectura para MarketFlow |
|---|---|---|
| EasyBroker [S1] | Reparto manual, responsable del anuncio y rotación entre asesores; contempla sucursal | El modo de reparto debe responder a la organización comercial |
| Tokko Broker [S2] | Reglas por propiedad/consulta, ubicación, operación y origen; continuidad con agente existente; reparto por grupos y registro de la regla | Es viable combinar criterios con precedencia y explicar la decisión |
| Follow Up Boss [S3] | Grupos con rotación o toma por el primero disponible | La toma voluntaria es una modalidad comercial reconocida |
| Follow Up Boss [S4] | Toma voluntaria con plazo y responsable/grupo de respaldo | Avisar a todos sin controlar quién toma el caso deja un riesgo de falta de atención |
| Zillow [S5] | Reglas por ubicación, tipo y precio; pausa temporal de agentes | Actividad de cuenta y disponibilidad operativa son conceptos distintos |

Estos documentos acreditan funcionalidades de productos, no su frecuencia de adopción en Argentina ni cuál modalidad convierte mejor. Las afirmaciones de eficacia del proveedor no se toman como resultados experimentales.

Como segmentación de diseño a validar mediante entrevistas: un equipo pequeño puede preferir reparto manual; una inmobiliaria con cartera propia puede priorizar al responsable del inmueble; una organización con sucursales puede filtrar por territorio y guardias. No se afirma que todas las inmobiliarias de un tamaño operen de la misma manera.

## 4. Propuesta: derivación explicable y supervisada

Primera versión recomendada: sugerir responsables y permitir que el administrador confirme. Automatizar después solamente reglas validadas. El modo puede configurarse como manual, asistido o automático; debe haber un solo responsable efectivo por consulta.

### 4.1 Orden de decisión propuesto

1. No sobrescribir una asignación vigente de esa consulta al reprocesarla.
2. Si el cliente tiene una relación comercial vigente, proponer continuar con ese agente, siempre que esté habilitado y disponible. Si consulta un inmueble de otro agente, mantener al responsable del cliente y habilitar colaboración; los conflictos se derivan al administrador.
3. Para una consulta nueva sobre un inmueble identificado, considerar su agente responsable. Requiere incorporar `propiedad_consultada_id` a la entrada. Nunca deducir la propiedad original a partir del primer resultado del ranking.
4. Para consultas generales, filtrar agentes activos, disponibles, con operación/especialidad compatible, cobertura y cupo. La prioridad ordena la cola; no cambia por sí sola la afinidad territorial.
5. Dentro del conjunto compatible, recomendar primero menor proporción de carga/capacidad. Empates: mayor tiempo desde la última asignación; cierre determinista por ID. Los cupos y pesos deben ser configurables y validados, no supuestos científicos.
6. Si faltan datos, hay zona ambigua o no existen candidatos, derivar a revisión con un motivo visible. No inventar zonas ni asignar arbitrariamente para eliminar pendientes.

En modo asistido, mostrar por ejemplo: «Ana: atiende Godoy Cruz y alquileres; 4 de 12 casos abiertos; disponible». Es una explicación de criterios conocidos, no una probabilidad de venta.

Evitar inicialmente ranking de agentes por tasa histórica de cierre: equipos con pocas observaciones o reparto desigual producen indicadores poco comparables y pueden concentrar oportunidades sin evidencia suficiente.

### 4.2 Estados independientes

Mantener separados:

- Derivación: pendiente, sugerida, ofrecida, aceptada, rechazada, vencida, asignada.
- Etapa comercial: sin contactar, contactado, negociación, cerrado, perdido.
- Evidencia de contacto: apertura de canal, confirmación declarada de envío, respuesta del cliente, comprobante técnico cuando exista integración.

Aceptar una asignación no significa haber contactado al cliente. Confirmar un mensaje enviado no significa que el cliente lo haya leído o respondido. El clic en WhatsApp no es evidencia de envío.

Si se incorpora aceptación, una oferta reserva temporalmente la consulta para evitar ofertas simultáneas incompatibles. Registrar vencimiento, rechazo y responsable de respaldo. Un primer MVP puede prescindir de ofertas y usar confirmación directa del administrador.

Los plazos de aceptación y primer contacto son políticas locales a validar: deben considerar horario comercial, guardias y prioridad. No se presentan como estándares universales. Ante vencimiento, alertar; no reasignar conversaciones activas ciegamente.

### 4.3 Datos y consistencia necesarios

- Catálogo jerárquico de zonas (provincia, localidad, barrio), alias y cobertura agente-zona muchos a muchos. «Centro» sin localidad no es una identificación geográfica suficiente.
- Operaciones y especialidades del agente, capacidad máxima, estado de disponibilidad, horario y sucursal cuando aplique.
- Origen, identificador externo, anuncio/propiedad consultada y campaña opcional; conservar el texto original.
- Historial de derivación con candidatos, criterios, regla/versionado, decisión humana y motivos de excepciones. Separar responsable del cliente, responsable del lead y responsable del inmueble.
- Aceptación/rechazo y tiempos de asignación, primer contacto confirmado y primera respuesta del cliente.
- Asignación transaccional: bloquear/verificar el lead y reservar capacidad de forma atómica. La elegibilidad calculada antes del UPDATE debe comprobarse de nuevo al confirmar. Incorporar idempotencia para reintentos y entregas duplicadas.
- Aviso dirigido al responsable después de confirmar la transacción, con reintentos y registro del resultado. No confundir fallo de notificación con inexistencia de asignación.

## 5. Cómo convertirlo en un aporte defendible de tesis

El diferencial propuesto es integrar texto libre, prioridad, derivación explicada, supervisión y trazabilidad en un prototipo evaluable. No afirmar que repartir por zona o usar rotación sea una invención: los productos relevados ya lo ofrecen.

La tesis actual evalúa procesamiento y clasificación sobre casos controlados, no la calidad de la asignación. Por lo tanto:

1. Si se mantiene el alcance, incluir este informe como análisis de brecha y propuesta de trabajo futuro; no alterar conclusiones ni resultados.
2. Si se amplía el alcance, definir una evaluación adicional antes de ejecutarla: distribución manual, rotación entre agentes elegibles y recomendación por compatibilidad/capacidad. Usar las mismas restricciones en las comparaciones para evitar ventajas por construcción.
3. Preparar escenarios con respuestas de referencia revisadas por operadores externos, incluyendo varios responsables aceptables cuando corresponda: cliente existente, consulta específica, varias zonas, dato ausente, agente pausado, cupo completo, ausencia de cobertura y dos tomas concurrentes.
4. Medir compatibilidad territorial/operativa, asignaciones inválidas, tiempo de decisión, respeto de capacidad, concentración del reparto dentro de grupos comparables, porcentaje pendiente por causas y acuerdo/correcciones humanas.
5. Medir tiempos humanos de aceptación y contacto en un piloto; un flujo simulado no demuestra reducción del tiempo real de respuesta. Conversión comercial requiere seguimiento de casos reales y no puede inferirse de un corpus sintético.

Validación exploratoria sugerida: entrevistas semiestructuradas a 5-8 inmobiliarias/operadores del mercado objetivo, seleccionados por diversidad de tamaño y modalidad. Es una muestra cualitativa de conveniencia, no una estimación estadística del sector. Preguntar: fuentes de consulta; quién recibe y reparte; propiedad versus cliente; territorios; guardias; cupos; continuidad; rechazos; reglas ante demoras; registros y conflictos. Documentar consentimiento y anonimizar testimonios en el informe académico.

## 6. Traducción a la interfaz

- Mi bandeja: mis pendientes, mis conversaciones y disponibles; para el administrador, pendientes de asignación y demoras del equipo. No denominar «recomendado para vos» a un lead mientras no exista ese motor.
- Leads: registro general con filtros y responsable actual. Separar ingreso, asignación y contacto en etiquetas y tiempos.
- Asignar: primero mostrar compatibilidad y motivos; luego carga/capacidad y excepciones. Hasta implementar estos datos, presentar solo el conteo actual de abiertos.
- Agentes: incorporar cobertura y disponibilidad cuando estén respaldadas por el modelo de datos.

## 7. Fuentes consultadas

- [S1] EasyBroker. Asigna tus clientes potenciales automáticamente. https://ayuda.easybroker.com/article/603-asigna-tus-clientes-potenciales-automaticamente
- [S2] Tokko Broker. Cómo configurar reglas de asignación personalizadas. https://dudas.tokkobroker.com/es/articles/13169065-como-configurar-reglas-de-asignacion-personalizadas
- [S3] Follow Up Boss. Lead Flow Groups. https://help.followupboss.com/hc/en-us/articles/34961280240919-Lead-Flow-Groups
- [S4] Follow Up Boss. First to Claim. https://help.followupboss.com/hc/en-us/articles/360014656193-First-to-Claim
- [S5] Zillow. Navigating the Zillow Premier Agent App and Your Leads. https://www.zillow.com/pro/app-overview/

Las fuentes comerciales describen sus propios productos; no sustituyen entrevistas ni evidencia independiente de resultados. Las políticas, campos y evaluaciones de las secciones 4-6 son propuestas propias.
