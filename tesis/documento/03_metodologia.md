# Capítulo 3. Marco metodológico

Este capítulo define cómo se evalúa el sistema propuesto: el tipo de estudio, las hipótesis, el corpus de casos, la operacionalización de las variables, los instrumentos, el procedimiento de ejecución y el plan de análisis estadístico. Todos los procedimientos de análisis se fijaron antes de ejecutar el experimento, salvo un análisis descriptivo agregado después, que se identifica como tal en la sección 3.9; cualquier desvío respecto de lo aquí establecido se registra durante la ejecución y se informa en el Capítulo 5.

## 3.1 Tipo, enfoque y diseño de la investigación

La investigación es de tipo aplicado, ya que su objetivo es diseñar, implementar y evaluar un sistema tecnológico orientado a un problema operativo concreto: la gestión de leads en PyMEs inmobiliarias (Hernández-Sampieri y Mendoza, 2018). Adopta un enfoque cuantitativo, porque el desempeño se mide mediante indicadores numéricos definidos de antemano (Creswell y Creswell, 2018), y un alcance descriptivo-comparativo: describe el desempeño del sistema y lo compara con un proceso manual equivalente, sin pretender explicar los mecanismos causales del desempeño comercial.

El diseño es cuasi-experimental de medidas repetidas sobre un corpus controlado (Campbell y Stanley, 1963; Shadish et al., 2002). Cada uno de los 100 casos del corpus se procesa en dos condiciones: el Escenario A, gestión manual, y el Escenario B, procesamiento automatizado con el sistema. La unidad de análisis es el caso, y cada caso actúa como su propio control. El diseño es cuasi-experimental y no experimental porque la condición no se asigna aleatoriamente a unidades distintas —todas las unidades pasan por ambas condiciones— y porque el escenario manual es ejecutado por una persona cuyas características no se controlan experimentalmente.

La consecuencia metodológica central de este diseño es que las dos observaciones de un mismo caso no son independientes: un mensaje ambiguo tiende a ser difícil en ambos escenarios. Por ese motivo, todas las comparaciones entre escenarios se realizan con procedimientos para datos pareados (sección 3.9), y el tamaño muestral se evalúa con fórmulas para diseños pareados (sección 3.3.2).

## 3.2 Hipótesis de investigación

Hipótesis general (HG). La implementación de un sistema automatizado de gestión de leads inmobiliarios mejora el desempeño del proceso en comparación con un procedimiento manual equivalente, en términos de tiempo de respuesta, precisión en el procesamiento de la información y eficiencia operativa.

Cada hipótesis específica combina una meta absoluta para el Escenario B —un umbral de desempeño que el sistema debe alcanzar— y, cuando la comparación es informativa, una comparación pareada con el Escenario A. Las metas fueron fijadas por el equipo antes del experimento como umbrales de desempeño operativo aceptable para un Producto Mínimo Viable; no provienen de un estándar publicado y se interpretan como criterios de aceptación del prototipo.

- H1 (tiempo de respuesta). La reducción relativa del tiempo de respuesta por caso del Escenario B respecto del A tiene una mediana de al menos 60 % (H1a), y los tiempos del Escenario B son menores que los del A (H1b).
- H2 (precisión de extracción). La proporción de campos correctamente extraídos en el Escenario B es de al menos 85 % (H2a) y es mayor que la del Escenario A (H2b).
- H3 (precisión de clasificación). La proporción de casos con prioridad correctamente asignada en el Escenario B es de al menos 80 % (H3a) y es mayor que la del Escenario A (H3b).
- H4 (eficiencia operativa). Al menos 70 % de los casos procesados en el Escenario B completan el flujo sin intervención humana.
- H5 (detección de duplicados). El Escenario B identifica al menos 90 % de los casos duplicados del corpus. Como indicador complementario, se informa la proporción de casos no duplicados marcados erróneamente como duplicados.
H4 y H5 se formulan solo con una meta absoluta para el Escenario B. En H4, una comparación con el Escenario A no sería informativa: el procedimiento manual no tiene, por definición, tareas automatizadas, de modo que comparar el nivel de automatización favorecería al sistema sin que ningún dato pudiera refutarlo. La meta absoluta, en cambio, puede no cumplirse si fallan la API de lenguaje, el parser de salida o algún workflow. H5 se evalúa contra un umbral absoluto porque el subgrupo de duplicados (n = 10) no tiene poder suficiente para una comparación entre escenarios (sección 3.3.2); el desempeño del Escenario A en duplicados se informa de forma descriptiva.

Cada meta responde a un criterio operativo distinto. La de H1 (60 %) es deliberadamente baja frente a la diferencia esperada, porque su función no es exigir velocidad, sino verificar que el sistema resuelve la mayoría de los casos: como un caso fallido recibe t_B = t_A y no aporta reducción (sección 3.7), la mediana de la reducción cae por debajo de la meta si el sistema falla en alrededor de la mitad de los casos o más. La meta de clasificación (80 %) es menor que la de extracción (85 %) porque se mide por caso: basta un error en la intención, la urgencia o la completitud que cruce un umbral para que el caso cuente como incorrecto, mientras que la extracción se mide por campo. La de H4 (70 %) admite que hasta tres de cada diez casos requieran intervención humana; por encima de esa proporción, el sistema dejaría de reducir de forma sustancial el trabajo manual que motiva este trabajo (sección 1.2). La de H5 (90 %) es la más exigente porque un duplicado no detectado tiene un efecto directo sobre el cliente, que recibe dos seguimientos, y porque exige reconocer, además de las variaciones de formato, al menos dos de los tres duplicados reformulados del corpus (sección 3.3.1). Las hipótesis comparativas H2b y H3b postulan que el sistema supera al procedimiento manual porque aplica la misma rúbrica de forma idéntica en todos los casos, sin el cansancio ni las variaciones de criterio de una persona; el experimento contrasta esa expectativa, que no se da por supuesta.

