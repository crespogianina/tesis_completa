# Capítulo 2. Marco teórico

## 2.1 Sistemas de información y transformación digital

Un sistema de información es un conjunto integrado de componentes tecnológicos, humanos y procedimentales que recolecta, almacena, procesa y distribuye datos para apoyar la toma de decisiones en una organización (Laudon y Laudon, 2020). En los entornos digitales actuales, estos sistemas deben gestionar información que proviene de múltiples fuentes, incluidos datos no estructurados como el texto libre de un mensaje.

Desde una perspectiva funcional, un sistema de información puede describirse como un modelo de entradas, procesamiento y salidas. Cuando las entradas llegan por canales heterogéneos y en formatos distintos, ese modelo requiere mecanismos adicionales de integración y de transformación de la información antes de que pueda procesarse.

En este trabajo, el sistema propuesto se concibe como un sistema de información automatizado para la gestión de leads inmobiliarios. Los leads que llegan por distintos canales digitales constituyen las entradas; los procesos de orquestación los validan, transforman y clasifican; y las salidas son registros estructurados, notificaciones al equipo comercial y acciones de seguimiento.

## 2.2 Gestión de leads y marketing digital

En marketing digital, un lead es una persona que manifestó interés en un producto o servicio al interactuar con un canal digital o al proporcionar sus datos de contacto (Chaffey y Ellis-Chadwick, 2019). El concepto forma parte del ciclo de vida del cliente potencial, que comprende la captación, la cualificación, el seguimiento y la conversión.

La eficiencia de ese ciclo depende de la capacidad de la organización para gestionar la información en cada etapa: responder con rapidez, mantener datos de calidad y priorizar correctamente las oportunidades. Cuando no hay mecanismos automatizados, esas tareas recaen en la intervención manual, con tiempos de respuesta que dependen de la disponibilidad del personal.

En el sector inmobiliario, la gestión de leads es más compleja porque conviven datos estructurados —los campos de un formulario— y datos no estructurados —los mensajes de canales conversacionales como la mensajería instantánea—. Esta heterogeneidad exige mecanismos capaces de interpretar, estructurar y normalizar la información antes de procesarla.

## 2.3 Automatización de procesos de negocio

La automatización de procesos de negocio (Business Process Automation, BPA) consiste en utilizar tecnología para ejecutar procesos organizacionales de manera automática, reduciendo la intervención humana en tareas repetitivas (Weske, 2019). A diferencia de la simple digitalización, la BPA implica rediseñar los flujos de trabajo e incorporar reglas de negocio, integración entre sistemas y coordinación de tareas.

Weske (2019) distingue niveles de automatización que van desde tareas individuales hasta procesos completos. El sistema propuesto se ubica en este último nivel, porque automatiza la gestión del lead desde su recepción hasta su clasificación y seguimiento.

En la práctica, la BPA se implementa con frecuencia mediante plataformas de integración y herramientas de desarrollo de bajo código (low-code), que permiten conectar sistemas heterogéneos con menos programación que un desarrollo tradicional. La literatura identifica en estas plataformas un habilitador de la transformación digital para organizaciones con recursos técnicos limitados, aunque también advierte sobre la dependencia del proveedor que pueden generar (Sanchis et al., 2020). n8n pertenece a esta categoría: construye flujos de trabajo mediante nodos y permite incorporar código propio cuando la lógica lo requiere (n8n GmbH, 2025).

## 2.4 Orquestación de flujos de trabajo

Cuando un proceso involucra varios servicios, existen dos formas de coordinarlos. En la orquestación, un componente central conoce el proceso completo, invoca a cada servicio en el orden establecido y controla el flujo de datos y el manejo de errores. En la coreografía, en cambio, no existe un coordinador: cada servicio conoce su parte y reacciona a los mensajes de los demás (Peltz, 2003).

La orquestación concentra el control en un punto, lo que facilita supervisar el estado de cada ejecución, gestionar dependencias y registrar qué ocurrió en cada paso. Su contrapartida es que ese punto central se convierte en una dependencia de todo el proceso. Por eso resulta adecuada cuando la trazabilidad y el control de errores son requisitos prioritarios, y menos adecuada cuando se necesita que muchos servicios evolucionen de forma independiente (Peltz, 2003).

En el sistema propuesto, n8n cumple el papel de orquestador: coordina la recepción de los leads, su procesamiento con el modelo de lenguaje, la validación de los datos y las acciones de seguimiento, e incorpora reintentos y manejo de fallos en cada etapa (Capítulo 4).

## 2.5 Inteligencia artificial y procesamiento de lenguaje natural

