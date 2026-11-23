# Capítulo 4. Desarrollo de la propuesta

Este capítulo describe el sistema implementado: su arquitectura, el modelo de datos, los workflows que procesan cada lead, la integración con el modelo de lenguaje, el modelo de scoring, los mecanismos de validación y de detección de duplicados, los aspectos no funcionales y el tratamiento de los datos personales. Todo lo que se describe está implementado y se corresponde con la versión de los workflows y de la base de datos utilizada en el experimento (Capítulo 3, sección 3.6). Cuando una función no está implementada, se lo indica de forma explícita.

## 4.1 Arquitectura del sistema

El sistema, denominado MarketFlow, combina tres componentes propios y cuatro servicios externos. Los componentes propios son el motor de orquestación n8n, que ejecuta los workflows (n8n GmbH, 2025); la base de datos PostgreSQL, que persiste los leads y su historial (PostgreSQL Global Development Group, 2025); y una aplicación web con dos partes: un sitio con el formulario de contacto y un panel de administración para el equipo comercial. Los servicios externos son la API de Google Gemini, que extrae la información de los mensajes (Google, 2025) y puede reemplazarse por un modelo local (sección 4.4); Twilio, que conecta el canal de WhatsApp (Twilio, s.f.); Gmail, que envía los correos de seguimiento; y Discord, que recibe los avisos internos del equipo. La Figura 1 muestra esos componentes y sus conexiones.

**Figura 1**

_Componentes del sistema y servicios externos_

![Componentes del sistema](docs/diagramas/fig_componentes.png)

_Nota._ Elaboración propia a partir de los workflows de n8n y de `docker-compose.yml`.

El sistema no implementa una arquitectura orientada a eventos pura. Cada lead que ingresa dispara un evento —la llamada al webhook de ingesta—, pero el resto del procesamiento lo coordina n8n de forma centralizada: un workflow invoca al siguiente y espera su resultado. Este modelo híbrido se eligió porque facilita la trazabilidad y el control del flujo, y porque puede ejecutarse con dos contenedores en un equipo de recursos limitados. Su costo es la escalabilidad: el sistema no se diseñó para distribuir la carga entre varias instancias, sino para el volumen de una PyME inmobiliaria, del orden de decenas o cientos de consultas diarias (sección 2.8).

Los componentes propios se ejecutan en contenedores Docker. Un script de arranque (`scripts/levantar.ps1`) levanta los contenedores, aplica el esquema y las migraciones de la base, carga las credenciales, importa y publica los workflows y registra la versión del entorno en `experimento/entorno.txt`. De este modo, cualquier persona con Docker puede reconstruir el entorno completo a partir del repositorio del proyecto (Anexo C).

## 4.2 Modelo de datos

El modelo de datos separa cuatro conceptos que en una gestión manual suelen mezclarse: la persona que consulta (`customers`), cada oportunidad comercial (`leads`), el mensaje original tal como llegó (`lead_interactions`) y el historial de lo que le ocurrió al lead (`lead_events`). Separar la identidad de la oportunidad permite que una misma persona tenga varias consultas a lo largo del tiempo; conservar el mensaje original permite comparar en cualquier momento la entrada con lo que extrajo el modelo de lenguaje. La Figura 2 presenta las entidades, sus atributos principales y sus relaciones.

**Figura 2**

_Diagrama entidad-relación del modelo de datos_

![Diagrama entidad-relación](docs/diagramas/fig_er.png)

_Nota._ Se muestran los atributos principales. Se omiten las tablas auxiliares `workflow_errors`, `wa_sessions`, `wa_mensajes` e `ingesta_limites`, que se describen en la Tabla 9. Elaboración propia a partir de `db/init/01_schema.sql` y `db/migrations/`.

La Tabla 9 resume la función de cada tabla y sus relaciones.

**Tabla 9**

_Tablas del modelo de datos_