En H1 corresponde una aclaración: un sistema que procesa un caso en segundos frente a un operador que lo hace en minutos hace esperable, por construcción, que H1b se cumpla. El aporte de H1 no está en demostrar que existe una diferencia, sino en estimar su magnitud con su intervalo de confianza; por eso el criterio de decisión se apoya en H1a. La Tabla 2 resume las hipótesis, las metas y los casos sobre los que se evalúa cada una.

**Tabla 2**

*Hipótesis específicas, metas y casos evaluados*

| Hipótesis | Indicador del Escenario B | Meta | Casos (n) | Comparación con A |
|---|---|---|---|---|
| H1 | Mediana de la reducción relativa del tiempo por caso | ≥ 60 % | 90 | Pareada (Wilcoxon) |
| H2 | Campos correctos / campos evaluados | ≥ 85 % | 90 (540 campos) | Pareada (Wilcoxon por caso) |
| H3 | Casos con prioridad correcta / casos | ≥ 80 % | 90 | Pareada (McNemar) |
| H4 | Casos completados sin intervención / casos | ≥ 70 % | 100 | No aplica |
| H5 | Duplicados detectados / duplicados | ≥ 90 % | 10 (+ 90 para falsos positivos) | Descriptiva |

*Nota.* H1 a H3 se evalúan sobre los 90 casos no duplicados, porque en el Escenario B un caso duplicado detectado no llega a la etapa de extracción. Los procedimientos estadísticos se detallan en la sección 3.9.

**Decisión sobre la hipótesis general.** La HG se evalúa por dimensiones, a partir de las decisiones sobre las hipótesis específicas (Tabla 8). La dimensión de tiempo de respuesta se considera respaldada si lo está H1; la de eficiencia operativa, si lo está H4; y la de precisión del procesamiento, si lo están H2 y H3 y H5 alcanza al menos el nivel «compatible con la meta», que es el máximo posible para esa hipótesis (sección 3.3.2). La HG se considera respaldada si las tres dimensiones lo están; parcialmente respaldada si al menos una lo está y al menos una no; y no respaldada si ninguna lo está. Toda dimensión en la que el contraste con el Escenario A resulte significativo a favor del procedimiento manual se informa de forma explícita. Esta regla se fijó después de las corridas piloto y antes de las corridas definitivas (sección 5.1).

## 3.3 Corpus de casos y tamaño muestral

### 3.3.1 Composición del corpus

La evaluación utiliza un corpus intencional de 100 casos sintéticos, generado de forma programática para cubrir todas las rutas de procesamiento del sistema. El generador (scripts/generar_corpus.py) fue desarrollado por el equipo con asistencia de un modelo de lenguaje (Claude, de Anthropic; Anthropic, 2026), y produce siempre los mismos casos a partir de una semilla fija. Se trata de una muestra no probabilística: su propósito no es representar estadísticamente el tráfico real de una inmobiliaria, sino someter al sistema a las condiciones de entrada que las PyMEs reciben en sus canales digitales, en proporciones que prioricen los casos incompletos o redundantes, que constituyen el principal problema operativo que el sistema busca resolver. La Tabla 3 describe la composición; el corpus completo y sus valores de referencia se reproducen en el Anexo D.

**Tabla 3**

*Composición del corpus de casos sintéticos*

| Categoría | n | Descripción | Función en la evaluación |
|---|---|---|---|
| Completos | 30 | Mensajes con todas las entidades clave explícitas (nombre, tipo de operación, zona o presupuesto, urgencia). | Validar la ruta ideal de extracción y de puntuación. |
| Parciales | 40 | Mensajes con intención comercial y uno o más datos ausentes (p. ej., «Hola, me interesa la casa de Godoy Cruz, ¿qué precio tiene?»). | Verificar scores intermedios y la activación del seguimiento. |
| Ambiguos | 20 | Textos largos, con errores ortográficos, consultas combinadas o lenguaje muy informal. | Exigir la comprensión semántica del modelo ante la informalidad del canal. |
| Duplicados | 10 | Reenvíos de la consulta de un caso original del corpus por el mismo contacto. | Evaluar el mecanismo de detección de duplicados. |

*Nota.* Cada caso duplicado identifica su caso original en la columna grupo_duplicado del corpus. Siete duplicados repiten la consulta con cambios de forma: un reenvío idéntico, el teléfono con prefijo internacional, el teléfono con el 0 de larga distancia, el texto en mayúsculas y con otra puntuación, el texto sin tildes, el agregado de un email y el envío por otro canal. Los tres restantes reformulan la consulta con otras palabras. La detección se informa por separado para cada grupo.

La etiqueta de duplicado proviene de la construcción del corpus y no del mecanismo evaluado: un caso es duplicado cuando el mismo contacto reenvía la misma consulta, con independencia de que el sistema lo reconozca. De este modo, si el corpus incluye variaciones que el mecanismo no contempla, la falla se registra como resultado y no queda oculta por la definición.

### 3.3.2 Tamaño muestral

El tamaño del corpus (n = 100) se fijó por factibilidad —el tiempo de procesamiento manual y la cuota del nivel gratuito de la API de lenguaje, previsto al planificar el experimento— y no a partir de un análisis de potencia previo. Lo que sigue verifica, con fórmulas para diseños pareados, qué diferencias puede detectar el estudio con ese tamaño y con qué precisión estima cada indicador, de modo que el alcance de las conclusiones quede delimitado antes de conocer los resultados.

