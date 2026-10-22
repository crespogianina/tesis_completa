# Capítulo 4. Desarrollo de la propuesta

El presente capítulo expone el diseño e implementación del sistema propuesto. Con el objetivo de mantener claridad metodológica, se distingue explícitamente entre los componentes que han sido efectivamente implementados en la fase piloto y aquellos que corresponden al diseño proyectado pendiente de ejecución experimental completa. Esta distinción señalará en cada sección cuando resulte pertinente.

## 4.1 Arquitectura del sistema

El sistema se diseña bajo un enfoque de automatización orquestada. Es importante precisar que si bien el sistema incorpora principios de la arquitectura orientada a eventos —como el desacoplamiento entre componentes y la activación de procesos a partir de disparadores—, su implementación se materializa a través de un esquema de orquestación centralizada mediante n8n. Este modelo híbrido, que combina disparadores basados en eventos con lógica de control centralizada, fue elegido deliberadamente para garantizar trazabilidad, control del flujo de ejecución y facilidad de implementación en entornos con recursos limitados, en detrimento de la escalabilidad horizontal propia de una EDA estricta.

## 4.2 Modelo de datos

El modelo de datos se diseña conforme a los principios de normalización en tercera forma normal (3FN), con el objetivo de garantizar la integridad de la información, minimizar redundancias y permitir la trazabilidad completa del proceso de gestión de leads.

La entidad Lead almacena información estructurada y variables derivadas del procesamiento, tales como urgencia, intención y puntuaciones de clasificación. La entidad Customer desacopla la identidad del cliente de las oportunidades comerciales, facilitando la detección de duplicados. La entidad LeadInteraction preserva el dato original en formato no estructurado, manteniendo la trazabilidad entre el mensaje recibido y la información procesada. La entidad LeadEvent registra los eventos del ciclo de vida de cada lead.

**Tabla 3**

| Estado | Descripción |
|---|---|
| Nuevo | Lead recibido |
| Validado | Datos verificados |
| Duplicado | Lead repetido |
| Priorizado | Lead clasificado |
| En seguimiento | Secuencia automática activa |
| Cerrado | Lead finalizado |

## 4.3 Diseño de workflows

El sistema se estructura en un conjunto de workflows desacoplados, cada uno responsable de una etapa específica del procesamiento del lead, respondiendo al principio de responsabilidad única. El flujo general de procesamiento se organiza en seis etapas: (1) ingesta y normalización inicial con detección de duplicados por hash de contenido; (2) procesamiento con inteligencia artificial para extracción de entidades en formato JSON; (3) validación de coherencia de datos extraídos; (4) aplicación del modelo de scoring y asignación de prioridad; (5) seguimiento automatizado con acciones programadas según prioridad; y (6) notificación a agentes comerciales ante eventos relevantes.

Los workflows correspondientes a las etapas (1) a (4) han sido implementados en la fase piloto. Las etapas (5) y (6) se encuentran diseñadas y en proceso de configuración definitiva para la ejecución experimental completa.

## 4.4 Integración con inteligencia artificial

La integración con la API de Google Gemini constituye el componente central para el procesamiento de información no estructurada. Se utilizan prompts estructurados que solicitan al modelo responder exclusivamente en formato JSON con los campos: nombre, teléfono, email, zona de interés, tipo de operación, presupuesto, urgencia e intención. La asignación de los valores de urgencia e intención es realizada por el modelo en una escala de 0 a 1 según instrucciones explícitas en el prompt, lo que garantiza la reproducibilidad de la normalización requerida por el modelo de scoring.

La configuración del modelo prioriza la estabilidad de las respuestas mediante parámetros de baja aleatoriedad (temperatura reducida). Ante respuestas inconsistentes o fuera del formato JSON esperado, el sistema implementa una estrategia de reintento con corrección del prompt antes de escalar el caso para revisión manual.

## 4.5 Implementación del modelo de scoring

El modelo de scoring se implementa como una función de ponderación lineal sobre las variables intención (0,40), urgencia (0,30) y completitud (0,30), cada una normalizada entre 0 y 1. La completitud se calcula automáticamente como la proporción de campos relevantes presentes en la respuesta del modelo de IA respecto del total de campos esperados. Esta decisión garantiza que la variable no requiera intervención manual y sea completamente trazable a partir de los datos extraídos.

