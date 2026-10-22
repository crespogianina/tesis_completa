# Capítulo 6. Conclusiones

Este trabajo diseñó, implementó y evaluó un sistema automatizado para la gestión inicial de leads inmobiliarios, que combina la orquestación de flujos con n8n, la extracción de información mediante un modelo de lenguaje y un modelo de scoring basado en reglas. Este capítulo recorre el grado de cumplimiento de cada objetivo específico del Capítulo 1 y responde la pregunta de investigación a partir de los resultados del Capítulo 5, sin incorporar resultados ni bibliografía nuevos.

## 6.1 Cumplimiento de los objetivos específicos

**Objetivo 1: arquitectura.** El equipo diseñó una arquitectura híbrida: el procesamiento se inicia con un evento externo y cada cambio en la vida del lead queda registrado como evento, pero la coordinación entre etapas la realiza n8n de forma centralizada. La decisión privilegia la trazabilidad y la posibilidad de ejecutar el sistema con pocos recursos, a costa de la escalabilidad horizontal (secciones 2.8 y 4.1). El objetivo se cumplió.

**Objetivo 2: flujos de procesamiento.** Los nueve workflows del sistema están implementados: ingesta y detección de duplicados, chatbot de WhatsApp, extracción y scoring, programación y ejecución del seguimiento, notificaciones al equipo y la API del panel de administración (sección 4.3). Las pruebas automatizadas verifican su lógica y su funcionamiento de punta a punta (sección 4.9). El objetivo se cumplió.

**Objetivo 3: extracción con un modelo de lenguaje.** El sistema extrae diez campos de cada mensaje mediante la API de Gemini, valida cada respuesta y, si no obtiene una respuesta válida, deriva el lead a revisión manual en lugar de clasificarlo con valores por defecto (sección 4.4).

> PENDIENTE (con los resultados del Cap. 5): agregar la precisión de extracción obtenida (H2) y si alcanzó la meta del 85 %.

**Objetivo 4: modelo de scoring.** El equipo definió una función de ponderación lineal con criterios explícitos y umbrales de prioridad, implementada de forma que cada componente queda registrado y puede auditarse (secciones 2.7 y 4.5). Los pesos son parámetros de inicialización definidos por el equipo, sin calibración con datos de conversión ni validación con agentes comerciales; esa calibración queda planteada como trabajo futuro (Capítulo 7).

> PENDIENTE: agregar la precisión de clasificación obtenida (H3) y la estabilidad entre corridas.

**Objetivo 5: persistencia y trazabilidad.** El modelo de datos separa la identidad del cliente, la oportunidad comercial, el mensaje original y el historial de eventos, y permite reconstruir qué ocurrió con cada lead (sección 4.2). El objetivo se cumplió.

**Objetivo 6: evaluación experimental.** El equipo diseñó un experimento de medidas repetidas sobre un corpus de 100 casos sintéticos, con un plan de análisis fijado antes de la ejecución (Capítulo 3), y lo ejecutó en los dos escenarios (Capítulo 5).

> PENDIENTE: resumir el resultado de cada hipótesis según la Tabla 8 (respaldada, compatible con la meta o no respaldada).

**Objetivo 7: limitaciones y mejoras.** Las limitaciones se identifican en los capítulos 1, 3 y 4, y las líneas de mejora se proponen en el Capítulo 7. El objetivo se cumplió.

## 6.2 Respuesta a la pregunta de investigación

> PENDIENTE (con los resultados del Cap. 5): responder la pregunta del Cap. 1 con los números de H1 a H5, sin ir más allá de lo que permiten los datos (corpus sintético, un evaluador, una versión del modelo).

## 6.3 Consideraciones finales

Más allá de los resultados numéricos, el desarrollo deja tres observaciones. La primera es que las capacidades técnicas necesarias para automatizar la gestión de leads —modelos de lenguaje, automatización y scoring— están disponibles y son accesibles para una PyME; lo que exige trabajo es integrarlas en un proceso concreto y controlar sus fallos. La segunda es que el componente menos predecible del sistema es el modelo de lenguaje: su disponibilidad, su cuota y la variabilidad de sus respuestas obligaron a diseñar reintentos, validaciones y una salida a revisión manual, y deben medirse en lugar de suponerse. La tercera es que la detección de duplicados basada en la identidad del contacto y en el texto normalizado resuelve las variaciones de formato, pero no las reformulaciones, que requieren otro criterio.

El estudio tiene un alcance acotado: mide el desempeño del sistema sobre un corpus controlado y frente a un único evaluador manual, y no su impacto comercial en una inmobiliaria real. Ese paso requiere datos de operaciones reales y se plantea como la principal línea de continuidad.
