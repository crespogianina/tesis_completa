# Capítulo 5. Resultados

Este capítulo presenta los resultados del experimento descrito en el Capítulo 3. Primero se informa cómo se ejecutó cada escenario y qué desvíos hubo respecto del procedimiento previsto (sección 5.1); luego, los resultados de cada hipótesis específica (secciones 5.2 a 5.6), la decisión sobre cada una según el criterio de la Tabla 8 (sección 5.7) y los análisis secundarios (sección 5.8). Todos los valores provienen de la ejecución de scripts/analisis_estadistico.py sobre la planilla consolidada; la interpretación de los resultados se reserva para el Capítulo 6.

## 5.1 Ejecución del experimento y desvíos del procedimiento

La Tabla 12 resume la ejecución de cada escenario.

**Tabla 12**

*Ejecución de los escenarios*

| Aspecto | Escenario A (manual) | Escenario B (automatizado) |
|---|---|---|
| Fechas de ejecución | [COMPLETAR] | Corrida 1: del 22 de octubre de 2026 al [COMPLETAR]. Corridas 2 y 3: [COMPLETAR] |
| Ejecutado por | [COMPLETAR: perfil del evaluador, sin datos que lo identifiquen] | n8n 2.12.2 y PostgreSQL 15.19 en Docker; WF-2 con `gemini-3.5-flash` (versión 3.5-flash-05-2026) |
| Sesiones o tandas | [COMPLETAR: cantidad de sesiones y casos por sesión] | [COMPLETAR: cantidad de tandas y casos por tanda] |
| Casos procesados | [COMPLETAR] / 100 | [COMPLETAR] / 100 por corrida |
| Casos fallidos | — | [COMPLETAR] |

*Nota.* Versión de los workflows: commit [COMPLETAR], huella SHA-256 en el Anexo C.

Durante la ejecución se registraron los siguientes desvíos respecto del procedimiento de la sección 3.7:

1. Ejecución del Escenario B por tandas. El procedimiento preveía procesar cada corrida de forma continua. Como el experimento se ejecutó con el nivel gratuito de la API de Gemini, limitado a 20 solicitudes diarias por modelo, cada corrida se procesó en tandas sucesivas, de una por día. La base de datos se recreó al inicio de la corrida y no entre tandas, de modo que los duplicados del corpus siempre encontraron su caso original. El orden de envío y la espera entre casos fueron los previstos. El fraccionamiento no afecta la medición del tiempo, que se registra caso por caso, pero sí implica que los casos de una misma corrida se procesaron en días distintos.
2. Casos interrumpidos por la cuota. Cuando la cuota diaria se agotó durante el procesamiento de un caso, el modelo no respondió en ninguno de los intentos previstos. Ese caso no se contó como fallido: el script de ejecución eliminó el lead incompleto y el caso se volvió a enviar al comienzo de la tanda siguiente. El criterio es que el agotamiento de una cuota de prueba es una restricción del entorno experimental y no un error del sistema evaluado: en un despliegue con facturación ese límite no existe. Los casos reenviados por este motivo fueron [COMPLETAR: lista de identificadores], uno por tanda. Un fallo por otra causa —error del workflow, tiempo de espera agotado o salida inválida— se trató como fallido, según la sección 3.7.
3. Nombre del modelo en los mensajes de cuota. Los mensajes de límite de cuota de la API nombran `gemini-3.6-flash`, aunque WF-2 invoca `gemini-3.5-flash` en las dos llamadas (Anexo C, sección C.3). n8n no conserva la versión del modelo informada en cada respuesta, por lo que esa versión no se verificó caso por caso.

> PENDIENTE: agregar cualquier otro desvío anotado en la bitácora (por ejemplo, sesiones del Escenario A interrumpidas o reprogramadas) y, si no se realizan las tres corridas o la medida del anotador externo, declararlo aquí.

## 5.2 Tiempo de respuesta (H1)

**Tabla 13**

*Tiempo de respuesta inicial por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Mediana (s) | [COMPLETAR] | [COMPLETAR] |
| Rango intercuartílico (s) | [COMPLETAR] | [COMPLETAR] |
| Reducción relativa mediana por caso | — | [COMPLETAR] % (IC 95 % bootstrap: [COMPLETAR]) |
| Prueba de Wilcoxon | — | W = [COMPLETAR], p = [COMPLETAR], r biserial = [COMPLETAR] |

*Nota.* n = [COMPLETAR] casos no duplicados. Los casos fallidos de B se incluyen con t_B = t_A (sección 3.7).

> PENDIENTE: un párrafo que describa el resultado sin interpretarlo (cuánto se redujo el tiempo y si el límite inferior del intervalo alcanza la meta del 60 %).

## 5.3 Precisión de extracción (H2)

**Tabla 14**

*Precisión de extracción por campo y global*

