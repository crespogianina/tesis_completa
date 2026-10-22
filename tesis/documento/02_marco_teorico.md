# Capítulo 2. Marco teórico

## 2.1 Sistemas de información y transformación digital

Un sistema de información se define como un conjunto integrado de componentes tecnológicos, humanos y procedimentales orientados a la recolección, almacenamiento, procesamiento y distribución de datos con el objetivo de apoyar la toma de decisiones organizacionales (Laudon & Laudon, 2020). En los entornos digitales contemporáneos, estos sistemas han evolucionado hacia estructuras capaces de gestionar información proveniente de múltiples fuentes, incluyendo datos no estructurados.

Desde una perspectiva funcional, los sistemas de información pueden comprenderse a partir de un modelo basado en entradas, procesamiento y salidas. Sin embargo, en contextos actuales caracterizados por la heterogeneidad de los datos y la multiplicidad de canales digitales, este modelo adquiere mayor complejidad, requiriendo mecanismos avanzados de integración y transformación de la información.

En el marco de la presente investigación, el sistema propuesto se conceptualiza como un sistema de información automatizado orientado a la gestión de leads inmobiliarios. En este modelo, los leads generados a partir de múltiples canales digitales constituyen la entrada del sistema, mientras que los procesos de orquestación permiten su transformación, validación y clasificación. Las salidas se materializan en registros estructurados, notificaciones y acciones automatizadas destinadas a la gestión comercial.

## 2.2 Gestión de leads y marketing digital

En el contexto del marketing digital, un lead se define como un individuo que ha manifestado interés en un producto o servicio mediante la interacción con un canal digital o la provisión de datos de contacto (Chaffey & Ellis-Chadwick, 2019). Este concepto forma parte del ciclo de vida del cliente potencial, el cual comprende etapas que incluyen la captación, cualificación, seguimiento y conversión.

La eficiencia de este proceso depende en gran medida de la capacidad de las organizaciones para gestionar adecuadamente la información en cada etapa, particularmente en términos de velocidad de respuesta, calidad de los datos y correcta priorización de oportunidades. En ausencia de mecanismos automatizados, estos procesos dependen en gran medida de la intervención manual, lo que genera ineficiencias operativas.

En el sector inmobiliario, la gestión de leads presenta una complejidad adicional debido a la coexistencia de datos estructurados —provenientes de formularios— y datos no estructurados —originados en canales conversacionales como mensajería instantánea o redes sociales—. Esta heterogeneidad introduce la necesidad de incorporar mecanismos capaces de interpretar, estructurar y normalizar información no organizada para su posterior procesamiento.

## 2.3 Automatización de procesos de negocio

La automatización de procesos de negocio (Business Process Automation, BPA) se refiere a la utilización de tecnologías para ejecutar procesos organizacionales de manera automática, reduciendo la intervención humana en tareas repetitivas y mejorando la eficiencia operativa (Weske, 2019). A diferencia de la simple digitalización, la BPA implica el rediseño de los flujos de trabajo mediante la incorporación de reglas de negocio, integración de sistemas y coordinación de tareas.

Weske (2019) distingue distintos niveles de automatización, desde la automatización de tareas individuales hasta la automatización de procesos completos. En el presente trabajo, el sistema propuesto se ubica en este último nivel, ya que integra de manera end-to-end la gestión de leads desde su recepción hasta su clasificación y seguimiento.

En la práctica contemporánea, la BPA se implementa mediante plataformas de integración como iPaaS y herramientas low-code/no-code, que permiten conectar sistemas heterogéneos sin desarrollos complejos. En este contexto, herramientas como n8n permiten construir flujos de trabajo automatizados mediante nodos, facilitando la integración con múltiples servicios y la implementación de lógica personalizada dentro del sistema.

## 2.4 Orquestación de flujos de trabajo

La orquestación de flujos de trabajo constituye un enfoque de integración en el cual un componente central coordina la ejecución de múltiples servicios dentro de un proceso automatizado, gestionando el flujo de datos, la lógica de negocio y el manejo de errores.

