# Capítulo 5. Avance de implementación y estrategia de validación

El presente capítulo expone la estructura del diseño experimental definido para evaluar el desempeño del sistema propuesto. Dado que el proyecto se encuentra en la fase de finalización del despliegue del Producto Mínimo Viable (MVP), el enfoque de este capítulo se centra en establecer el protocolo metodológico riguroso que guiará la obtención de resultados empíricos, garantizando que la futura recolección de datos permita contrastar formalmente las hipótesis de investigación.

## 5.1 Estrategia de evaluación

Para garantizar la validez de los resultados y dar respuesta a las hipótesis planteadas (H1-H5), se ha diseñado un experimento basado en el procesamiento de una muestra de control de 100 casos de prueba. Esta muestra está compuesta por leads simulados representativos de la casuística real del sector inmobiliario.

Estos 100 casos serán procesados y evaluados bajo dos escenarios comparativos:

Escenario A (Línea Base / Actual): Simula la gestión manual tradicional de los leads, sin la intervención de flujos automatizados ni procesamiento mediante inteligencia artificial.

Escenario B (Sistema Propuesto): Procesamiento de los mismos 100 leads a través de la arquitectura desarrollada, utilizando los flujos de orquestación en n8n, el procesamiento de lenguaje natural y la persistencia estructurada en la base de datos PostgreSQL.

## 5.2 Configuración del entorno y fuentes de evidencia

Para asegurar la objetividad y trazabilidad de los resultados empíricos durante la ejecución del Escenario B, se ha descartado el uso de estimaciones. Todos los valores cuantitativos serán extraídos directamente de las herramientas de la arquitectura:

1. Logs de n8n: Se utilizarán los registros de ejecución de los nodos para medir tiempos de procesamiento, latencia en la captura y tasa de éxito en la automatización de tareas.
2. Base de datos PostgreSQL: Se consultarán las tablas de registros y estados para validar la correcta extracción de entidades, la precisión del modelo de scoring y la correcta detección de registros duplicados.

## 5.3 Matriz de resultados y contraste de hipótesis

A continuación, se presenta la matriz formal de recolección de métricas. Esta estructura vincula cada uno de los indicadores definidos con su respectiva hipótesis, detallando la fuente de evidencia empírica. Los valores finales se incorporarán tras la ejecución completa de los 100 casos en el entorno de pruebas definitivo.

**Tabla 4**

| Hipótesis | Indicador Evaluado | Escenario A (Gestión Manual) | Escenario B (n8n + PostgreSQL) | Fuente de Evidencia Empírica |
|---|---|---|---|---|
| H1 | Tiempo de respuesta promedio | [Ejecución pendiente] | [Ejecución pendiente] | Logs de ejecución (n8n) |
| H2 | Precisión de extracción de datos | [Ejecución pendiente] | [Ejecución pendiente] | Comparación PostgreSQL vs. Ground truth |
| H3 | Precisión de calificación | [Ejecución pendiente] | [Ejecución pendiente] | Tablas de estado (PostgreSQL) |
| H4 | Eficiencia operativa | [Ejecución pendiente] | [Ejecución pendiente] | Registro del proceso (n8n) |
| H5 | Detección de duplicados | [Ejecución pendiente] | [Ejecución pendiente] | Tabla de leads (PostgreSQL) |

_Nota: Las celdas marcadas como [Ejecución pendiente] serán completadas con los valores numéricos exactos una vez finalizada la batería de pruebas de los 100 casos._

## 5.4 Discusión y proyecciones

Desde una perspectiva académica, la definición de este protocolo experimental aporta el marco de rigor necesario para validar la arquitectura propuesta. La estructura de la matriz (Sección 5.3) asegura que, una vez ejecutadas las pruebas, se cuente con los datos empíricos necesarios para confirmar o refutar las mejoras en estandarización, reducción de tiempos y trazabilidad.

Durante la fase de desarrollo del MVP se realizaron pruebas de integración que verificaron el funcionamiento del endpoint de ingesta, la ejecución de nodos en n8n y la escritura de registros en las tablas de PostgreSQL bajo casos de prueba individuales. Estas pruebas tuvieron por objetivo confirmar la viabilidad técnica de los componentes principales de la arquitectura y no constituyen la evaluación cuantitativa formal del sistema, la cual dependerá de la ejecución integral de la muestra de 100 casos sobre ambos escenarios tal como se describe en las secciones 5.1 y 5.2. El contraste formal de las hipótesis H1 a H5 queda condicionado a dicha ejecución completa.

Se prevé que el principal desafío durante dicha ejecución será la estabilización de los tiempos de respuesta del modelo de lenguaje, lo cual requerirá un monitoreo exhaustivo a través de los logs de n8n documentados en la matriz.