| Tabla | Qué registra | Clave primaria | Relaciones |
|---|---|---|---|
| customers | Identidad de la persona: teléfono normalizado (único), email y nombre | id | 1 customer → N leads |
| leads | Cada consulta: datos de contacto recibidos, entidades extraídas, completitud, score, prioridad, estado y agente asignado | id | N leads → 1 customer; N leads → 1 agente |
| lead_interactions | Mensaje original sin procesar | id | N → 1 lead |
| lead_events | Historial del lead: recepción, procesamiento por IA, duplicados, seguimientos, cambios de estado | id | N → 1 lead |
| seguimientos | Acciones de seguimiento programadas, con su fecha, estado e intentos fallidos | id | N → 1 lead |
| notificaciones | Avisos enviados al equipo por Discord y correo electrónico | id | N → 0..1 lead |
| workflow_errors | Errores de ejecución de cualquier workflow | id | N → 0..1 lead |
| agentes | Usuarios del panel (agentes y administradores), con contraseña cifrada | id | 1 agente → N leads; 1 agente → N propiedades |
| wa_sessions y wa_mensajes | Estado de cada conversación de WhatsApp y cola de mensajes pendientes | id | Por teléfono |
| ingesta_limites | Cantidad de pedidos de cada origen por ventana de tiempo, para el límite de envíos del formulario | clave y ventana | Ninguna |
| propiedades | Catálogo de la inmobiliaria: operación, tipo de propiedad, zona, características, precio, moneda, estado y agente responsable | id | 1 propiedad → N fotos; N propiedades → 0..1 agente |
| propiedad_fotos | Fotos de cada propiedad, con su orden (la primera es la portada) | id | N → 1 propiedad |
| zonas | Zonas del Gran Mendoza con su departamento, su ubicación aproximada y sus nombres alternativos | id | Ninguna (catálogo de referencia) |

_Nota._ Las claves foráneas de `lead_interactions`, `lead_events` y `seguimientos` se eliminan en cascada con el lead, y las de `propiedad_fotos`, con la propiedad. Elaboración propia.

El esquema respeta la tercera forma normal en las tablas de identidad, eventos y seguimientos, con una excepción deliberada: `leads` conserva el nombre, el teléfono y el email tal como llegaron en esa consulta, aunque la identidad de la persona esté en `customers`. Esa redundancia es intencional: el dato de contacto de una consulta puede diferir del registrado antes —un email nuevo, un número escrito con otro formato— y el historial debe conservar lo que efectivamente se recibió. Del mismo modo, la prioridad se guarda junto al score aunque pueda derivarse de él, para que el valor registrado no cambie si en el futuro se modifican los umbrales.

## 4.3 Diseño de workflows

El procesamiento se distribuye en diez workflows, cada uno con una responsabilidad única. La Tabla 10 los resume.

**Tabla 10**

_Workflows del sistema_

| Workflow | Disparador | Responsabilidad |
|---|---|---|
| WF-1 Ingesta | Webhook del formulario web; llamada desde WF-WA | Valida y normaliza los datos, detecta duplicados, registra el lead y su mensaje original |
| WF-WA Chatbot de WhatsApp | Webhook de Twilio | Conversa con el cliente hasta obtener nombre, consulta y un medio de contacto; luego llama a WF-1 |
| WF-2 Procesamiento IA | Llamada desde WF-1 | Extrae las entidades con el modelo de lenguaje, valida la respuesta, calcula completitud, score y prioridad |
| WF-3 Scoring y seguimiento | Llamada desde WF-2 | Audita el score, define la cadencia de seguimiento según la prioridad y la programa |
| WF-4 Seguimiento | Llamada desde WF-3; cada 30 minutos | Envía los seguimientos vencidos, con propiedades del catálogo que coinciden con la consulta, y gestiona los reintentos |
| WF-5 Notificación | Llamada desde WF-4; diariamente a las 9:00 | Avisa al equipo de cada seguimiento enviado y envía un resumen diario |
| WF-6 Obtener leads | Panel | Devuelve el listado paginado de leads |
| WF-7 API del panel | Panel | Inicio de sesión, gestión de agentes, cambios de estado, notas y detalle del lead |
| WF-8 Asignar agente | Panel | Asigna un lead a un agente activo |
| WF-9 API de propiedades y conversación | Panel | Gestión del catálogo de propiedades y de sus fotos, propiedades sugeridas para un lead y conversación completa del lead |