Para las comparaciones de proporciones pareadas (H3 y, a nivel de campo, H2) se utiliza la fórmula de Connor (1987) para la prueba de McNemar:

n = [ z₁₋α/₂ · √ψ + z₁₋β · √(ψ − δ²) ]² / δ²

donde ψ es la proporción esperada de pares discordantes (casos en los que un escenario acierta y el otro no), δ es la diferencia entre las proporciones de acierto de ambos escenarios, α = 0,05 bilateral (z = 1,96) y la potencia es 0,80 (z = 0,84). El requerimiento depende más de ψ que de las proporciones en sí, y ψ no se conoce antes del experimento. Por eso la Tabla 4 presenta el tamaño necesario para un rango de valores plausibles.

**Tabla 4**

*Casos pareados necesarios para detectar una diferencia δ con potencia 0,80 (Connor, 1987)*

| Proporción de pares discordantes (ψ) | δ = 10 pp | δ = 15 pp | δ = 20 pp | Diferencia mínima detectable con n = 90 |
|---|---|---|---|---|
| 0,20 | 155 | 68 | 37 | 13,0 pp |
| 0,30 | 234 | 103 | 57 | 16,0 pp |
| 0,40 | 312 | 138 | 77 | 18,4 pp |

*Nota.* α = 0,05 bilateral. Valores calculados por el equipo con la fórmula de Connor (1987); el cálculo se incluye en el Anexo C. Como referencia, si la precisión manual fuera 65 % y la automatizada 85 %, con errores independientes entre escenarios (ψ = 0,395), bastarían 76 casos; si fueran 70 % y 85 % (ψ = 0,36), harían falta 124.

Con los 90 casos no duplicados, el estudio puede detectar diferencias entre escenarios de entre 13 y 18 puntos porcentuales, según la discordancia observada. Diferencias menores pueden existir y no ser detectadas: un resultado no significativo en H2b o H3b no se interpretará como evidencia de que ambos escenarios son equivalentes. Para H1 el tamaño no es una restricción, porque la diferencia esperada entre un procesamiento automatizado y uno manual es de órdenes de magnitud.

Para las metas absolutas, la limitación es la precisión de la estimación. Con n = 90 y una precisión observada de 80 %, el intervalo de confianza del 95 % de Wilson es [70,6 %; 87,0 %]; con 85 %, es [76,8 %; 91,4 %]. En términos del criterio de decisión de la sección 3.9, para que H3a quede respaldada la precisión de clasificación observada debe ser de al menos 80 casos correctos sobre 90 (88,9 %), y para H4, de al menos 79 casos sobre 100.

El subgrupo de duplicados es el caso extremo. Con 10 casos, una detección perfecta (10 de 10) produce un intervalo de Wilson de [72,2 %; 100 %], y 9 de 10 produce [59,6 %; 98,2 %]. Ningún resultado posible permite afirmar con el 95 % de confianza que la sensibilidad supera el 90 %. Por eso se declara de antemano que H5 tiene carácter descriptivo: el resultado puede ser compatible con la meta, pero no confirmarla. Lo mismo vale para los análisis por categoría (20 casos ambiguos, 30 completos, 40 parciales), que se informan como exploratorios.

## 3.4 Variables y operacionalización

La variable independiente es el escenario de procesamiento (A: manual; B: automatizado), una variable intrasujeto: cada caso se observa en ambos niveles. Las variables dependientes se definen a continuación, y la Tabla 5 resume su operacionalización.

Tiempo de respuesta inicial. Es el intervalo entre la disponibilidad del caso (t₀) y el registro de su prioridad (t₁), en segundos. En el Escenario A, t₀ es el momento en que el evaluador abre el caso y t₁ el momento en que registra la prioridad en la planilla. En el Escenario B, t₀ es la recepción del lead en el webhook de ingesta y t₁ la persistencia de la prioridad en PostgreSQL, que WF-2 registra con el evento ia_procesado. La variable mide el tiempo de procesamiento, no el tiempo de espera en cola: en una inmobiliaria real, un lead puede esperar horas antes de que alguien lo lea, y ese tiempo no se incluye. La omisión favorece al escenario manual, por lo que la reducción estimada es conservadora.

Precisión de extracción. Para cada caso se evalúan seis campos: nombre, zona de interés, tipo de operación, presupuesto, urgencia e intención. Un campo es correcto cuando coincide con el ground truth según las reglas del Anexo B: comparación sin distinguir mayúsculas ni tildes, equivalencia de zonas («Godoy Cruz» equivale a «Godoy Cruz, Mendoza»), mismo monto y moneda en el presupuesto, y registro correcto de la ausencia cuando el dato no está en el mensaje. Urgencia e intención se evalúan sobre una escala de cuatro niveles (0,1; 0,4; 0,7; 1,0), la misma que el prompt del sistema define como guía de clasificación; el valor continuo que devuelve el modelo se asigna al nivel más cercano. El indicador es la proporción de campos correctos sobre los campos evaluados.

Precisión de clasificación. Un caso está correctamente clasificado cuando la prioridad asignada (alta, media o baja) coincide con la del ground truth. La prioridad de referencia se obtiene aplicando la regla del sistema —Score = 0,40 · intención + 0,30 · urgencia + 0,30 · completitud, con umbrales 0,70 y 0,40— a los valores de referencia de cada componente. En consecuencia, H3 mide si el sistema clasifica conforme a la regla definida, no si esa regla predice la conversión comercial, cuestión que requiere datos de conversión reales y se plantea como trabajo futuro (Capítulo 7).