La inteligencia artificial es el campo que desarrolla sistemas capaces de realizar tareas que requieren inteligencia humana, como el razonamiento o la toma de decisiones (Russell y Norvig, 2021). Dentro de ese campo, el procesamiento de lenguaje natural (natural language processing, NLP) se ocupa del análisis, la comprensión y la generación del lenguaje humano.

Los modelos de lenguaje de gran escala (large language models, LLM) ampliaron la capacidad de los sistemas para procesar texto libre. A diferencia de los enfoques anteriores, pueden resolver tareas de clasificación o de extracción a partir de instrucciones y de unos pocos ejemplos incluidos en la consulta, sin un entrenamiento específico para cada dominio, una capacidad que se conoce como aprendizaje en contexto (in-context learning) (Brown et al., 2020).

La tarea que interesa en este trabajo no es la generación de texto, sino la extracción de información: identificar en un mensaje entidades concretas —un nombre, una zona, un presupuesto— y devolverlas en una estructura predefinida. Una revisión reciente de la literatura sobre extracción de información con LLM muestra que estos modelos alcanzan resultados competitivos en esa tarea, pero que su desempeño varía según la complejidad del esquema de extracción, la ambigüedad del texto y el idioma, y que la mayor parte de la evidencia proviene de textos en inglés (Xu et al., 2024).

El desempeño de un extractor suele expresarse con la precisión —la proporción de valores extraídos que son correctos—, la exhaustividad —la proporción de valores presentes en el texto que el sistema recupera— y su media armónica, la medida F1 (Manning et al., 2008). Estas medidas están pensadas para tareas en las que la cantidad de entidades varía de un texto a otro. En este trabajo, en cambio, cada mensaje tiene un conjunto fijo de seis campos, y cada campo tiene un único valor de referencia, que puede ser la ausencia del dato. Por eso se usa la proporción de campos correctos (Capítulo 3, sección 3.4): un valor inventado donde el dato no está y un valor omitido donde sí está cuentan igual como errores, de modo que la medida penaliza tanto la alucinación como la omisión.

En este trabajo se utilizan dos configuraciones: la API de Google Gemini (Google, 2025) y un modelo abierto de menor tamaño, qwen2.5:7b, ejecutado de forma local (Yang et al., 2024). El sistema envía cada mensaje con instrucciones que piden una respuesta en formato JSON con los campos a extraer; los modelos, sus versiones y la configuración utilizada se detallan en la sección 4.4.

El uso de LLM en un sistema que toma decisiones automáticas presenta dos riesgos que deben gestionarse. El primero es la alucinación: el modelo puede producir contenido que no está respaldado por la entrada, por ejemplo, completar un presupuesto que el cliente no mencionó (Ji et al., 2023). El segundo es la variabilidad de las salidas: ante una misma entrada, el modelo puede devolver respuestas distintas en ejecuciones sucesivas. Un estudio sobre generación de código mostró que reducir la temperatura a cero disminuye esa variabilidad, pero no la elimina (Ouyang et al., 2025). Para el sistema propuesto, esto significa que la urgencia o la intención asignadas a un mismo mensaje pueden cambiar entre ejecuciones y, con ellas, la prioridad del lead.

Ambos riesgos se acentúan con mensajes redactados en español rioplatense informal, con abreviaturas, coloquialismos y errores ortográficos, un tipo de texto poco representado en la evidencia disponible. Los estudios recientes sobre variedades del español lo confirman. Mayor-Rocher et al. (2025) evaluaron nueve modelos de lenguaje con una prueba de opción múltiple sobre siete variedades del español: el español peninsular fue la variedad mejor identificada por todos los modelos, y solo uno de ellos reconoció la variabilidad de la lengua. En el español rioplatense, Pérez et al. (2025) compararon modelos de lenguaje generativos, usados mediante instrucciones, con un clasificador BERT entrenado para la tarea de detectar discurso de odio: los modelos generativos obtuvieron menor precisión que el clasificador entrenado, aunque resultaron sensibles a casos muy matizados. Ambos trabajos sugieren que el desempeño de un modelo de lenguaje en textos rioplatenses no puede darse por supuesto a partir de su desempeño en otras variedades. El sistema los mitiga con instrucciones que prohíben inventar datos ausentes, una temperatura baja, la validación de cada respuesta y una estrategia de reintento (sección 4.4). Ninguna de esas medidas elimina el riesgo, por lo que el experimento mide la variabilidad del sistema en lugar de suponerla (Capítulo 3, sección 3.9).

## 2.6 Validación y calidad de datos