_Nota._ Elaboración propia. Las definiciones completas de los workflows se incluyen en el repositorio del proyecto (Anexo C).

El recorrido de un lead nuevo sigue la secuencia de la Figura 3. WF-1 recibe la consulta, valida los datos mínimos, calcula una huella para detectar duplicados y, si el lead es nuevo, lo registra con estado `nuevo` y responde de inmediato al formulario. Luego invoca a WF-2, que obtiene las entidades del mensaje, calcula la prioridad y guarda el resultado. WF-3 programa el seguimiento correspondiente y, si la prioridad lo requiere, WF-4 lo ejecuta en el momento. Cada paso deja un evento en `lead_events`, de modo que el historial de un lead puede reconstruirse completo.

**Figura 3**

_Secuencia del procesamiento de un lead nuevo_

![Diagrama de secuencia](docs/diagramas/fig_secuencia.png)

_Nota._ Elaboración propia a partir de los workflows WF-1 a WF-4.

La Figura 4 muestra los estados que puede atravesar un lead. Los estados `nuevo`, `en_seguimiento` y `revision_manual` los asigna el sistema; los estados `contactado`, `en_negociacion`, `cerrado` y `perdido` los registra un agente desde el panel. Cuando un agente marca uno de estos últimos, el sistema cancela los seguimientos automáticos pendientes, para que el cliente no reciba mensajes automáticos sobre una gestión que ya está en manos de una persona. Un duplicado no constituye un estado: no se crea un lead nuevo, sino un evento `duplicado_detectado` en el lead original.

**Figura 4**

_Diagrama de estados del lead_

![Diagrama de estados](docs/diagramas/fig_estados.png)

_Nota._ Elaboración propia a partir de la restricción de estados de la tabla `leads` y de los workflows WF-1, WF-2, WF-3 y WF-7.

El canal de WhatsApp (WF-WA) funciona como un paso previo a la ingesta. Un mensaje de WhatsApp rara vez contiene toda la información de una vez: el cliente escribe «hola» y espera una respuesta. Por eso, WF-WA mantiene una conversación breve, también con el modelo de lenguaje, hasta reunir el nombre, la consulta y un medio de contacto —un email o la confirmación de que prefiere seguir por WhatsApp—, y recién entonces envía el lead a WF-1 como cualquier otra consulta. Los mensajes entrantes se encolan en la base de datos, de manera que dos mensajes seguidos del mismo cliente no se procesan en paralelo y ninguno se pierde si el modelo de lenguaje no responde.

El sistema incluye además un catálogo de propiedades (tabla `propiedades`), que se usa en dos lugares. Los correos de seguimiento de WF-4 muestran las propiedades disponibles que coinciden con la consulta: la misma operación, la zona y el tipo de propiedad pedidos, cuando se conocen, y un precio de hasta un 10 % por encima del presupuesto, en la misma moneda; si ninguna coincide, muestran hasta tres propiedades destacadas de la misma operación. En el panel, WF-9 permite cargar el catálogo y sus fotos, y ofrece para cada lead una lista de propiedades sugeridas, ordenadas por la cercanía de su zona a la pedida, la cantidad de dormitorios y el precio. Estas funciones apoyan el trabajo del agente, pero no intervienen en la clasificación del lead y no se evalúan en el experimento.

## 4.4 Integración con el modelo de lenguaje