A diferencia de la coreografía de servicios, en la cual la lógica se distribuye entre los distintos componentes, la orquestación introduce un punto central de control que permite supervisar el estado del proceso, gestionar dependencias y garantizar la consistencia del flujo de información. Esta característica resulta especialmente relevante en sistemas donde la trazabilidad y el control de errores son requisitos críticos.

En el sistema propuesto, la orquestación permite coordinar la recepción de leads, su procesamiento mediante inteligencia artificial, la validación de datos y la ejecución de acciones de seguimiento. Este enfoque facilita la integración de datos estructurados y no estructurados dentro de un mismo flujo de procesamiento, incorporando además mecanismos de reintento y manejo de fallos.

## 2.5 Inteligencia artificial y procesamiento de lenguaje natural

La inteligencia artificial se define como el campo que desarrolla sistemas capaces de realizar tareas que requieren inteligencia humana, tales como el razonamiento y la toma de decisiones (Russell & Norvig, 2021). Dentro de este campo, el procesamiento de lenguaje natural (NLP) se orienta al análisis, comprensión y generación de lenguaje humano.

El avance reciente de los modelos de lenguaje de gran escala (LLM) ha permitido mejorar significativamente la capacidad de los sistemas para procesar texto libre, facilitando tareas como la extracción de información, clasificación y generación de contenido (Brown et al., 2020). Estos modelos permiten abordar problemas complejos sin necesidad de entrenamiento específico por dominio, mediante técnicas de aprendizaje en contexto.

En el presente trabajo se utiliza la API de Google Gemini como componente de NLP. Este modelo pertenece a la familia de LLMs multimodales desarrollada por Google DeepMind y ofrece capacidades avanzadas de comprensión y generación de texto en español, lo que resulta especialmente relevante para el procesamiento de mensajes de leads en contexto inmobiliario argentino. La integración se realiza mediante llamadas a la API REST con prompts estructurados que solicitan respuestas en formato JSON, permitiendo la extracción controlada de entidades como nombre, presupuesto, zona de interés, urgencia e intención de compra (Google, 2025).

No obstante, la literatura señala limitaciones asociadas a estos modelos, como la generación de información incorrecta o sesgada —fenómeno conocido como alucinación—, lo que requiere la incorporación de mecanismos de validación complementarios en sistemas críticos (Jurafsky & Martin, 2023). Asimismo, cabe distinguir entre la tarea de generación de texto —para la que los LLM han sido principalmente entrenados— y la tarea de extracción de información (Information Extraction, IE), que implica identificar y estructurar entidades específicas desde texto no supervisado.

Los LLM abordan esta última tarea mediante aprendizaje en contexto (in-context learning), con resultados variables según la complejidad del esquema de extracción, la ambigüedad del texto fuente y la variedad lingüística del idioma de entrada (Brown et al., 2020). En el contexto del presente sistema, donde los mensajes están redactados en español rioplatense con frecuentes coloquialismos, abreviaturas y errores ortográficos, esta variabilidad lingüística constituye un factor de riesgo adicional que los mecanismos de validación definidos en la Sección 4.6 buscan mitigar. En particular, un fenómeno relevante para el presente sistema es la variabilidad de salidas: ante un mismo mensaje de entrada, un LLM puede producir respuestas con diferencias en el contenido extraído o en los valores asignados a variables como urgencia e intención, dependiendo de la versión del modelo, la temperatura configurada y la formulación exacta del prompt.

Esta variabilidad afecta directamente la reproducibilidad del scoring. Para mitigar este riesgo, el sistema propuesto adopta configuraciones de baja aleatoriedad (temperatura reducida) en las llamadas a la API, utiliza prompts con instrucciones explícitas de formato JSON y establece una estrategia de reintento ante respuestas fuera del esquema esperado, tal como se detalla en la sección 4.4.

## 2.6 Validación y calidad de datos

La calidad de los datos constituye un elemento fundamental en los sistemas de información, dado que influye directamente en la confiabilidad de los procesos de análisis y toma de decisiones. Esta calidad se evalúa a partir de dimensiones como la precisión, la integridad, la consistencia y la actualidad de la información (Redman, 2013).