| Campo | Escenario A | Escenario B | p ajustado (Holm) |
|---|---|---|---|
| Nombre | [COMPLETAR] % | [COMPLETAR] % | [COMPLETAR] |
| Zona | [COMPLETAR] % | [COMPLETAR] % | [COMPLETAR] |
| Tipo de operación | [COMPLETAR] % | [COMPLETAR] % | [COMPLETAR] |
| Presupuesto | [COMPLETAR] % | [COMPLETAR] % | [COMPLETAR] |
| Urgencia | [COMPLETAR] % | [COMPLETAR] % | [COMPLETAR] |
| Intención | [COMPLETAR] % | [COMPLETAR] % | [COMPLETAR] |
| Global | [COMPLETAR] % | [COMPLETAR] % (IC 95 % bootstrap: [COMPLETAR]) | Wilcoxon por caso: p = [COMPLETAR] |

*Nota.* La comparación por campo (McNemar mid-p) es exploratoria (sección 3.9). Los campos de texto libre se evaluaron de forma ciega (sección 3.5).

> PENDIENTE: un párrafo con el resultado global, los campos con más errores en cada escenario y un ejemplo de error típico de B, si lo hay.

## 5.4 Precisión de clasificación (H3)

**Tabla 15**

*Precisión de clasificación por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Casos con prioridad correcta | [COMPLETAR] % (IC 95 % Wilson: [COMPLETAR]) | [COMPLETAR] % (IC 95 % Wilson: [COMPLETAR]) |
| Diferencia B − A | — | [COMPLETAR] pp (IC 95 % Newcombe: [COMPLETAR]) |
| Prueba de McNemar mid-p | — | p = [COMPLETAR] |

**Tabla 16**

*Matrices de confusión de la prioridad*

| Ground truth | A: baja | A: media | A: alta | B: baja | B: media | B: alta | B: sin prioridad |
|---|---|---|---|---|---|---|---|
| Baja | | | | | | | |
| Media | | | | | | | |
| Alta | | | | | | | |

*Nota.* «Sin prioridad» corresponde a casos que B derivó a revisión manual o no terminó.

> PENDIENTE: un párrafo con el resultado y el tipo de error más frecuente (por ejemplo, si B tiende a sobrestimar la prioridad).

## 5.5 Eficiencia operativa (H4)

En el Escenario B, [COMPLETAR] de los [COMPLETAR] casos completaron el flujo sin intervención humana ([COMPLETAR] %; IC 95 % Wilson: [COMPLETAR]). Los casos restantes se distribuyeron así: [COMPLETAR: revisión manual, errores de workflow, tiempo agotado].

## 5.6 Detección de duplicados (H5)

**Tabla 17**

*Detección de duplicados por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Sensibilidad | [COMPLETAR] (IC 95 % Wilson: [COMPLETAR]) | [COMPLETAR] (IC 95 % Wilson: [COMPLETAR]) |
| Falsos positivos | [COMPLETAR] (IC 95 % Wilson: [COMPLETAR]) | [COMPLETAR] (IC 95 % Wilson: [COMPLETAR]) |

*Nota.* Por el tamaño del subgrupo de duplicados, H5 puede alcanzar como máximo el nivel «compatible con la meta» (sección 3.3.2).

## 5.7 Decisión sobre las hipótesis

**Tabla 18**

*Decisión sobre las hipótesis específicas según el criterio de la Tabla 8*

| Hipótesis | Meta | Estimación (IC 95 %) | p ajustado (Holm) | Decisión |
|---|---|---|---|---|
| H1 | Reducción mediana ≥ 60 % | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| H2 | ≥ 85 % | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| H3 | ≥ 80 % | [COMPLETAR] | [COMPLETAR] | [COMPLETAR] |
| H4 | ≥ 70 % | [COMPLETAR] | No aplica | [COMPLETAR] |
| H5 | Sensibilidad ≥ 90 % | [COMPLETAR] | No aplica | [COMPLETAR] |

*Nota.* Cuando la decisión es «compatible con la meta», se indica qué condición no se cumplió.

## 5.8 Análisis secundarios

Los análisis de esta sección son exploratorios y no tienen carácter confirmatorio (sección 3.9).

Precisión de clasificación por categoría de caso. [COMPLETAR: tabla o párrafo con completos, parciales y ambiguos para A y B, con intervalos de Wilson.]

Estabilidad del Escenario B entre corridas. [COMPLETAR: proporción de casos con la misma prioridad en las tres corridas, kappa de Fleiss y desvío estándar del score por caso.]

Origen de los errores de clasificación de B. [COMPLETAR: cuántos errores se corrigen al sustituir la intención, la urgencia o la completitud por su valor de referencia.]

Acuerdo con el anotador externo. [COMPLETAR: kappa de Cohen para la prioridad, la urgencia y la intención, o eliminar este párrafo si la medida no se realizó y declararlo en la sección 5.1.]