WF-2 envía el mensaje del cliente al modelo de lenguaje con instrucciones que piden una única respuesta en formato JSON con diez campos: nombre, teléfono, email, zona de interés, tipo de operación, tipo de propiedad, presupuesto, urgencia, intención y un resumen de una oración. Las instrucciones establecen que un dato ausente se informa como nulo y nunca se completa con un valor inventado, y que urgencia e intención deben tomar uno de cuatro niveles (0,1; 0,4; 0,7 y 1,0). Las instrucciones reproducen las reglas de la rúbrica del ground truth (Anexo B): la urgencia se fija por expresiones literales de cada nivel y, si hay más de una, por la de mayor nivel; la intención se determina aplicando en orden las condiciones de la Tabla B3 (presupuesto, pregunta de precio o pedido de visita; tipo de propiedad y zona; al menos uno de esos datos o la operación; ninguno), y el tipo de operación y el presupuesto siguen las reglas de la Tabla B1. El texto completo de las instrucciones se reproduce en el Anexo C.

Con la API, el modelo utilizado es `gemini-3.5-flash`, con temperatura 0,1 y un límite de 4096 tokens de salida; la configuración con un modelo local se describe al final de esta sección. La temperatura baja reduce la variabilidad de las respuestas, pero no la elimina: ante el mismo mensaje, el modelo puede asignar niveles distintos en ejecuciones diferentes (sección 2.5). Por ese motivo, el experimento mide la estabilidad del sistema entre corridas repetidas en lugar de suponerla (Capítulo 3, sección 3.9).

Antes de usar la respuesta, WF-2 la valida: comprueba que sea un objeto JSON, que urgencia e intención estén presentes y dentro del rango, y que el tipo de operación y el tipo de propiedad pertenezcan a los valores admitidos. Si el modelo devuelve un valor intermedio de urgencia o intención, el sistema lo lleva al nivel más cercano y conserva el valor original en el registro. Los fallos se tratan en dos niveles:

1. Ante un error de la API —por ejemplo, saturación del servicio o cuota agotada—, n8n repite la misma llamada hasta cinco veces, con cinco segundos entre intentos.
2. Si la llamada sigue fallando o la respuesta no supera la validación, WF-2 espera 30 segundos y hace una segunda llamada con instrucciones reforzadas, que insisten en el formato y en los valores admitidos.

La respuesta de la segunda llamada pasa por la misma validación que la primera. Si esa llamada también falla o su respuesta no supera la validación —por ejemplo, porque falta la urgencia o la intención—, el lead pasa a estado `revision_manual` y el equipo recibe un aviso por Discord y por correo electrónico. El sistema nunca asigna valores por defecto a un lead que el modelo no pudo procesar: es preferible que una persona lo revise a que se lo clasifique con datos inventados. El evento `ia_procesado` registra para cada lead si hizo falta la segunda llamada, de modo que el número de reintentos queda disponible para el análisis (Capítulo 3, sección 3.4).

Como alternativa a la API, el sistema puede usar un modelo de lenguaje local servido por Ollama (Ollama, s.f.), en la misma computadora o en un contenedor incluido en Docker. Se activa con la variable `LLM_LOCAL` del archivo de configuración: al arrancar, el script de puesta en marcha reemplaza los nodos de Gemini de WF-2 y del chatbot por nodos de Ollama con el modelo indicado en la variable `OLLAMA_MODELO` (en el experimento, `qwen2.5:7b`, de la familia Qwen2.5; Yang et al., 2024), con la misma temperatura y con la salida restringida a JSON. El prompt, la validación, el reintento y la derivación a revisión manual no cambian. Esta opción elimina el costo por consulta y el límite de cuota, y evita enviar los mensajes de los clientes a un servicio externo, a cambio de requerir una computadora con recursos suficientes para ejecutar el modelo. El experimento evalúa el sistema con las dos configuraciones: con Gemini, como resultado principal, y con el modelo local qwen2.5:7b, como comparación (Capítulo 3, sección 3.7).

## 4.5 Implementación del modelo de scoring

WF-2 calcula el score con una función de ponderación lineal (sección 2.7):

**Score = 0,40 × intención + 0,30 × urgencia + 0,30 × completitud**