En sistemas de gestión de leads, la presencia de datos incompletos, inconsistentes o duplicados puede afectar negativamente los procesos de cualificación, scoring y seguimiento. Por ello, resulta necesario implementar mecanismos de validación que garanticen la calidad de la información procesada.

En este trabajo, se adoptan dos niveles de validación complementarios. Por un lado, una validación sintáctica orientada a verificar la estructura de los datos, la presencia de campos obligatorios y el cumplimiento de formatos predefinidos. Por otro lado, una validación semántica que permite analizar la coherencia del contenido mediante técnicas de procesamiento de lenguaje natural. Asimismo, se incorporan mecanismos de detección de duplicados mediante técnicas de comparación de datos, con el objetivo de mejorar la consistencia del sistema.

## 2.7 Modelos de lead scoring

El lead scoring constituye una metodología utilizada en marketing digital y gestión comercial para asignar un valor numérico a cada lead en función de su probabilidad de conversión. Su finalidad consiste en priorizar aquellas oportunidades con mayor potencial, optimizando la asignación de recursos comerciales y mejorando la eficiencia del proceso de gestión.

La literatura especializada distingue, en términos generales, dos enfoques principales. Por un lado, se encuentran los modelos basados en reglas, en los cuales los criterios y ponderaciones son definidos manualmente por expertos del dominio, lo que les otorga un alto grado de interpretabilidad. Por otro lado, se encuentran los modelos basados en aprendizaje automático, que aprenden los pesos de las variables a partir de datos históricos de conversión y suelen ofrecer una mayor capacidad predictiva. Sin embargo, estos últimos requieren volúmenes suficientes de datos etiquetados y presentan menores niveles de explicabilidad.

En el marco de la presente investigación, se adopta un modelo de lead scoring basado en reglas. Esta decisión se fundamenta, en primer lugar, en la ausencia de datos históricos de conversión suficientemente estructurados para entrenar un modelo supervisado y, en segundo lugar, en la necesidad de mantener transparencia en el proceso de clasificación, de modo que los criterios utilizados puedan ser comprendidos y auditados por los usuarios del sistema.

El modelo propuesto se formaliza mediante una función de ponderación lineal expresada de la siguiente manera:

Score = (0,40 × intención) + (0,30 × urgencia) + (0,30 × completitud) Cada una de estas variables se normaliza en un rango de 0 a 1, de modo que el resultado final también quede acotado dentro de ese intervalo.

La variable intención representa el nivel de interés comercial explícito detectado en el lead; la variable urgencia refleja la proximidad temporal o la necesidad manifiesta de la operación; y la variable completitud expresa el grado en que el lead aporta información relevante para su procesamiento y seguimiento.

La asignación de estas ponderaciones responde a un criterio de relevancia operativa consensuado en la literatura de ventas consultivas. Autores como Chaffey y Ellis-Chadwick (2019) destacan que la intención de compra explícita constituye el predictor más fuerte de conversión en entornos digitales, lo que justifica su mayor peso relativo (0,40). La urgencia y la completitud reciben pesos iguales (0,30 cada una) por actuar como variables complementarias que refinan la priorización sin determinarla de manera independiente. Al tratarse de una fase de Producto Mínimo Viable (MVP), esta distribución fue definida mediante un enfoque heurístico basado en el análisis de mejores prácticas del sector inmobiliario documentadas en fuentes especializadas, prescindiendo en esta etapa de validaciones con informantes clave. El detalle metodológico de este análisis heurístico se encuentra documentado en el Anexo A del presente trabajo.

A partir del valor obtenido, el sistema clasifica los leads en tres niveles de prioridad. Se considera prioridad alta cuando el score es mayor o igual a 0,70; prioridad media cuando el score se sitúa entre 0,40 y 0,69; y prioridad baja cuando el score es inferior a 0,40.

