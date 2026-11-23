# Capítulo 1. Introducción

La transformación digital modificó la manera en que las organizaciones captan, registran y gestionan sus oportunidades comerciales. En el sector inmobiliario, el cambio es particularmente visible porque la búsqueda de propiedades se trasladó a entornos digitales: los potenciales clientes exploran opciones, hacen consultas y dejan sus datos a través de múltiples puntos de contacto.

## 1.1 Contexto del problema

Una inmobiliaria recibe hoy consultas por portales de publicación, campañas en redes sociales, formularios en su sitio web y aplicaciones de mensajería instantánea. Como consecuencia, recibe un flujo continuo de mensajes con niveles muy distintos de calidad informativa: algunos incluyen la intención de compra, la ubicación, el presupuesto y la urgencia; otros son textos breves, ambiguos o incompletos.

La coexistencia de canales genera una tensión operativa. Por un lado, la organización cuenta con más oportunidades de contacto que con los modelos de captación tradicionales; por otro, se vuelve más difícil centralizar la información, eliminar duplicados, priorizar y sostener un seguimiento homogéneo. Cuando estas tareas se realizan de forma manual, los tiempos de respuesta dependen de la disponibilidad del personal, la información se fragmenta y se pierde la capacidad de priorizar con criterios consistentes.

En las organizaciones pequeñas y medianas, la situación se agrava por la ausencia de un sistema de gestión de clientes (CRM) o por el uso de herramientas que no se conectan entre sí. En esos contextos, el lead suele transitar por planillas, mensajes dispersos y registros parciales, y se pierden la trazabilidad y la posibilidad de analizar lo ocurrido. El problema no es solo tecnológico, sino también organizacional: afecta la oportunidad comercial, la calidad del servicio y la posibilidad de sostener el proceso cuando crece el volumen.

Los indicadores de adopción digital confirman la magnitud del cambio. En octubre de 2025, más de 6.000 millones de personas —el 73,2 % de la población mundial— utilizaban internet, y las identidades de usuario activas en redes sociales sumaban el equivalente al 68,7 % de la población (We Are Social y Meltwater, 2025). En América Latina y el Caribe, la digitalización de las empresas avanza, pero enfrenta restricciones estructurales que dificultan la adopción efectiva de tecnologías digitales, en particular en las de menor tamaño (Comisión Económica para América Latina y el Caribe [CEPAL], 2022).

La velocidad de respuesta es un factor crítico en ese escenario. Oldroyd et al. (2011) enviaron una consulta de prueba a través del sitio web de 2.241 empresas estadounidenses y midieron cuánto tardaban en responder: el 37 % respondió dentro de la primera hora, el 23 % no respondió nunca y, entre las que respondieron, la demora promedio fue de 42 horas. Los autores sostienen que los leads digitales tienen una vida útil breve y que la probabilidad de calificar un lead disminuye a medida que se demora el primer contacto. Aunque es un estudio de 2011, publicado en una revista de divulgación empresarial, sigue siendo la medición de campo más citada sobre el tema: las cifras más recientes que circulan provienen, en su mayoría, de informes de empresas del sector que no publican su metodología. En una organización que gestiona las consultas de forma manual, esas demoras se traducen en oportunidades comerciales perdidas.

De este contexto surge la necesidad de mecanismos automatizados que centralicen la información de los distintos canales, mejoren la calidad del procesamiento de los leads, reduzcan el tiempo de respuesta y registren la historia de cada interacción. Esa necesidad es el punto de partida del problema de investigación.

## 1.2 Planteamiento del problema

El problema central es la brecha entre el volumen de leads que una inmobiliaria capta por canales digitales y su capacidad operativa para gestionarlos con rapidez, precisión, consistencia y trazabilidad. La brecha se manifiesta en cuatro dimensiones: la demora en el primer contacto, la ausencia de criterios objetivos para priorizar, la pérdida de información contenida en mensajes no estructurados y la discontinuidad en el seguimiento.

A partir de esta situación, la investigación busca responder la siguiente pregunta: ¿en qué medida un sistema automatizado de gestión, validación, cualificación y seguimiento de leads inmobiliarios, basado en la orquestación de flujos y en inteligencia artificial, mejora la eficiencia operativa y la calidad del procesamiento respecto de un procedimiento manual equivalente?

El estudio se delimita a las pequeñas y medianas organizaciones inmobiliarias de Argentina y a la etapa inicial del ciclo de vida del lead, desde la recepción del contacto hasta su clasificación y primer seguimiento. La evaluación se realiza en un entorno de prueba controlado, con un corpus de casos sintéticos, durante 2026.

De la pregunta central se desprenden cinco subpreguntas, cada una vinculada con una hipótesis específica del Capítulo 3:

- ¿En qué medida el sistema reduce el tiempo de respuesta inicial respecto del procedimiento manual? (H1)
- ¿Con qué precisión extrae el sistema la información relevante de mensajes no estructurados? (H2)
- ¿Con qué precisión asigna el sistema la prioridad de cada lead? (H3)
- ¿Qué proporción de los leads completa el procesamiento sin intervención humana? (H4)
- ¿Con qué eficacia detecta el sistema los leads duplicados? (H5)

## 1.3 Justificación

La relevancia del trabajo tiene cuatro dimensiones. En el plano práctico, una gestión deficiente de los leads implica oportunidades de venta o alquiler perdidas, una baja tasa de contacto efectivo y una inversión en marketing digital que no se aprovecha. En el plano tecnológico, la propuesta combina componentes actuales —automatización de bajo código, orquestación de flujos y modelos de lenguaje— en una solución que puede reproducirse con recursos limitados.

En el plano académico, el trabajo integra contenidos de la Tecnicatura Universitaria en Programación: análisis y diseño de sistemas, bases de datos, integración de servicios, lógica de negocio, validación de datos y evaluación de soluciones tecnológicas. Además, aporta una evaluación cuantitativa de la extracción de información con un modelo de lenguaje sobre consultas en español informal, un tipo de texto poco representado en la evidencia disponible (Capítulo 2). En el plano socioeconómico, ofrece un camino de modernización para PyMEs inmobiliarias que no pueden adoptar soluciones corporativas complejas o costosas.

## 1.4 Objetivo general

Diseñar, implementar y evaluar un sistema automatizado para la gestión del ciclo de vida inicial de los leads inmobiliarios, que valide los datos, extraiga información de mensajes en texto libre, clasifique los leads mediante un modelo de scoring y programe su seguimiento, y medir su desempeño frente a un procedimiento manual equivalente en tiempo de respuesta, precisión del procesamiento y eficiencia operativa.

## 1.5 Objetivos específicos

1. Diseñar una arquitectura que reciba y procese leads de múltiples canales digitales, combinando disparadores por eventos con una orquestación centralizada.
2. Implementar con n8n los flujos de ingesta, validación, extracción, clasificación, seguimiento y notificación.
3. Integrar un modelo de lenguaje que extraiga entidades relevantes de mensajes no estructurados, con validación de sus respuestas.
4. Diseñar un modelo de lead scoring basado en reglas explícitas e interpretables para clasificar los leads según su prioridad.
5. Persistir el historial de estados y eventos de cada lead en una base de datos relacional que permita la trazabilidad y el análisis.
6. Diseñar y ejecutar una evaluación experimental que compare el sistema con un procedimiento manual sobre un corpus de casos controlado.
7. Analizar el origen de los errores del sistema y las limitaciones del estudio, y derivar de ese análisis líneas de mejora y de investigación para su evolución hacia un entorno productivo.

## 1.6 Alcance y limitaciones

El trabajo comprende el diseño, la implementación, la documentación y la evaluación de un prototipo funcional que se ejecuta en contenedores en un entorno local. El prototipo integra n8n como motor de orquestación, PostgreSQL como base de datos, un modelo de lenguaje para la extracción de información —la API de Google Gemini o un modelo local servido por Ollama—, Twilio para el canal de WhatsApp, y correo electrónico y Discord para los seguimientos y las notificaciones al equipo. Incluye además un formulario web de contacto y un panel de administración para el equipo comercial. El sistema cubre el flujo completo desde la recepción del lead hasta su clasificación, su seguimiento automático y la gestión posterior por parte de un agente.

El alcance tiene las siguientes limitaciones, que se retoman en el Capítulo 3 (sección 3.11):

- La evaluación utiliza un corpus de 100 casos sintéticos en un entorno controlado, no tráfico real de una inmobiliaria. Los resultados no son directamente transferibles a la operación de una organización concreta.
- El escenario manual lo ejecuta una sola persona, cuya velocidad y criterio no representan a todos los operadores posibles.
- El sistema depende de servicios externos —en particular, la API del modelo de lenguaje— cuya disponibilidad, cuota y comportamiento no controla. Los resultados corresponden a una versión y una fecha determinadas del modelo.
- El sistema no se integra con CRM corporativos ni con portales inmobiliarios.
- El prototipo no incluye todas las medidas de seguridad que requeriría un uso productivo, como el cifrado de la comunicación con el panel o la protección contra envíos automatizados más allá del límite por origen (Capítulo 4, sección 4.7).
- El estudio mide si el sistema clasifica los leads conforme a su propia regla de scoring; no mide si esa regla predice la conversión comercial, lo que requeriría datos de operaciones reales.

Estas limitaciones no invalidan la propuesta, pero delimitan el alcance de sus conclusiones.