Las tres variables toman valores entre 0 y 1, de modo que el score también queda acotado en ese intervalo. La intención representa el interés comercial explícito del lead; la urgencia, la proximidad temporal de la operación; y la completitud, la proporción de datos de contacto e interés que el lead aporta para su seguimiento.

Los pesos (0,40; 0,30; 0,30) y los umbrales de prioridad son parámetros de inicialización definidos por el equipo, no valores derivados de evidencia empírica. El mayor peso de la intención refleja el criterio de que una consulta con intención explícita justifica la atención inmediata, aun con datos incompletos; la urgencia y la completitud reciben pesos iguales porque refinan la priorización sin determinarla por sí solas. En la definición de los pesos se utilizó, como orientación auxiliar, una consulta a un modelo de lenguaje; ese procedimiento y sus limitaciones se documentan en el Anexo A. Como la misma familia de modelos asigna después la urgencia y la intención en el sistema, los resultados de clasificación no se interpretan como una validación de los pesos (Capítulo 3, sección 3.5).

Con el score calculado, el sistema asigna tres niveles de prioridad: alta, cuando el score es mayor o igual a 0,70; media, cuando se ubica entre 0,40 y 0,69; y baja, cuando es menor a 0,40. Con estos umbrales, la prioridad alta exige combinar una intención explícita con datos suficientes para iniciar el seguimiento, y la prioridad baja agrupa los leads cuya información no alcanza para una acción comercial sin intervención humana. Un lead con intención 0,1 nunca alcanza la prioridad alta, cualesquiera sean su urgencia y su completitud, y uno con intención 1,0 nunca queda en prioridad baja. Con intención 1,0 y urgencia 1,0, la prioridad es alta aunque no haya ningún dato de contacto o de interés registrado; con intención 1,0 y sin indicios de urgencia, la prioridad alta exige los seis datos de completitud. Con intención 0,4, la prioridad alta solo se alcanza con urgencia 1,0 y al menos cinco de los seis datos. Así, la intención explícita es condición casi necesaria para la prioridad alta, y la urgencia y la completitud deciden los casos intermedios.

Intención y urgencia provienen del modelo de lenguaje. La completitud es la proporción de seis campos presentes en el lead: nombre, teléfono, email, zona de interés, tipo de operación (salvo una consulta general) y presupuesto. Para nombre, teléfono y email, el sistema usa primero los datos que el cliente cargó en el formulario o en la conversación de WhatsApp, y solo si faltan recurre a los que el modelo encontró en el texto. Un campo cuenta como presente si contiene información real: respuestas como «no especificado» o «N/A», que el modelo a veces devuelve en lugar de un valor nulo, se consideran ausentes.

Dado que la zona, el tipo de operación y el presupuesto provienen de la extracción, un error del modelo en esos campos se traslada a la completitud y, a través de ella, al score. El Capítulo 3 declara esta dependencia entre la precisión de extracción y la de clasificación, y prevé un análisis que identifica qué componente origina cada error de clasificación (sección 3.9).

El score se redondea a dos decimales antes de aplicar los umbrales. WF-3 recalcula el score a partir de los valores guardados en la base y, si difiere del calculado por WF-2 en más de 0,05, registra un evento de discrepancia; este control detecta errores de implementación, no de criterio. Luego, WF-3 define la cadencia de seguimiento según la prioridad, como muestra la Tabla 11.

**Tabla 11**

_Cadencia de seguimiento según la prioridad_

| Prioridad | Primer seguimiento | Acción sugerida al agente | Envíos automáticos máximos |
|---|---|---|---|
| Alta | Inmediato | Llamada telefónica | 3 |
| Media | A las 2 horas | Correo de seguimiento con opciones | 2 |
| Baja | A las 24 horas | Correo informativo | 1 |

_Nota._ Elaboración propia a partir de WF-3.

La prioridad orienta el trabajo del equipo, pero no lo reemplaza: el agente ve en el panel el score, la prioridad, el resumen y el mensaje original, y puede tomar cualquier lead independientemente de su prioridad.