Completitud. Es la proporción de seis campos de contacto e interés presentes en el lead: nombre, teléfono, email, zona de interés, tipo de operación (salvo «consulta general») y presupuesto, tal como la calcula el workflow WF-2. En el ground truth, los anotadores la determinan a partir del mensaje y de los datos del formulario; en el Escenario B, el sistema la calcula a partir de su propia extracción. Por lo tanto, un error de extracción puede propagarse a la prioridad, y H2 y H3 no son independientes. Esa dependencia se declara y se analiza descomponiendo los errores de clasificación según el componente que los origina (sección 3.9).

Eficiencia operativa. Un caso se completa sin intervención humana cuando alcanza el estado final esperado —clasificado con seguimiento programado, o registrado como duplicado— sin errores registrados en la tabla workflow_errors, sin reejecuciones manuales y sin derivación a revisión manual. El reintento automático del parser ante una salida inválida no se considera intervención, pero se registra para cada caso.

Detección de duplicados. Se mide la sensibilidad (duplicados marcados como tales sobre los 10 duplicados del corpus) y la tasa de falsos positivos (casos no duplicados marcados como duplicados sobre los 90 restantes). En el Escenario A, el evaluador decide si un caso es duplicado consultando sus propios registros previos, como lo haría un operador en la práctica.

**Tabla 5**

*Operacionalización de las variables del estudio*

| Variable | Tipo | Indicador | Fórmula | Unidad | Meta |
|---|---|---|---|---|---|
| Escenario de procesamiento | Independiente (intrasujeto) | Manual (A) / automatizado (B) | — | Nominal | — |
| Tiempo de respuesta inicial | Dependiente | Reducción relativa por caso | rᵢ = 1 − t_Bᵢ / t_Aᵢ; se informa la mediana | Proporción; tiempos en segundos | Mediana ≥ 60 % |
| Precisión de extracción | Dependiente | Campos correctos | Campos correctos / campos evaluados | Porcentaje | ≥ 85 % |
| Precisión de clasificación | Dependiente | Casos con prioridad correcta | Casos correctos / casos | Porcentaje | ≥ 80 % |
| Eficiencia operativa | Dependiente | Casos completados sin intervención | Casos sin intervención / casos | Porcentaje | ≥ 70 % |
| Detección de duplicados | Dependiente | Sensibilidad y falsos positivos | Detectados / duplicados; falsos positivos / no duplicados | Porcentaje | Sensibilidad ≥ 90 % |

*Nota.* La denominación «precisión de clasificación» se utiliza de forma uniforme en todo el documento.

## 3.5 Construcción del ground truth y control de sesgos

El ground truth se construyó antes de la ejecución de las pruebas, junto con el corpus y con el mismo generador. Cada caso se arma a partir de datos conocidos —operación, tipo de propiedad, zona, presupuesto, frase de urgencia, pedido de precio o de visita—, y sus valores de referencia se derivan de esos datos aplicando las reglas de la rúbrica del Anexo B, en lugar de anotarse a mano: los seis campos, la urgencia y la intención con la escala de cuatro niveles, la completitud, la condición de duplicado y la prioridad resultante. Los 20 casos ambiguos se redactaron con sus datos declarados junto al texto, y los casos en que la rúbrica admitía más de una lectura se resolvieron con una decisión documentada en la columna nota del ground truth. [VERIFICAR con el equipo: si alguien revisó por consenso la urgencia y la intención antes del congelamiento, como preveía el procedimiento. Si no se hizo, agregar: «Esos valores no se revisaron caso por caso, por lo que el ground truth refleja la aplicación de la rúbrica y no un juicio humano independiente».] Antes de la primera ejecución se registra el resumen criptográfico SHA-256 del archivo del corpus y del ground truth; cualquier modificación posterior sería detectable.

Que el ground truth provenga del mismo equipo que desarrolló el sistema introduce un riesgo de sesgo de confirmación: los criterios de anotación y los del sistema pueden coincidir por provenir de las mismas personas, y de la misma rúbrica, y no por ser correctos. Se adoptan tres medidas para acotarlo:

- Acuerdo con un anotador externo. Una persona ajena al equipo anota de forma independiente una submuestra aleatoria de 30 casos (seleccionados con semilla fija), sin acceso al ground truth, y se calcula el coeficiente kappa de Cohen (1960) para la prioridad y para urgencia e intención. El ground truth no se modifica en función de ese resultado; el acuerdo se informa como medida de su confiabilidad. Esta medida no llegó a realizarse por falta de un anotador disponible; se declara en las secciones 3.11 y 5.1.
- Evaluación ciega del escenario. La corrección de los campos de texto libre (nombre, zona, presupuesto) requiere juicio. Para que ese juicio no dependa del escenario, las salidas de A y B se reúnen en una misma planilla, con la columna de escenario oculta y las filas en orden aleatorio, y se evalúan contra el ground truth con las reglas del Anexo B.
- Evaluador manual ajeno al ground truth. El Escenario A lo ejecuta una persona que no participó en la construcción del corpus ni del ground truth (sección 3.8).
Existe además una circularidad que debe declararse. Los pesos del modelo de scoring se definieron con asistencia de un modelo de la familia Gemini (Anexo A), y un modelo de la misma familia produce en el sistema los valores de intención y urgencia que esos pesos ponderan. Por ello, los pesos se tratan como parámetros de inicialización definidos por criterio del equipo, sujetos a calibración posterior con datos reales, y H3 no se interpreta como validación de esos pesos. Por otra parte, el ground truth de urgencia e intención utiliza la misma escala de cuatro niveles que el prompt del sistema. Esto es deliberado —el sistema se evalúa contra su especificación—, pero implica que H2 mide, para esos dos campos, la conformidad con la especificación y no el acuerdo con un criterio comercial independiente.