La calidad de los datos determina la confiabilidad de los procesos que los utilizan. Se la evalúa a partir de dimensiones como la exactitud, la completitud, la consistencia y la actualidad (Redman, 2013). Wang y Strong (1996) mostraron que, para quienes usan los datos, la calidad no se reduce a la exactitud: también importan que los datos sean completos, pertinentes para la tarea y fáciles de interpretar.

En un sistema de gestión de leads, los datos incompletos, inconsistentes o duplicados afectan directamente la cualificación, el scoring y el seguimiento: un lead sin medio de contacto no puede seguirse, y un lead duplicado recibe dos seguimientos. Por eso el sistema propuesto valida los datos en dos momentos. Al ingresar, verifica la presencia de los campos mínimos y el formato de los datos de contacto. Después de la extracción, verifica que la respuesta del modelo de lenguaje respete la estructura y los valores admitidos para cada campo.

La detección de duplicados es un problema clásico de la gestión de datos. Los registros que corresponden a una misma entidad rara vez son idénticos: difieren en el formato de un teléfono, en una tilde o en la redacción. Por eso las técnicas de detección combinan la normalización de los campos con criterios de comparación que van desde la coincidencia exacta hasta medidas de similitud (Elmagarmid et al., 2007). El sistema propuesto normaliza la identidad del contacto y el texto del mensaje antes de compararlos; su alcance y sus límites se describen en la sección 4.6.

## 2.7 Modelos de lead scoring

El lead scoring asigna a cada lead un valor numérico que expresa su potencial comercial, con el fin de priorizar las oportunidades y asignar mejor el tiempo del equipo de ventas. Una revisión sistemática de 44 estudios distingue dos familias de modelos (Wu et al., 2024). Los modelos tradicionales asignan puntajes según criterios definidos por quienes conocen el negocio, lo que los hace interpretables y fáciles de implementar. Los modelos predictivos aprenden esos criterios a partir de datos históricos de conversión mediante técnicas de minería de datos y aprendizaje automático. La misma revisión concluye que los modelos predictivos tienden a mostrar un mayor impacto en el desempeño comercial, a cambio de un costo de implementación más alto.

Ese costo incluye un requisito que muchas organizaciones pequeñas no cumplen: un historial suficiente de leads con su resultado comercial registrado. Los estudios experimentales con modelos predictivos se apoyan en ese tipo de historial para entrenar los clasificadores (Nygård y Mezei, 2020).

Este trabajo adopta un modelo basado en reglas por dos razones. La primera es que no se dispone de datos históricos de conversión para entrenar un modelo predictivo. La segunda es la transparencia: los criterios de un modelo por reglas pueden ser comprendidos y cuestionados por quienes trabajan con los leads, lo que no ocurre con la misma facilidad en un modelo aprendido.

El modelo se formaliza como una función de ponderación lineal:

**Score = 0,40 × intención + 0,30 × urgencia + 0,30 × completitud**

Las tres variables toman valores entre 0 y 1, de modo que el score también queda acotado en ese intervalo. La intención representa el interés comercial explícito del lead; la urgencia, la proximidad temporal de la operación; y la completitud, la proporción de datos de contacto e interés que el lead aporta para su seguimiento.

Los pesos (0,40; 0,30; 0,30) y los umbrales de prioridad son parámetros de inicialización definidos por el equipo, no valores derivados de evidencia empírica. El mayor peso de la intención refleja el criterio de que una consulta con intención explícita justifica la atención inmediata, aun con datos incompletos; la urgencia y la completitud reciben pesos iguales porque refinan la priorización sin determinarla por sí solas. En la definición de los pesos se utilizó, como orientación auxiliar, una consulta a un modelo de lenguaje; ese procedimiento y sus limitaciones se documentan en el Anexo A. Como la misma familia de modelos asigna después la urgencia y la intención en el sistema, los resultados de clasificación no se interpretan como una validación de los pesos (Capítulo 3, sección 3.5).

