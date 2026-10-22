# Capítulo 6. Conclusiones

El presente trabajo se orientó al diseño y desarrollo de un sistema automatizado para la gestión integral de leads inmobiliarios, articulando conceptos de sistemas de información, automatización de procesos e inteligencia artificial aplicada. A continuación se presenta una evaluación del grado de cumplimiento de cada objetivo específico planteado en el Capítulo 1.

**Cumplimiento de objetivos específicos**

Respecto del primer objetivo —definir una arquitectura orientada a eventos—, se estableció una arquitectura híbrida que combina principios de EDA con orquestación centralizada mediante n8n, justificada en función de los requisitos de trazabilidad y viabilidad de implementación en el contexto del proyecto. Este objetivo se considera cumplido en su dimensión de diseño.

El segundo objetivo —implementar un flujo de orquestación con n8n— ha sido parcialmente cumplido: los workflows correspondientes a las etapas de ingesta, validación, clasificación y persistencia se encuentran implementados en la fase piloto, mientras que los módulos de seguimiento y notificación están en proceso de configuración definitiva.

En relación con el tercer objetivo —integrar un servicio de inteligencia artificial para extracción de entidades—, la integración con la API de Google Gemini fue implementada y probada de manera parcial, con resultados consistentes en casos de prueba individuales. Su validación cuantitativa completa será realizada en la fase experimental final.

El cuarto objetivo —diseñar un modelo de lead scoring basado en reglas— fue cumplido. Se diseñó e implementó una función de ponderación lineal con criterios explícitos e interpretables, fundamentada en literatura del dominio comercial y revisada conceptualmente con profesionales del sector.

Respecto del quinto objetivo —persistir el historial de estados y eventos—, el modelo de datos diseñado en PostgreSQL, con las entidades Lead, Customer, LeadEvent y LeadInteraction, fue implementado y verificado en instancias de prueba de persistencia. Este objetivo se considera cumplido.

El sexto objetivo —establecer una estrategia metodológica de evaluación— fue satisfecho mediante la definición de indicadores cuantificables, la construcción de la muestra de casos sintéticos y la elaboración de la matriz formal de métricas. La ejecución experimental completa que permitirá contrastar las hipótesis planteadas queda pendiente para la etapa final.

El séptimo objetivo —identificar limitaciones y proponer líneas de mejora— fue abordado en los capítulos 3, 5 y 7, donde se identificaron restricciones metodológicas, dependencias tecnológicas y posibles mejoras hacia entornos productivos. Este objetivo se considera cumplido.

**Consideraciones finales**

En términos metodológicos, se definió un esquema de evaluación que contempla la comparación entre un escenario manual y uno automatizado mediante indicadores cuantificables. En esta etapa de avance, no resulta metodológicamente correcto afirmar resultados concluyentes respecto del impacto cuantitativo del sistema, dado que la ejecución completa de las pruebas experimentales aún se encuentra pendiente. Sin embargo, el trabajo permitió definir una arquitectura funcional coherente, un modelo de datos orientado a trazabilidad, una estrategia de automatización basada en workflows y un esquema metodológico de evaluación cuantificable.

El principal aporte actual de la investigación radica en haber construido una base técnica y metodológica sólida para validar posteriormente el impacto del sistema sobre la eficiencia operativa en contextos inmobiliarios reales. Como etapa futura inmediata, se prevé completar la implementación integral, ejecutar las pruebas experimentales y consolidar evidencia empírica que permita contrastar formalmente las hipótesis planteadas.