## 4.6 Validación y detección de duplicados

La validación ocurre en dos momentos. Al ingresar, WF-1 exige un mensaje de al menos tres caracteres y al menos un medio de contacto válido: un email con formato correcto o un teléfono de 7 a 15 dígitos. Un email mal escrito no invalida el lead si hay un teléfono; se descarta y se registra una advertencia. Una solicitud que no cumple estas condiciones se rechaza con un error 400 y no se registra. Después de la extracción, WF-2 valida la respuesta del modelo según lo descrito en la sección 4.4.

Para detectar duplicados, WF-1 calcula una huella SHA-256 a partir de dos elementos: la identidad del contacto y el texto del mensaje. La identidad es el teléfono normalizado —sin espacios, guiones, código de país, el 9 de los celulares ni el 0 de larga distancia—, de modo que «+54 9 261 555-0101» y «0261 5550101» producen la misma identidad; si no hay teléfono, se usa el email en minúsculas. El texto se normaliza a minúsculas, sin tildes, sin signos de puntuación y con los espacios unificados. La huella reconoce las variaciones de formato en el teléfono, el email, las mayúsculas, las tildes y la puntuación, pero no las reformulaciones: si la misma persona reescribe su consulta con otras palabras, la huella cambia. Para reconocerlas sin unificar consultas distintas, WF-1 aplica una segunda regla. Una persona que vuelve a escribir puede insistir sobre la misma consulta («les escribí hace un rato por la casa, ¿me responden?») o hacer otra —por ejemplo, un alquiler después de una compra—, y solo el primer caso es un duplicado según la rúbrica (Anexo B). Por eso, dentro de las 24 horas, una consulta del mismo contacto —el mismo teléfono normalizado o el mismo email— se considera duplicada si no contradice la consulta original: no nombra otra operación, otro tipo de propiedad ni una zona de otro departamento. Las operaciones y los tipos de propiedad se reconocen por palabras clave («alquilar», «comprar», «vender», «depto», «terreno», etc.), y las zonas, por los nombres y alias de la tabla `zonas`, agrupados por departamento. Un dato que el mensaje nuevo no menciona no cuenta como contradicción. Si la consulta nombra algo distinto, se registra como un lead nuevo, que se clasifica y recibe su propio seguimiento.

Si hay más de un lead posible, se elige el de mensaje idéntico y, en su defecto, el más reciente. La consulta duplicada se registra como un evento `duplicado_detectado` del lead original, que indica si el texto fue reformulado, y su mensaje se agrega al historial de ese lead, donde el agente lo ve en la conversación de la ficha. No se procesa de nuevo, lo que evita invocar al modelo de lenguaje y repetir el seguimiento.

La regla es una aproximación por palabras clave y puede equivocarse en los dos sentidos. Una consulta distinta que no nombra ninguna operación, propiedad ni zona —por ejemplo, «¿cobran comisión?»— se toma como duplicada, aunque su texto queda en la ficha del lead original. A la inversa, una palabra usada en otro sentido puede hacer que una insistencia se registre como un lead nuevo, lo que solo duplica un seguimiento. La primera versión del sistema solo reconocía mensajes idénticos; la regla actual se incorporó después de las corridas piloto (Capítulo 5, sección 5.1).

## 4.7 Consideraciones no funcionales

**Seguridad.** Las credenciales de los servicios externos y las claves del sistema se configuran mediante variables de entorno y no se incluyen en el repositorio. Los puntos de entrada se protegen según su función:

- El webhook de WhatsApp verifica la firma HMAC que Twilio agrega a cada solicitud y rechaza las que no la tienen o no coinciden.
- Los webhooks que ejecutan seguimientos y reportes a demanda exigen una clave de API en el encabezado de la solicitud.
- El panel requiere iniciar sesión. Las contraseñas se almacenan cifradas con bcrypt mediante la extensión pgcrypto de PostgreSQL. Al iniciar sesión, el sistema emite un token firmado con HMAC-SHA256 que vence a las 12 horas. Cinco contraseñas incorrectas seguidas bloquean la cuenta durante 15 minutos. Las acciones de administración, como crear agentes, requieren el rol de administrador.
- El webhook de ingesta del formulario web es público, porque lo invoca el navegador de cualquier visitante. Además de validar el contenido de cada solicitud, limita la cantidad de solicitudes por origen: cuenta los pedidos de cada dirección IP en ventanas de 10 minutos y, si superan el máximo configurado (20 por defecto), responde con el código 429 sin procesar la consulta ni invocar al modelo de lenguaje. La dirección se toma de la cabecera que agrega el proxy más cercano, porque las anteriores pueden ser falsificadas por el cliente; si el sistema se ejecuta sin proxy, todos los pedidos comparten un máximo común. Los scripts autorizados —como el del experimento— quedan exentos al identificarse con la clave del sistema. Este mecanismo frena el envío masivo desde un mismo origen, pero no un ataque distribuido desde muchas direcciones, que requiere un servicio de protección externo (Capítulo 7).

**Observabilidad.** Cada workflow tiene un manejador de errores que registra el workflow, el nodo, el mensaje y, cuando corresponde, el lead afectado en la tabla `workflow_errors`. Junto con los eventos de `lead_events`, esto permite reconstruir qué ocurrió con cada lead y en qué paso falló un procesamiento.

**Tolerancia a fallos.** El sistema depende de servicios externos que pueden no estar disponibles, y responde a esa dependencia de forma escalonada. Ante un error del modelo de lenguaje, reintenta y, si no lo logra, deriva el lead a revisión manual (sección 4.4). Ante un error al enviar un correo, WF-4 reintenta cada hora y, al tercer fallo, cancela ese seguimiento y lo deja registrado en el historial del lead. En WhatsApp, los mensajes que no se pudieron procesar quedan en la cola y se reintentan; al tercer fallo consecutivo del modelo, el lead se crea igual con lo que el cliente escribió y pasa a revisión manual, para no perder el contacto. En ningún caso el sistema descarta una consulta en silencio.

**Escalabilidad.** Como se explicó en la sección 4.1, la orquestación centralizada en una sola instancia de n8n prioriza la trazabilidad por sobre la escalabilidad. El sistema puede crecer verticalmente —con más recursos para el contenedor— y n8n admite un modo de ejecución con colas y varios procesos de trabajo (n8n GmbH, 2025), pero ese modo no se configuró ni se evaluó en este trabajo.

**Interfaz para el equipo comercial.** El panel de administración es una aplicación web desarrollada con React, TypeScript y Vite, que consume la API de los workflows WF-6 a WF-9. Permite listar los leads, ver el detalle de cada uno —mensaje original, resumen, score, prioridad, historial de eventos y seguimientos, conversación completa y propiedades sugeridas—, asignar un agente, registrar notas, cambiar el estado comercial y administrar el catálogo de propiedades. El detalle incluye además el desglose del score: el valor de la intención, la urgencia y la completitud, el peso de cada una y su aporte al resultado, junto con los umbrales de prioridad. Así, quienes trabajan con los leads pueden ver por qué un lead recibió su prioridad y contrastarla con el mensaje que la originó, que es la transparencia que justificó la elección de un modelo de scoring basado en reglas (sección 2.7).

## 4.8 Consideraciones éticas, legales y protección de datos

El sistema procesa datos personales de potenciales clientes: nombre, teléfono, correo electrónico y, en el texto libre de la consulta, información sobre su situación y su presupuesto. En la República Argentina, el tratamiento de estos datos está regido por la Ley N.º 25.326 de Protección de los Datos Personales (2000), cuya autoridad de aplicación es actualmente la Agencia de Acceso a la Información Pública.