Con el score calculado, el sistema asigna tres niveles de prioridad: alta, cuando el score es mayor o igual a 0,70; media, cuando se ubica entre 0,40 y 0,69; y baja, cuando es menor a 0,40. Con estos umbrales, la prioridad alta exige combinar una intención explícita con datos suficientes para iniciar el seguimiento, y la prioridad baja agrupa los leads cuya información no alcanza para una acción comercial sin intervención humana. Con estos pesos y umbrales, la prioridad que resulta de cada combinación de componentes refleja ese criterio. Un lead con intención 0,1 nunca alcanza la prioridad alta, cualesquiera sean su urgencia y su completitud, y uno con intención 1,0 nunca queda en prioridad baja. Con intención 1,0 y urgencia 1,0, la prioridad es alta aunque no haya ningún dato de contacto o de interés registrado; con intención 1,0 y sin indicios de urgencia, la prioridad alta exige los seis datos de completitud. Con intención 0,4, la prioridad alta solo se alcanza con urgencia 1,0 y al menos cinco de los seis datos. Así, la intención explícita es condición casi necesaria para la prioridad alta, y la urgencia y la completitud deciden los casos intermedios. La calibración de los pesos y de los umbrales con datos de conversión reales se propone como trabajo futuro (Capítulo 7).

## 2.8 Arquitectura orientada a eventos

En una arquitectura orientada a eventos (event-driven architecture, EDA), los componentes no se invocan entre sí de forma directa: publican eventos —registros de que algo ocurrió— y otros componentes reaccionan a ellos, por lo general de forma asíncrona y a través de un intermediario como una cola de mensajes (Etzion y Niblett, 2010). Este desacoplamiento permite agregar, modificar o escalar componentes de manera independiente, y es la diferencia principal con la orquestación descrita en la sección 2.4.

El sistema desarrollado no implementa una EDA pura, sino un modelo híbrido. Toma de la EDA dos elementos: el procesamiento comienza con un evento externo —la llegada de una consulta al webhook de ingesta— y cada cambio en la vida de un lead se registra como un evento en la base de datos, lo que permite reconstruir su historia completa. Pero la coordinación entre etapas no se hace mediante eventos publicados en una cola, sino mediante llamadas directas que n8n encadena de forma centralizada.

Esta decisión prioriza la trazabilidad, el control del flujo y la posibilidad de ejecutar el sistema con pocos recursos. A cambio, el sistema resigna las propiedades que caracterizan a una EDA estricta: el procesamiento completamente asíncrono y la posibilidad de escalar cada etapa por separado. Solo una parte del procesamiento es asíncrona: los seguimientos programados, que un workflow ejecuta periódicamente, y la cola de mensajes de WhatsApp (Capítulo 4).

## 2.9 Persistencia de datos y sistemas relacionales

La persistencia es la capacidad de un sistema de conservar sus datos de forma duradera, más allá de cada ejecución. El modelo relacional organiza los datos en tablas vinculadas por claves y separa la representación lógica de los datos de su almacenamiento físico (Codd, 1970). La normalización de esas tablas reduce la redundancia y evita que una misma información quede registrada de forma inconsistente en distintos lugares (Elmasri y Navathe, 2016).

Este trabajo utiliza PostgreSQL, un sistema de gestión de bases de datos relacional de código abierto que, además del modelo relacional, admite tipos de datos semiestructurados como JSON (PostgreSQL Global Development Group, 2025). El modelo de datos separa la identidad de cada persona (`customers`), cada oportunidad comercial (`leads`), el mensaje original sin procesar (`lead_interactions`) y el historial de eventos de cada lead (`lead_events`). Esta separación permite que una misma persona tenga varias consultas y conserva el dato original junto al procesado, lo que hace posible comparar en cualquier momento lo que el cliente escribió con lo que el sistema extrajo (sección 4.2).

El registro de eventos cumple además una función de auditoría: permite reconstruir la secuencia de acciones que el sistema ejecutó sobre cada lead y, por lo tanto, explicar por qué un lead recibió determinada prioridad o determinado seguimiento.

## 2.10 Estado del arte y trabajos relacionados

Las áreas de ventas y marketing incorporaron herramientas de automatización e inteligencia artificial para reducir tiempos operativos y mejorar la priorización de las oportunidades comerciales (Davenport y Ronanki, 2018; Davenport et al., 2020). En América Latina, la digitalización de las empresas avanza, pero enfrenta restricciones estructurales que dificultan la adopción efectiva de tecnologías digitales, en particular en las de menor tamaño (Comisión Económica para América Latina y el Caribe [CEPAL], 2022). Para el caso argentino, Tricoci et al. (2022) proponen un modelo conceptual que caracteriza el proceso de adopción de tecnologías de la información y la comunicación en las pymes a partir de cuatro entornos y sus factores, pensado para un estudio de campo posterior.

Las soluciones disponibles para automatizar la gestión de leads pueden agruparse en dos categorías.