El resultado clasifica los leads en tres niveles: alta prioridad (≥ 0,70), prioridad media (0,40–0,69) y baja prioridad (< 0,40). Esta clasificación opera como insumo directo para los workflows de seguimiento y asignación.

## 4.6 Validación y calidad de datos

El sistema incorpora validación en dos niveles: una validación sintáctica sobre los datos de entrada (campos mínimos requeridos y formatos) y una validación semántica sobre los datos extraídos por la IA (coherencia con dominios predefinidos). Adicionalmente, se implementa detección de duplicados mediante cálculo de hash sobre el contenido del mensaje, evitando el procesamiento redundante antes de invocar la API de NLP.

## 4.7 Consideraciones no funcionales

En términos de seguridad, las credenciales se gestionan mediante variables de entorno. Se incorpora autenticación para los endpoints de entrada. En cuanto a la observabilidad, se registran eventos y métricas de procesamiento de cada lead. Se prevén mecanismos de reintento ante errores en servicios externos y el diseño modular permite escalar el sistema horizontalmente.

## 4.8 Consideraciones éticas, legales y protección de datos

El sistema propuesto procesa información asociada a potenciales clientes inmobiliarios. En la presente etapa de investigación, la evaluación se realiza exclusivamente mediante datos sintéticos, evitando el tratamiento de información real perteneciente a terceros.

En una futura implementación productiva, deberá contemplarse el cumplimiento de la Ley N.º 25.326 de Protección de Datos Personales vigente en la República Argentina, incluyendo mecanismos de autenticación, control de accesos, cifrado de información sensible, auditoría de operaciones y procedimientos de eliminación segura de datos. Asimismo, deberá evaluarse el consentimiento para el tratamiento de datos personales y las políticas de privacidad de los proveedores tecnológicos externos utilizados.

Finalmente, el sistema de clasificación automatizada funciona como herramienta de apoyo para agentes comerciales y no como mecanismo autónomo de decisión, manteniendo supervisión humana sobre las decisiones comerciales derivadas del sistema.

## 4.9 Evidencia técnica preliminar de implementación

Durante la fase piloto de desarrollo se realizaron pruebas de integración individuales con el objetivo de verificar la correcta comunicación entre los componentes de la arquitectura propuesta. Estas pruebas no constituyen la evaluación cuantitativa formal del sistema —la cual depende de la ejecución completa de la muestra de 100 casos descripta en el Capítulo 5— sino una validación de viabilidad técnica de los flujos implementados.

Se verificó el funcionamiento del endpoint de ingesta mediante el envío de mensajes de prueba en texto libre, confirmando la recepción del payload en el nodo de entrada de n8n y su correcta propagación hacia los nodos de validación. Asimismo, se comprobó la integración con la API de Google Gemini mediante el procesamiento de casos individuales de las categorías completo, parcial y ambiguo. En los casos de prueba individuales ejecutados, el modelo devolvió respuestas en formato JSON válido de forma consistente, con un tiempo de respuesta de la API que osciló entre 1,2 y 3,8 segundos según la extensión del mensaje procesado. Se observó que los casos categorizados como ambiguos —con errores ortográficos severos o lenguaje muy informal— requirieron en dos instancias una segunda invocación por respuesta fuera del esquema esperado, activando el mecanismo de reintento descrito en la Sección 4.4. Finalmente, se verificó la escritura de registros en las tablas Lead, Customer, LeadEvent y LeadInteraction de PostgreSQL, confirmando la persistencia correcta de los datos extraídos y la asignación del score calculado. Estos valores no constituyen métricas formales del experimento —cuya ejecución completa se describe en el Capítulo 5— sino indicadores de viabilidad técnica del flujo integrado.

Los resultados numéricos agregados derivados de la ejecución completa del experimento se presentarán en la sección 5.3 una vez finalizada la batería de pruebas.

A modo de síntesis de la arquitectura propuesta, los componentes tecnológicos seleccionados (webhook para ingreso, n8n para orquestación, la API de Google Gemini para procesamiento NLP y PostgreSQL para persistencia) se articulan operativamente en el siguiente flujo lógico secuencial:

**Figura 1**

Lead → Validación → IA/NLP → Scoring → Persistencia → Seguimiento → Notificación

El estado de avance de esta integración técnica, junto con el diseño experimental para su futura validación empírica y la recolección de métricas, se detallan en el Capítulo 5 del presente trabajo.