## 3.6 Técnicas e instrumentos de recolección de datos

Los datos provienen de registros generados automáticamente por los instrumentos de cada escenario, sin estimaciones. La Tabla 6 resume los instrumentos.

**Tabla 6**

*Instrumentos de recolección de datos por escenario*

| Instrumento | Escenario | Datos que registra |
|---|---|---|
| Planilla de registro manual con marcas de tiempo automáticas por fila | A | t₀ y t₁, campos extraídos, urgencia e intención, prioridad asignada, marca de duplicado, observaciones. |
| Script de envío (scripts/run_experiment.py) | B | Envío de cada caso al webhook de ingesta, código HTTP, latencia, hora de envío, resultado del procesamiento y tiempo hasta su finalización. |
| Base de datos PostgreSQL (tablas leads, lead_events y workflow_errors) y consulta scripts/resultados_escenario_b.sql | B | Valores extraídos, completitud, score, prioridad, marcas temporales, eventos de duplicado y errores de ejecución. |
| Registro de ejecuciones de n8n | B | Estado de cada ejecución y reintentos del parser de salida. |
| Planilla consolidada y script de análisis (scripts/analisis_estadistico.py) | A y B | Indicadores, pruebas estadísticas e intervalos de confianza de la sección 3.9. |

*Nota.* Los scripts y la consulta SQL se incluyen en el Anexo C.

Para que el Escenario B sea reproducible, se registran antes de la ejecución: la versión de n8n, el identificador del commit del repositorio con los workflows utilizados, los identificadores de los modelos de Gemini, fijados explícitamente en los nodos de WF-2 (models/gemini-3.5-flash, tanto en la primera llamada como en la de respaldo; la descripción del modelo que publica la API informa la versión 3.5-flash-05-2026), la temperatura (0,1), el límite de tokens de salida (4096 con Gemini; con el modelo local, 1024, con una ventana de contexto de 8192 tokens), la política de reintento (descrita a continuación) y la fecha de ejecución. La política de reintento tiene dos niveles. Ante un error de la API —por ejemplo, saturación del servicio o límite de cuota—, n8n repite la misma llamada, hasta cinco intentos con cinco segundos entre ellos. Si la llamada sigue fallando, o si la salida no supera la validación, WF-2 espera 30 segundos y hace una segunda llamada al modelo de respaldo con instrucciones reforzadas, que recuerdan los valores admitidos para cada campo. Si esa segunda llamada también falla, el caso se deriva a revisión manual: nunca se clasifica con valores por defecto. El script de arranque (scripts/levantar.ps1) registra estos datos en experimento/entorno.txt antes de cada corrida.

## 3.7 Procedimiento

La ejecución sigue estos pasos:

- Congelamiento. Se fijan la versión de los workflows (commit), el corpus y el ground truth (resumen SHA-256) y la configuración del modelo descrita en 3.6.
- Orden de presentación. Se genera un orden aleatorio de los 100 casos con semilla fija, restringido a que cada duplicado aparezca después de su caso original. Ambos escenarios usan el mismo orden.
- Escenario A. El evaluador procesa los casos según el protocolo de la sección 3.8.
- Escenario B. Se realizan tres corridas completas del corpus con el modelo local qwen2.5:7b servido por Ollama (sección 4.4), que constituyen el resultado principal. Esta decisión se tomó el 25 de noviembre de 2026, antes de ejecutar las corridas definitivas: el nivel gratuito de la API de Gemini no permite procesar el corpus completo en un plazo razonable (la corrida piloto con ese nivel alcanzó 86 casos en un mes; sección 5.1) y no se dispuso de un nivel pago a tiempo. Gemini se mantiene como la configuración prevista para el despliegue; si se dispone de un nivel pago, sus corridas se informan como comparación, con el mismo procedimiento. Antes de cada corrida la base de datos se recrea desde cero, para que los leads de una corrida no se detecten como duplicados en la siguiente. Los casos se envían en secuencia: cada caso se envía cuando el anterior terminó su procesamiento —el sistema programó su seguimiento, lo derivó a revisión manual o lo registró como duplicado—, con una pausa adicional de 2 segundos y una espera máxima de 5 minutos por caso. Un caso que no termina en ese plazo, o que registra un error de workflow sin terminar, se cuenta como fallido, con el tratamiento que se describe al final de esta sección. Durante las corridas el envío de emails se simula (EMAIL_SIMULACION=true): el sistema programa y registra cada seguimiento, pero no envía correos a las direcciones ficticias del corpus. La configuración es la misma en todas las corridas, porque con envío real los errores del servicio de correo se registrarían en workflow_errors y alterarían el indicador de H4; el script de ejecución verifica ese valor en el contenedor de n8n antes de enviar el primer caso y no inicia la corrida si es otro, y el registro del entorno de cada corrida se conserva en experimento/. En cada configuración, la primera corrida es la corrida principal para H1 a H5; la segunda y la tercera se usan solo para medir la estabilidad del sistema.
- Consolidación y evaluación. Los resultados de ambos escenarios se vuelcan a la planilla consolidada y los campos de texto libre se evalúan de forma ciega (sección 3.5).
- Análisis. Se ejecuta el script de análisis con el plan de la sección 3.9.
No se excluye ningún caso del análisis. Si en el Escenario B un caso falla —error HTTP, tiempo de espera agotado o error de un workflow—, se cuenta como incorrecto en H2 y H3, como no completado en H4, y para H1 se le asigna t_B = t_A: un caso que el sistema no resuelve debe resolverlo una persona, por lo que no aporta reducción de tiempo. Cualquier desvío del procedimiento se anota en una bitácora de ejecución y se informa en el Capítulo 5.