Si bien la literatura reciente señala que los modelos basados exclusivamente en reglas presentan limitaciones en términos de adaptabilidad frente a cambios en el comportamiento del usuario o en las condiciones del mercado, su utilización en este estudio se justifica por su simplicidad, interpretabilidad y adecuación al contexto experimental en el que se desarrolla la investigación. Los umbrales de clasificación definidos (≥0,70 para alta prioridad, 0,40–0,69 para media y <0,40 para baja) reflejan una distribución heurística que busca que la categoría de alta prioridad concentre leads con intención explícita alta y datos suficientes para el seguimiento inmediato, mientras que la categoría baja agrupa aquellos cuya información es insuficiente para iniciar acciones comerciales sin intervención humana adicional. La calibración empírica de estos umbrales a partir de datos históricos de conversión real queda propuesta como trabajo futuro en el Capítulo 7.

## 2.8 Arquitectura orientada a eventos

La arquitectura orientada a eventos (Event-Driven Architecture, EDA) es un paradigma en el cual los componentes del sistema se comunican mediante la generación y procesamiento de eventos. Este enfoque permite un alto grado de desacoplamiento entre componentes, favoreciendo la escalabilidad y la resiliencia del sistema.

Es importante aclarar que el sistema desarrollado no implementa una EDA pura, sino un modelo híbrido que combina disparadores basados en eventos con una lógica de control centralizada a través de n8n. Esta decisión de diseño se fundamenta en la necesidad de garantizar trazabilidad, control del flujo de ejecución y facilidad de implementación en entornos de desarrollo con recursos limitados. En consecuencia, los beneficios propios de una EDA estricta —como el procesamiento completamente asíncrono mediante colas de mensajes— son parcialmente reemplazados por la gestión centralizada que ofrece el motor de orquestación.

En el sistema desarrollado, cada lead recibido genera un evento que desencadena una serie de procesos automatizados. Asimismo, los cambios de estado del lead producen nuevos eventos que activan distintos workflows, permitiendo gestionar el ciclo de vida de manera asíncrona e independiente.

## 2.9 Persistencia de datos y sistemas relacionales

La persistencia de datos permite almacenar información de manera duradera, garantizando su disponibilidad, integridad y trazabilidad a lo largo del tiempo. En este trabajo se utiliza un sistema de gestión de bases de datos relacional basado en PostgreSQL, seleccionado por su robustez y su capacidad para manejar tanto datos estructurados como semi-estructurados.

El modelo de datos se organiza en entidades como Customer, Lead, LeadEvent y LeadInteraction. Esta estructura permite diferenciar la identidad del cliente de las oportunidades comerciales y de las interacciones generadas en distintos canales, facilitando el análisis del comportamiento y la trazabilidad del sistema.

Asimismo, el registro de eventos asociados al ciclo de vida de cada lead permite reconstruir la secuencia de acciones realizadas, contribuyendo a la auditabilidad del sistema y a la transparencia en la toma de decisiones automatizadas.

## 2.10 Estado del arte y trabajos relacionados

La transformación digital de los procesos comerciales ha impulsado el desarrollo de soluciones orientadas a optimizar la captación, gestión y conversión de clientes potenciales. En particular, las áreas de ventas y marketing han incorporado herramientas de automatización e inteligencia artificial con el objetivo de reducir tiempos operativos, mejorar la priorización de oportunidades comerciales y aumentar la eficiencia en la gestión de prospectos (Davenport & Ronanki, 2018; Chaffey & Ellis-Chadwick, 2019).

En el contexto latinoamericano, investigaciones realizadas en el marco de la transformación digital de PyMEs en países como México, Colombia y Argentina han identificado patrones similares de fragmentación en la gestión de leads y ausencia de herramientas de calificación automática (CEPAL, 2022). Esta fuerte dependencia de canales informales y la falta de mecanismos de priorización automática validan la relevancia regional del problema abordado.

En este contexto, los sistemas de Customer Relationship Management (CRM) evolucionaron desde plataformas centradas en el almacenamiento de información hacia soluciones que incorporan automatización de tareas, seguimiento comercial y herramientas analíticas. Plataformas como Salesforce integran funcionalidades de lead scoring predictivo, automatización de campañas y seguimiento automatizado. Sin embargo, su implementación suele implicar costos elevados, mayor complejidad técnica y una estructura organizacional más madura, lo que limita su adopción en pequeñas y medianas empresas.