El experimento de este trabajo utiliza exclusivamente datos sintéticos: los nombres, teléfonos, correos y mensajes del corpus son ficticios (Capítulo 3, sección 3.10). Ningún dato personal real se envió a servicios externos durante la evaluación. Las consideraciones que siguen se refieren a un eventual uso productivo del sistema.

**Transferencia internacional de datos.** Con la API de Google Gemini, cada consulta se envía para su procesamiento a un servicio cuya infraestructura se encuentra fuera del país. Esta consideración no se aplica cuando el sistema usa el modelo local (sección 4.4): los mensajes se procesan en el mismo equipo y no se envían a servicios externos, aunque las demás obligaciones de la ley siguen vigentes. El artículo 12 de la Ley 25.326 prohíbe transferir datos personales a países u organismos que no proporcionen niveles de protección adecuados, salvo en los supuestos de excepción que la misma norma enumera o cuando el titular de los datos presta su consentimiento. La autoridad de aplicación publicó un listado de países con protección adecuada y aprobó cláusulas contractuales modelo para las transferencias a destinos no incluidos en ese listado (Dirección Nacional de Protección de Datos Personales, 2016). Por lo tanto, un despliegue productivo debe cumplir al menos tres condiciones:

1. Informar al cliente, en el formulario y al inicio de la conversación de WhatsApp, qué datos se recogen, con qué finalidad y que se procesan mediante un servicio con infraestructura en el exterior, y obtener su consentimiento.
2. Formalizar la transferencia con el proveedor mediante las cláusulas contractuales correspondientes.
3. Usar la modalidad de servicio adecuada. Según los términos del proveedor, el contenido enviado a través de la modalidad gratuita de la API puede utilizarse para mejorar sus productos, mientras que el de la modalidad paga no (Google, s.f.). Un uso productivo con datos de clientes reales debe usar la modalidad paga.

**Otros derechos y obligaciones.** La ley reconoce al titular los derechos de acceso, rectificación y supresión de sus datos. El modelo de datos permite atenderlos, porque toda la información de una persona está vinculada a su registro en `customers` y la eliminación de un lead elimina en cascada su mensaje original, sus eventos y sus seguimientos. La base de datos debe además registrarse ante la autoridad de aplicación y protegerse con las medidas de seguridad descritas en la sección 4.7, a las que un despliegue productivo debería sumar el cifrado de la comunicación con el panel.

**Supervisión humana.** El sistema clasifica y programa seguimientos, pero no toma decisiones comerciales sobre las personas: la prioridad ordena la atención del equipo, y cualquier agente puede tomar un lead independientemente de su score. Los casos que el modelo no puede procesar se derivan a una persona en lugar de clasificarse por defecto.

## 4.9 Verificación técnica de la implementación

La implementación se verificó con dos tipos de pruebas automatizadas, independientes del experimento del Capítulo 3. Estas pruebas comprueban que el sistema hace lo que su diseño establece; no miden su desempeño frente al ground truth, que es el objeto del experimento.

- **Pruebas de la lógica de los workflows** (`tests/wf_logic.test.js`). Ejecutan el código JavaScript de los nodos de n8n fuera del motor, con entradas preparadas, y comprueban 135 condiciones: la normalización de teléfonos y la huella de duplicados, el cálculo de la completitud y del score, la conversión de los niveles de urgencia e intención, el tratamiento de las respuestas inválidas y de los errores de la API, la cola de WhatsApp, el límite de envíos y los permisos del panel, entre otras. Todas se cumplen en la versión utilizada en el experimento.
- **Prueba de punta a punta** (`scripts/levantar.ps1`). Levanta el entorno completo y envía consultas reales a los webhooks: un lead nuevo que recorre WF-1 a WF-4, un duplicado, seguimientos vencidos y futuros, el resumen diario, el inicio de sesión y los permisos del panel, la asignación de agentes, los cambios de estado y una conversación completa por WhatsApp. Al finalizar, informa el resultado de cada verificación y elimina los datos de prueba.

Los resultados del procesamiento de los 100 casos del corpus se presentan en el Capítulo 5.