Fallas del entorno y repetición de corridas. Se distinguen las fallas del sistema evaluado de las fallas del entorno en que se ejecuta. Son fallas del sistema, y se cuentan como se indica en el párrafo anterior, las que se originan en sus workflows, en su validación o en sus decisiones: un error de workflow, una derivación a revisión manual por una respuesta inválida o un caso que no termina en el plazo. Son fallas del entorno las que no dependen del sistema evaluado: la falta de respuesta del servicio del modelo de lenguaje después de los reintentos del sistema (por cuota agotada o caída del servicio), una credencial externa vencida o la interrupción de Docker, de la red o de la computadora. Ante la falta de respuesta del modelo de lenguaje, el script de ejecución borra el lead de ese caso y lo vuelve a enviar al retomar la corrida, sin repetir los casos ya registrados; por eso H4 no mide la disponibilidad del servicio externo. Ante cualquier otra falla del entorno que afecte resultados ya registrados, la corrida completa se repite desde la base vacía, y la ejecución descartada se conserva y se informa en el Capítulo 5 junto con la válida. Ninguna corrida se repite por sus resultados de extracción o de clasificación. Esta regla se fijó antes de las corridas definitivas.

## 3.8 Protocolo del escenario manual

El Escenario A lo ejecuta una persona ajena a la construcción del corpus y del ground truth, preferentemente con experiencia comercial en el sector inmobiliario. Quién ejecutó efectivamente el escenario y los desvíos respecto de este protocolo se informan en la sección 5.1. Además, no debe haber tenido acceso al corpus ni al ground truth antes de terminar el escenario.

Una primera ejecución del Escenario A, realizada por una integrante del equipo el 5 de noviembre de 2026, no cumplió esa condición. Por eso el escenario se repite con una persona externa, cuyos datos son los únicos que se usan para contrastar H1 a H5. La ejecución de la integrante del equipo se conserva sin modificaciones y se informa en un análisis secundario (sección 3.9). Esta decisión se registra antes de conocer los resultados de la ejecución externa. La persona externa trabaja sobre una planilla en blanco, sin acceso a la planilla de la primera ejecución, al ground truth ni a las salidas del Escenario B.

Antes de comenzar, el evaluador lee la rúbrica del Anexo B —la escala de urgencia e intención, los campos que componen la completitud, la fórmula de score y los umbrales de prioridad— y practica con cinco casos que no forman parte del corpus, con devolución sobre sus respuestas. Durante el experimento no recibe devolución ni tiene acceso al ground truth ni a las salidas del Escenario B.

Para cada caso, el evaluador lee el mensaje, registra los seis campos, asigna urgencia e intención con la escala de cuatro niveles, determina la completitud, calcula el score, asigna la prioridad y decide si el caso es un duplicado consultando sus registros anteriores. Los casos se procesan en el orden definido en 3.7 y en sesiones de hasta 25 casos, con pausas de al menos 15 minutos entre sesiones, para limitar el efecto de la fatiga. La planilla registra la marca de tiempo al abrir cada caso y al registrar su prioridad, con resolución de un segundo. Los tiempos del Escenario B se registran en milisegundos, pero todos los tiempos se informan en segundos: la diferencia esperada entre escenarios es de órdenes de magnitud, por lo que la resolución inferior del registro manual no afecta la comparación.

## 3.9 Plan de análisis estadístico

El análisis se realiza con un script en Python (bibliotecas NumPy y SciPy) incluido en el Anexo C. Se usa un nivel de significación α = 0,05 bilateral e intervalos de confianza del 95 %. Los intervalos por bootstrap se calculan con 10.000 remuestreos de casos y una semilla fija (Efron y Tibshirani, 1993). La Tabla 7 resume el procedimiento para cada hipótesis.

**Tabla 7**

*Procedimientos de estimación y contraste por hipótesis*

| Hipótesis | Estimación e intervalo | Contraste entre escenarios |
|---|---|---|
| H1 | Mediana de la reducción relativa por caso, con intervalo bootstrap percentil. Se informan además la mediana y el rango intercuartílico de los tiempos de cada escenario. | Prueba de rangos con signo de Wilcoxon sobre t_A − t_B; tamaño del efecto: correlación biserial de rangos. |
| H2 | Proporción de campos correctos en B, con intervalo bootstrap remuestreando casos. | Prueba de Wilcoxon sobre la diferencia de exactitud por caso (B − A). Por campo: McNemar mid-p con ajuste de Holm (exploratorio). |
| H3 | Proporción de casos correctos en B con intervalo de Wilson; diferencia B − A con intervalo de Newcombe para datos pareados. | Prueba de McNemar mid-p. Matrices de confusión 3 × 3 para cada escenario. |
| H4 | Proporción de casos completados sin intervención en B, con intervalo de Wilson. | No aplica. |
| H5 | Sensibilidad y tasa de falsos positivos en A y B, con intervalo de Wilson. | No aplica (descriptivo). |

*Nota.* Todos los procedimientos se fijaron antes de la ejecución. Los contrastes de H1b, H2b y H3b se ajustan por comparaciones múltiples con el método de Holm.