De manera similar, HubSpot ofrece automatización de marketing, lead nurturing y seguimiento comercial. No obstante, gran parte de sus flujos están diseñados sobre información estructurada proveniente de formularios digitales, presentando limitaciones cuando el origen de los datos proviene de mensajes conversacionales o textos ambiguos generados en canales como redes sociales o mensajería instantánea.

Paralelamente, el crecimiento de plataformas low-code y no-code amplió las posibilidades de automatización mediante herramientas de integración como Zapier, Make y n8n. Estas soluciones permiten conectar múltiples servicios mediante workflows configurables y reducen las barreras técnicas de implementación. Sin embargo, su enfoque principal se orienta a automatización generalista y no incorporan de forma nativa mecanismos especializados de análisis semántico o clasificación de leads.

Diversas investigaciones han explorado la aplicación de técnicas de machine learning y analítica predictiva en procesos comerciales orientados a mejorar la priorización de oportunidades de venta. Estos enfoques suelen mejorar la precisión en la segmentación y priorización comercial; sin embargo, requieren grandes volúmenes de datos históricos estructurados, condiciones que muchas PyMEs no poseen (Davenport & Harris, 2017; Kumar et al., 2020).

Más recientemente, los modelos de lenguaje de gran escala han ampliado las capacidades de procesamiento de información no estructurada. Sin embargo, la literatura aún presenta escasos estudios que integren simultáneamente automatización de workflows, procesamiento semántico, trazabilidad operativa y seguimiento automatizado dentro del sector inmobiliario, y particularmente en el contexto de PyMEs latinoamericanas (Jurafsky & Martin, 2023).

Cabe señalar que la literatura específica sobre extracción de información mediante LLM en variedades del español latinoamericano es aún escasa. Si bien trabajos como el de Brown et al. (2020) demuestran capacidades multilingües de los modelos de lenguaje de gran escala, la performance en español coloquial —caracterizado por alto uso de préstamos del inglés, abreviaturas de mensajería y variación dialectal regional— no ha sido sistemáticamente documentada en el contexto de sistemas de gestión comercial. Esta ausencia en el estado del arte refuerza la pertinencia de la evaluación experimental propuesta en el presente trabajo, cuyo componente de casos ambiguos y desestructurados (Sección 3.4) apunta precisamente a caracterizar el comportamiento del modelo ante esas condiciones de entrada.

Con el propósito de sintetizar las capacidades funcionales de las soluciones analizadas, la Tabla 1 presenta una comparación de los principales enfoques identificados.

**Tabla 1**

_Comparación de soluciones existentes para gestión automatizada de leads_

| Solución | Automatización | IA/NLP | Texto no estructurado | Lead scoring | Seguimiento autom. | Trazabilidad | Bajo costo | Orientada a PyMEs |
|---|---|---|---|---|---|---|---|---|
| Salesforce | Sí | Parcial | No | Sí | Sí | Sí | No | No |
| HubSpot | Sí | Parcial | No | Sí | Sí | Sí | No | Parcial |
| Zapier | Sí | No | No | No | Parcial | Limitada | Parcial | Sí |
| Make | Sí | No | No | No | Parcial | Limitada | Parcial | Sí |
| n8n | Sí | Integrable | Integrable | Configurable | Sí | Configurable | Sí | Sí |
| Propuesta actual | Sí | Sí | Sí | Sí | Sí | Sí | Sí | Sí |

_Nota. La comparación se realizó considerando funcionalidades disponibles según documentación oficial de cada plataforma y literatura académica revisada._

La comparación evidencia que las soluciones existentes suelen resolver dimensiones específicas del problema de manera aislada. A partir de este análisis se identifica una brecha en soluciones orientadas específicamente a pequeñas y medianas inmobiliarias que integren automatización de flujos, procesamiento de lenguaje natural, clasificación de leads, trazabilidad operativa y seguimiento automatizado dentro de una arquitectura económicamente accesible. Esta brecha es especialmente pronunciada en el contexto de PyMEs inmobiliarias latinoamericanas, donde las soluciones corporativas resultan inaccesibles y los enfoques generalistas son insuficientes.