La primera son los sistemas de gestión de la relación con los clientes (customer relationship management, CRM) corporativos. Salesforce ofrece un scoring predictivo que asigna a cada lead un puntaje según su semejanza con los patrones de conversión históricos de la organización (Salesforce, 2022). HubSpot permite construir puntajes con reglas propias y ofrece una asistencia basada en IA que analiza las interacciones de los leads que convirtieron para recomendar ajustes (HubSpot, s.f.). Ambas plataformas resuelven el scoring y el seguimiento, pero con dos condiciones que una PyME no siempre reúne: licencias de las ediciones superiores y, para el scoring predictivo, un historial de conversiones con el cual entrenar el modelo.

La segunda son las plataformas de integración de propósito general, como Zapier, Make y n8n. Permiten conectar servicios mediante flujos configurables y hoy incorporan pasos que invocan modelos de lenguaje para clasificar o extraer información de un texto (Zapier, s.f.; Make, s.f.; n8n GmbH, 2025). Sin embargo, no ofrecen una solución de gestión de leads: la extracción, la validación de la respuesta del modelo, el criterio de scoring, la detección de duplicados y el seguimiento deben diseñarse en cada caso. n8n se diferencia de las otras dos porque puede instalarse en servidores propios sin costo de licencia para uso interno.

En paralelo, la investigación sobre lead scoring se concentra en los modelos predictivos y en su impacto en el desempeño comercial (Wu et al., 2024; Nygård y Mezei, 2020), y la investigación sobre extracción de información con LLM evalúa principalmente textos en inglés (Xu et al., 2024). La evaluación de modelos de lenguaje en las variedades del español es un campo reciente: La Leaderboard, presentada en 2025 como la primera tabla de clasificación abierta de modelos generativos para las lenguas y variedades de España y América Latina, reúne 66 conjuntos de datos y los resultados de 50 modelos (Grandury et al., 2025). Sus tareas son, sin embargo, de propósito general, y el antecedente más cercano en el español rioplatense aborda la clasificación de discurso de odio y no la extracción de información (Pérez et al., 2025). Entre los antecedentes revisados no se encontró un trabajo que combine la extracción con LLM, un scoring interpretable y el seguimiento automatizado para consultas inmobiliarias en español informal, ni uno que mida ese procesamiento contra un procedimiento manual equivalente. Esta observación se limita a la bibliografía revisada y no constituye una revisión sistemática.

La Tabla 1 resume las características de las soluciones analizadas. La propuesta de este trabajo no es una alternativa a n8n, sino una aplicación construida sobre esa plataforma; se la incluye para mostrar qué agrega a lo que la plataforma ofrece por sí sola.

**Tabla 1**

_Características de las soluciones para la gestión automatizada de leads_

| Solución | Categoría | Lead scoring | Extracción de datos de texto libre | Seguimiento automático | Condiciones de adopción |
|---|---|---|---|---|---|
| Salesforce Sales Cloud | CRM corporativo | Predictivo, entrenado con el historial de la organización | Mediante funciones de IA de la plataforma | Incluido | Licencia de ediciones superiores; historial de conversiones |
| HubSpot | CRM corporativo | Por reglas, con asistencia de IA | Mediante funciones de IA de la plataforma | Incluido | Ediciones pagas superiores |
| Zapier y Make | Integración de propósito general | No incluido; se construye | Pasos que invocan modelos de lenguaje | Se construye | Suscripción según volumen de ejecuciones |
| n8n | Integración de propósito general | No incluido; se construye | Nodos de modelos de lenguaje | Se construye | Instalación propia sin costo de licencia para uso interno, o servicio pago |
| MarketFlow (este trabajo) | Aplicación construida sobre n8n | Por reglas, sobre entidades extraídas por el modelo | Extracción con validación y reintento | Incluido, según la prioridad | Instalación propia; costo del uso de la API del modelo |

_Nota._ Características según la documentación pública de cada producto consultada en octubre de 2026 (HubSpot, s.f.; Make, s.f.; n8n GmbH, 2025; Salesforce, 2022; Zapier, s.f.). En el caso de Salesforce, la fuente es la guía de implementación de su versión Winter '23 (2022), la documentación pública más reciente consultada que describe el scoring predictivo; las versiones posteriores del producto pueden diferir en detalles. La fila de MarketFlow describe el diseño del sistema; su desempeño se evalúa en el Capítulo 5. Elaboración propia.

La comparación muestra que las capacidades técnicas necesarias —modelos de lenguaje, automatización, scoring— están disponibles por separado. Lo que falta para una PyME inmobiliaria es su integración en un proceso específico para el sector, accesible en costo y evaluado. El aporte de este trabajo se ubica en ese punto: el diseño de esa integración y la medición de su desempeño, más que la incorporación de una capacidad técnica nueva.