Tiempo de respuesta (H1). Los tiempos de procesamiento manual suelen tener distribuciones asimétricas, con algunos casos mucho más largos que el resto, por lo que se informan medianas y no medias. La comparación usa la prueba de rangos con signo de Wilcoxon (1945) sobre las diferencias por caso, con el tratamiento de Pratt (1959) para diferencias nulas, y el tamaño del efecto se expresa como la correlación biserial de rangos para muestras pareadas (Kerby, 2014).

Precisión de extracción (H2). Los seis campos de un mismo caso no son observaciones independientes: un mensaje confuso afecta a varios campos a la vez. Por eso no se aplica una prueba de McNemar sobre los 540 campos agrupados, que supondría independencia entre ellos. La exactitud se resume por caso (proporción de sus campos correctos), la comparación usa la prueba de Wilcoxon sobre esas exactitudes pareadas, y el intervalo de la proporción global se obtiene por bootstrap remuestreando casos completos. El análisis por campo, en el que cada prueba sí compara 90 casos independientes, se informa como exploratorio.

Precisión de clasificación (H3). Para proporciones pareadas corresponde la prueba de McNemar (1947), que se apoya exclusivamente en los pares discordantes. Se utiliza su versión mid-p, que mantiene el nivel de significación nominal y es menos conservadora que la versión exacta condicional (Fagerland et al., 2013). La proporción de B se estima con el intervalo de Wilson (1927), adecuado para una proporción aislada, y la diferencia entre escenarios con el intervalo híbrido de Newcombe (1998) para datos pareados, en la formulación de Fagerland et al. (2014).

Eficiencia operativa y duplicados (H4 y H5). Se estiman proporciones con el intervalo de Wilson y no se contrastan contra el Escenario A, por las razones expuestas en 3.2.

Comparaciones múltiples. Los tres contrastes comparativos (H1b, H2b y H3b) se ajustan con el procedimiento de Holm (1979), que controla la probabilidad de cometer al menos un falso positivo entre ellos.

Criterio de decisión. Para cada hipótesis se asigna uno de tres niveles, definidos en la Tabla 8. Es el único criterio que se aplica en el Capítulo 5.

**Tabla 8**

*Criterio de decisión para las hipótesis específicas*

| Nivel | Condición |
|---|---|
| Respaldada | La estimación alcanza la meta, el límite inferior del intervalo del 95 % también la alcanza y, en H1 a H3, el contraste con el Escenario A es significativo tras el ajuste de Holm y en la dirección postulada. |
| Compatible con la meta | La estimación alcanza la meta, pero no se cumple alguna de las demás condiciones (se informa cuál). Indica que los datos son coherentes con la meta, pero no tienen precisión suficiente para confirmarla. |
| No respaldada | La estimación no alcanza la meta. |

*Nota.* Por el tamaño del subgrupo, H5 puede alcanzar como máximo el nivel «compatible con la meta» (sección 3.3.2); esta limitación se declara antes de conocer los resultados. La decisión sobre la hipótesis general se obtiene de estos niveles con la regla por dimensiones de la sección 3.2.

Análisis secundarios. Se informan como exploratorios, sin carácter confirmatorio:

- Precisión de clasificación por categoría de caso (completos, parciales y ambiguos), con intervalos de Wilson.
- Estabilidad del Escenario B entre las tres corridas: proporción de casos con la misma prioridad en las tres, coeficiente kappa de Fleiss (1971) tomando las corridas como evaluadores, y desvío estándar del score por caso. Este análisis mide el riesgo de variabilidad de salidas del modelo de lenguaje identificado en la sección 2.5.
- Descomposición de los errores de clasificación de B: para cada caso mal clasificado se recalcula la prioridad sustituyendo, de a uno, la intención, la urgencia y la completitud por su valor de referencia, a fin de identificar qué componente originó el error.
- Acuerdo entre el ground truth y el anotador externo (kappa de Cohen), si se realiza la medida de la sección 3.5.
- Línea de base de clase mayoritaria: precisión de clasificación de una regla que asigna a todos los casos la prioridad más frecuente del ground truth, y diferencia de cada escenario respecto de ella (intervalo de Newcombe y McNemar mid-p, sin ajuste de Holm). Este análisis no formaba parte del plan registrado antes del experimento; se agregó después, al advertir que el ground truth concentra la mayoría de los casos en una sola prioridad, y se informa como descriptivo. Indica si la clasificación de cada escenario aporta información más allá de la composición del corpus.
- Medidas de clasificación corregidas por el desbalance de clases: kappa de Cohen entre la prioridad de cada escenario y la del ground truth, y exactitud balanceada (promedio de la proporción de aciertos dentro de cada prioridad). A diferencia de la precisión simple, no favorecen a quien asigna siempre la prioridad más frecuente. Se agregaron junto con la línea de base y se informan como descriptivas.
- Eficiencia operativa sobre los 90 casos originales y detección de duplicados según el tipo de variación (de formato o reformulación, columna variacion_duplicado del corpus). La primera separa la eficiencia del flujo de la detección de duplicados, que en la definición de H4 cuenta dos veces; la segunda, anunciada en la nota de la Tabla 3, distingue las dos clases de duplicado. Ambas son descriptivas.
- Comparación con un extractor por reglas: un programa sin modelo de lenguaje (scripts/extractor_reglas.py) que aplica las tablas B1 a B3 del Anexo B mediante palabras clave, expresiones regulares y la tabla de zonas del sistema, y se evalúa contra el ground truth con las mismas reglas de corrección que los escenarios A y B. Sus reglas se escribieron a partir de la rúbrica, no de los casos del corpus, y no se ajustaron después de conocer sus resultados, con una excepción: el reconocimiento de los tipos de propiedad en plural («terrenos», «departamentos»), un error que detectaron sus pruebas automatizadas con ejemplos ajenos al corpus. Este análisis se agregó después del registro previo para estimar qué parte del desempeño es alcanzable aplicando la rúbrica de forma mecánica, y se informa como exploratorio.
- Comparación entre los dos evaluadores manuales (sección 3.8): acuerdo en la prioridad entre la persona externa y la integrante del equipo (kappa de Cohen), y precisión de extracción y de clasificación de cada uno frente al ground truth. Este análisis estima cuánto influye que el evaluador conozca el sistema y los criterios de anotación, un sesgo que favorece al escenario manual en H2 y H3.

## 3.10 Consideraciones éticas

El corpus es íntegramente sintético: los nombres, teléfonos, direcciones de correo y mensajes son ficticios, por lo que el experimento no trata datos personales de terceros ni envía datos reales a la API de lenguaje. La única persona que participa en el experimento es el evaluador del Escenario A, que lo hace de forma voluntaria y conociendo su propósito; los tiempos registrados miden el procesamiento de los casos y no se usan para evaluar su desempeño individual. El uso de herramientas de inteligencia artificial generativa en el desarrollo del sistema y en la redacción del documento se informa en la declaración que precede al índice.

## 3.11 Limitaciones y amenazas a la validez

Limitación principal. La amenaza más importante del estudio no pertenece a una sola categoría: es la circularidad entre el corpus, la rúbrica y el sistema. El corpus y sus valores de referencia se generaron con el mismo programa, que deriva la urgencia, la intención y la prioridad de una rúbrica de expresiones literales (sección 3.5). Las instrucciones del sistema reproducen esa misma rúbrica, y se corrigieron para reproducirla con más fidelidad después de observar qué casos del corpus fallaban en las corridas piloto (sección 5.1). En consecuencia, H2 y H3 miden en qué grado el sistema aplica la especificación sobre mensajes construidos a partir de ella, y no su capacidad para interpretar consultas reales, que no tienen por qué seguir esa especificación. La comparación con un extractor por reglas que aplica la rúbrica sin modelo de lenguaje (sección 5.8) dimensiona ese efecto. Medir el aporte del modelo de lenguaje en los mensajes que se apartan de la rúbrica requiere un corpus independiente de ella, que se propone como trabajo futuro (Capítulo 7).

Las demás amenazas se organizan según la tipología de Shadish et al. (2002).

Validez interna. El Escenario A lo ejecuta una sola persona: su velocidad y su criterio determinan los resultados del escenario manual, que no representan a «los procesos manuales» en general. El orden aleatorio y las sesiones acotadas mitigan los efectos de fatiga y de aprendizaje, pero no los eliminan. En el Escenario B, los errores de configuración se controlan congelando versiones antes de la ejecución, y la variabilidad del modelo de lenguaje se mide con las tres corridas. La confiabilidad del ground truth depende de la rúbrica con la que se generó: la medida con un anotador externo, prevista en la sección 3.5, no se realizó, por lo que esa confiabilidad no está cuantificada. Las correcciones del sistema posteriores a las corridas piloto (sección 5.1) se hicieron conociendo qué casos del corpus fallaban, y las corridas definitivas se ejecutan sobre el mismo corpus. Aunque las correcciones consistieron en reproducir la rúbrica cerrada antes del experimento, sin ajustes caso por caso, la evaluación definitiva no es independiente de esa observación, y eso puede favorecer al sistema. Por último, la decisión de repetir la ejecución del Escenario B descartada por la credencial vencida de Gmail (sección 5.1) se tomó después de observar sus errores; su resultado se informa junto con el de la ejecución válida.

Validez de constructo. El tiempo de respuesta mide procesamiento y no espera en cola, lo que subestima la ventaja del sistema en condiciones reales. El ground truth fue construido por el equipo; el congelamiento, el acuerdo con un anotador externo y la evaluación ciega acotan el sesgo, pero no lo eliminan. H3 mide la conformidad con la regla de scoring, no su valor comercial. H2 y H3 no son independientes, porque la completitud se calcula a partir de la extracción. Urgencia e intención se evalúan con la misma escala que el prompt del sistema. La circularidad entre el corpus, la rúbrica y el sistema se trató al comienzo de esta sección. Por último, el procedimiento del Escenario A —leer cada mensaje, aplicar la rúbrica y calcular el score a mano— es una versión estandarizada de la gestión manual y no la práctica habitual de un operador, que prioriza por criterio propio y sin calcular un puntaje; el tiempo y la precisión del escenario manual corresponden a ese procedimiento.

Validez de conclusión estadística. Con 90 casos pareados, el estudio detecta diferencias entre escenarios desde 13 a 18 puntos porcentuales; diferencias menores pueden pasar inadvertidas. Los subgrupos por categoría y el de duplicados (n = 10) son demasiado pequeños para conclusiones inferenciales. El ajuste por comparaciones múltiples se aplica solo a los tres contrastes confirmatorios.

Validez externa. Los resultados corresponden a un corpus sintético, a una versión y fecha determinadas del modelo de lenguaje y a un único evaluador manual. No son transferibles a tráfico real, a otros modelos ni a otros operadores sin una nueva evaluación.

Estas limitaciones no invalidan el diseño, pero acotan el alcance de las conclusiones: el estudio puede establecer si el prototipo alcanza sus criterios de aceptación sobre un corpus controlado y estimar la magnitud de su ventaja sobre un procesamiento manual equivalente, pero no su impacto comercial en una inmobiliaria real.
