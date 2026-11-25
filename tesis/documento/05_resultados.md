# Capítulo 5. Resultados

Este capítulo presenta los resultados del experimento descrito en el Capítulo 3. Primero se informa cómo se ejecutó cada escenario y qué desvíos hubo respecto del procedimiento previsto (sección 5.1); luego, los resultados de cada hipótesis específica (secciones 5.2 a 5.6), la decisión sobre cada una según el criterio de la Tabla 8 (sección 5.7) y los análisis secundarios (sección 5.8). Todos los valores provienen de la ejecución de scripts/analisis_estadistico.py sobre la planilla consolidada (semilla 20260927, 10 000 remuestreos bootstrap); la interpretación de los resultados se reserva para el Capítulo 6.

> PENDIENTE: los campos de texto libre (nombre, zona y presupuesto) se evaluaron con la regla automática de la sección 3.4. Falta aplicar la revisión ciega del equipo (sección 3.5; planilla experimento/revision_ciega.csv) y volver a correr el análisis. El cambio esperado en H2 es menor, pero los valores de esos tres campos deben confirmarse antes de la entrega.

> PENDIENTE (23/11): todos los valores de este capítulo corresponden a las corridas del 11/11 con qwen2.5:7b, que pasan a ser corridas piloto (incluidas la columna B de la Tabla 19 y las medidas corregidas por desbalance de 5.4; la columna del extractor por reglas de la Tabla 19 no depende de las corridas). Después de las correcciones 1a y 1b (texto de abajo) se repiten las tres corridas con Gemini, como resultado principal, y con qwen2.5:7b, como comparación, y se reemplazan las tablas 12 a 18. Borrador del desvío a agregar en 5.1:
>
> Correcciones después de las corridas piloto. Las corridas piloto —86 casos con `gemini-3.5-flash` en el nivel gratuito, entre el 22 de octubre y el 23 de noviembre, y tres corridas completas con qwen2.5:7b el 11 de noviembre— revelaron dos diferencias entre el sistema y la rúbrica del Anexo B, cerrada el 21 de octubre, antes del experimento. (a) Las instrucciones del modelo no reproducían la regla de intención de la Tabla B3: definían los niveles con descripciones que mezclaban la urgencia, sin el orden de aplicación de las condiciones, y en la urgencia omitían «para este mes» y la regla del nivel mayor. (b) WF-1 reconocía como duplicado solo un mensaje idéntico del mismo contacto, mientras que la rúbrica incluye las reformulaciones. Se corrigieron las instrucciones copiando las reglas de la rúbrica, sin ajustes caso por caso, y WF-1 pasó a reconocer como duplicada la consulta del mismo contacto dentro de 24 horas que no nombra otra operación, otro tipo de propiedad ni una zona de otro departamento (sección 4.6). Además, las corridas con qwen2.5:7b del 11 de noviembre se ejecutaron con envío real de emails (experimento/entorno.txt: «Emails: reales»), mientras que la sección 3.7 prevé la simulación; las corridas definitivas usan EMAIL_SIMULACION=true, verificado por el script antes de cada corrida. Las tres corridas de cada modelo se ejecutaron con la versión corregida; los resultados de las corridas piloto se conservan en experimento/ y no entran en el análisis.
>
> Escenario A (decisión del 23/11, antes de conocer los resultados de la ejecución externa): el escenario se repite con una persona externa, cuyos datos son los de H1 a H5. La ejecución de la integrante del equipo del 5/11 (experimento/escenario_A_piloto_equipo.csv) pasa al análisis secundario de comparación entre evaluadores (sección 3.9). Reescribir el desvío 2 en ese sentido.

## 5.1 Ejecución del experimento y desvíos del procedimiento

La Tabla 12 resume la ejecución de cada escenario.

**Tabla 12**

*Ejecución de los escenarios*

| Aspecto | Escenario A (manual) | Escenario B (automatizado) |
|---|---|---|
| Fechas de ejecución | 5 de noviembre de 2026, de 16:19 a 19:09 | 11 de noviembre de 2026: corrida 1 de 22:14 a 22:26, corrida 2 de 22:27 a 22:38 y corrida 3 de 22:39 a 22:51 |
| Ejecutado por | Una persona externa al equipo (ver desvío 2) | n8n 2.12.2 y PostgreSQL 15.17 en Docker; WF-2 con el modelo local qwen2.5:7b servido por Ollama (temperatura 0,1, salida en formato JSON; ver desvío 1) |
| Sesiones o tandas | Cinco sesiones de 25, 25, 12, 19 y 19 casos | Cada corrida, de forma continua |
| Casos procesados | 100 / 100 | 100 / 100 en cada corrida |
| Casos fallidos | — | 0 en cada corrida (ninguno derivado a revisión manual, con error de workflow ni sin terminar) |

*Nota.* El sistema se ejecutó desde una copia del repositorio sin control de versiones, por lo que no hay identificador de commit; la versión queda identificada por la huella SHA-256 de los workflows y del esquema de la base (d98b820a42f66c3f…), registrada en experimento/entorno.txt y reproducida en el Anexo C. Los horarios corresponden a la hora de Argentina (UTC−3).

Durante la ejecución se registraron los siguientes desvíos respecto del procedimiento de las secciones 3.6 a 3.8:

1. Modelo de lenguaje del Escenario B. El procedimiento fijaba `gemini-3.5-flash` para las dos llamadas de WF-2 (sección 3.6). Una primera corrida con ese modelo, iniciada el 22 de octubre con el nivel gratuito de la API, avanzaba a razón de unos 20 casos por día por el límite de cuota y no llegó a completarse; sus datos no se usan. El equipo decidió ejecutar las tres corridas con un modelo local, qwen2.5:7b, servido por Ollama en la misma computadora, con la misma configuración de WF-2 (prompt, validación, reintento con el modelo de respaldo y derivación a revisión manual), la misma temperatura (0,1) y salida restringida a JSON. Los resultados de H2 y H3 corresponden, por lo tanto, al sistema configurado con ese modelo de 7 mil millones de parámetros, y no al modelo previsto. En la corrida 1, cuatro casos (L020, L028, L049 y L088) se clasificaron en el segundo intento de WF-2; el resto, en el primero.
2. Perfil del evaluador manual. La sección 3.8 preveía una persona ajena a la construcción del corpus y del ground truth, preferentemente con experiencia comercial en el sector. El Escenario A lo ejecutó el 23 de noviembre, de 17:22 a 19:50, una persona ajena al equipo y a la construcción del corpus y del ground truth, familiar de un integrante y sin experiencia en el sector inmobiliario, con su propia cuenta y sin acceso a las respuestas de referencia ni a las salidas del Escenario B. En la práctica, sus dudas se respondieron con un asistente de IA (Claude) a partir del contenido del instructivo. Durante los 100 casos le consultó dos dudas de procedimiento —el redondeo del score a dos decimales y una fórmula para calcularlo en una celda auxiliar—, sin consultas sobre la clasificación de ningún caso. Trabajó en dos sesiones, de 53 y 47 casos, con una pausa de 16 minutos, en lugar de sesiones de hasta 25 casos (sección 3.8). La planilla del 5 de noviembre, completada por una integrante del equipo que no participó en la construcción del corpus ni del ground truth y que no los abrió antes de terminar, se usa como segundo evaluador en la comparación entre evaluadores (sección 3.9).
3. Pausas entre sesiones del Escenario A. Las dos primeras pausas duraron 15,4 y 16,1 minutos, pero la tercera (antes de L063) duró 6,4 minutos y la cuarta (antes de L082), 13,9, por debajo de los 15 minutos fijados en el instructivo del evaluador. Además, la planilla no registró la marca de tiempo de cierre del caso L068 (la prioridad quedó cargada, pero el registro automático no se ejecutó): ese caso se excluye del análisis de H1, que se calcula con 89 pares. En L063 la columna de duplicado quedó vacía; la evaluadora confirmó que su respuesta era «no duplicado», y se registró así sin modificar la planilla original.
4. Ejecución del Escenario B descartada. Una ejecución previa de las tres corridas, realizada el mismo día con la misma versión del sistema y del modelo, se descartó por un problema del entorno: la autorización de la cuenta de Gmail en n8n había vencido, y el primer email de seguimiento de los leads de prioridad alta no pudo enviarse (28 errores por corrida en workflow_errors). Se renovó la autorización, se verificó el envío con la prueba automatizada del sistema y se repitieron las tres corridas desde una base vacía. Los resultados de la ejecución descartada se conservan en experimento/descartadas_gmail_vencido. En ella, la clasificación fue prácticamente igual (precisión de extracción del 79,8 % y de clasificación del 63,3 %, frente al 79,4 % y al 62,2 % de la ejecución válida); la diferencia relevante está en H4, que con esos errores habría sido del 69 %.
5. Script de ejecución. El procedimiento preveía scripts/run_experiment.py. Como la computadora donde se ejecutó el sistema no tenía Python, se usó una versión en PowerShell del mismo procedimiento (scripts/escenario_b.ps1), con las mismas reglas de espera, el mismo límite por caso (300 segundos) y el mismo formato de salida.
6. Anotador externo. La medida de acuerdo con un anotador externo (sección 3.5) no se realizó, por lo que se omite el análisis correspondiente de la sección 5.8.

## 5.2 Tiempo de respuesta (H1)

**Tabla 13**

*Tiempo de respuesta inicial por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Mediana (s) | 59,0 | 3,3 |
| Rango intercuartílico (s) | 48,0 – 72,0 | 2,8 – 3,5 |
| Reducción relativa mediana por caso | — | 94,6 % (IC 95 % bootstrap: 94,1 % – 95,1 %) |
| Prueba de Wilcoxon | — | W = 0, p = 2,6 × 10⁻¹⁶, r biserial = 1,00 |

*Nota.* n = 89 casos no duplicados (se excluye L068, sin tiempo registrado en A; desvío 3). No hubo casos fallidos en B. En B, el tiempo va desde la recepción del lead hasta el registro del evento ia_procesado (sección 3.4).

El sistema registró la prioridad en una mediana de 3,3 segundos por caso, frente a 59 segundos del proceso manual. En los 89 pares el tiempo de B fue menor que el de A, y la reducción relativa mediana fue del 94,6 %, con un intervalo cuyo límite inferior (94,1 %) supera la meta del 60 %. El caso más lento de B tardó 37 segundos; el más rápido de A, 33.

## 5.3 Precisión de extracción (H2)

**Tabla 14**

*Precisión de extracción por campo y global*

| Campo | Escenario A | Escenario B | p ajustado (Holm) |
|---|---|---|---|
| Nombre | 98,9 % | 100,0 % | 1 |
| Zona | 98,9 % | 96,7 % | 1 |
| Tipo de operación | 94,4 % | 84,4 % | 0,085 |
| Presupuesto | 96,7 % | 98,9 % | 1 |
| Urgencia | 92,2 % | 65,6 % | 2,3 × 10⁻⁵ |
| Intención | 77,8 % | 31,1 % | 5,4 × 10⁻⁸ |
| Global | 93,1 % | 79,4 % (IC 95 % bootstrap: 76,5 % – 82,4 %) | Wilcoxon por caso: p = 5,9 × 10⁻¹¹ |

*Nota.* n = 90 casos no duplicados, seis campos por caso (540 valoraciones por escenario). La comparación por campo (McNemar mid-p) es exploratoria (sección 3.9). Nombre, zona y presupuesto se evaluaron con la regla automática; ver la nota al comienzo del capítulo.

La precisión global de extracción del sistema fue del 79,4 %, por debajo de la meta del 85 % y del 93,1 % del escenario manual; la diferencia es significativa y favorece a A (r biserial = −0,87). En los campos que se copian del mensaje —nombre, zona y presupuesto— los dos escenarios superan el 96 % y no difieren. Las diferencias se concentran en los campos que requieren un juicio: la intención (31,1 % en B), la urgencia (65,6 %) y, en menor medida, el tipo de operación (84,4 %). El error de intención de B es sistemático: en 48 de los 58 casos con intención de referencia máxima (1,0), el modelo asignó un nivel menor, casi siempre 0,7 (31 casos). Por ejemplo, en L003 («necesito alquilar un local chico. Mi presupuesto es de 500 mil pesos mensuales. Lo antes posible»), el mensaje expresa una necesidad concreta con presupuesto, que la rúbrica califica con intención 1,0, y el sistema la calificó con 0,7. En urgencia, el error más frecuente fue el inverso: en 16 casos sin indicios de urgencia (0,1) el sistema asignó 0,4. En tipo de operación, B asignó «venta» a 8 consultas generales sin operación definida y a 5 consultas de compra.

## 5.4 Precisión de clasificación (H3)

**Tabla 15**

*Precisión de clasificación por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Casos con prioridad correcta | 82,2 % (IC 95 % Wilson: 73,1 % – 88,8 %) | 62,2 % (IC 95 % Wilson: 51,9 % – 71,5 %) |
| Diferencia B − A | — | −20,0 pp (IC 95 % Newcombe: −31,2 – −8,1) |
| Prueba de McNemar mid-p | — | p = 0,0013 |
| Diferencia respecto de la línea de base | +18,9 pp (IC 95 % Newcombe: 6,8 – 30,4); McNemar mid-p p = 0,0029 | −1,1 pp (IC 95 % Newcombe: −16,6 – 14,5); McNemar mid-p p = 0,89 |

*Nota.* n = 90. Tabla pareada: ambos correctos 49, solo B 7, solo A 25, ninguno 9. La línea de base asigna a todos los casos la prioridad más frecuente del ground truth (alta, 57 de 90 casos), con lo que acierta el 63,3 % (IC 95 % Wilson: 53,0 % – 72,6 %). Es un análisis descriptivo, agregado después del registro previo del plan de análisis (sección 3.9), y no interviene en la decisión de la Tabla 18.

> PENDIENTE: los valores de la línea de base son de las corridas piloto con qwen2.5:7b. Reemplazarlos con la salida del script sobre las corridas definitivas (mismo formato; la línea de base depende solo del ground truth, así que el 63,3 % no cambia).

**Tabla 16**

*Matrices de confusión de la prioridad*

| Ground truth | A: baja | A: media | A: alta | B: baja | B: media | B: alta | B: sin prioridad |
|---|---|---|---|---|---|---|---|
| Baja (n = 9) | 9 | 0 | 0 | 9 | 0 | 0 | 0 |
| Media (n = 24) | 6 | 16 | 2 | 2 | 17 | 5 | 0 |
| Alta (n = 57) | 0 | 8 | 49 | 2 | 25 | 30 | 0 |

*Nota.* «Sin prioridad» corresponde a casos que B derivó a revisión manual o no terminó; no hubo ninguno.

El sistema asignó la prioridad correcta en el 62,2 % de los casos, por debajo de la meta del 80 % y del 82,2 % del evaluador manual; la diferencia de −20,0 puntos es significativa. Los dos escenarios tienden a subestimar la prioridad, pero con distinta magnitud: B clasificó como media 25 de los 57 casos de prioridad alta, y A, 8. Ambos clasificaron correctamente los 9 casos de prioridad baja.

Como el ground truth está concentrado en la prioridad alta (57 de 90 casos), una regla que asignara «alta» a todos los casos acertaría el 63,3 %. El evaluador manual supera esa línea de base por 18,9 puntos, con una diferencia significativa; el sistema queda 1,1 puntos por debajo, sin diferencia significativa. En precisión simple, por lo tanto, el sistema no supera a la regla trivial. Las medidas que no dependen de la proporción de cada clase matizan ese resultado: el kappa de Cohen frente al ground truth es de 0,68 para A y de 0,39 para B (0 para la línea de base), y la exactitud balanceada, de 84,2 % y 74,5 % (33,3 % para la línea de base). El sistema sí distingue entre prioridades —acierta los 9 casos de prioridad baja y 17 de los 24 de prioridad media—, pero lo hace a costa de errores en la prioridad alta, que es la más frecuente del corpus. La causa de esos errores se analiza en la sección 5.8.

## 5.5 Eficiencia operativa (H4)

En el Escenario B, 97 de los 100 casos completaron el flujo sin intervención humana y sin errores registrados en la tabla workflow_errors, según la definición de la sección 3.4 (97,0 %; IC 95 % Wilson: 91,5 % – 99,0 %). Los 90 casos no duplicados fueron clasificados y tuvieron su seguimiento programado, sin derivaciones a revisión manual, sin errores de workflow y sin agotar el tiempo de espera, en las tres corridas. Los 3 casos restantes son los duplicados que el sistema no detectó (sección 5.6), que se registraron como leads nuevos en lugar de alcanzar el estado final esperado. Sobre los 90 casos originales, sin los duplicados que ya se evalúan en H5, la proporción es de 90 de 90 (100 %; IC 95 % Wilson: 95,9 % – 100 %; análisis descriptivo, sección 3.9).

## 5.6 Detección de duplicados (H5)

**Tabla 17**

*Detección de duplicados por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Sensibilidad | 10/10 = 100 % (IC 95 % Wilson: 72,2 % – 100 %) | 7/10 = 70 % (IC 95 % Wilson: 39,7 % – 89,2 %) |
| Falsos positivos | 0/90 = 0 % (IC 95 % Wilson: 0 % – 4,1 %) | 0/90 = 0 % (IC 95 % Wilson: 0 % – 4,1 %) |

*Nota.* Por el tamaño del subgrupo de duplicados, H5 puede alcanzar como máximo el nivel «compatible con la meta» (sección 3.3.2).

El sistema detectó los 7 duplicados que repiten el mensaje original, idéntico o con cambios de formato: mayúsculas y signos, tildes, prefijo o cero en el teléfono, un email agregado u otro canal de contacto. En cambio, no detectó los 3 en que el mismo cliente vuelve a escribir con otro texto (L082, L093 y L098). El evaluador manual detectó los 10. Ninguno de los dos escenarios marcó como duplicado un caso original. Los resultados fueron idénticos en las tres corridas.

## 5.7 Decisión sobre las hipótesis

**Tabla 18**

*Decisión sobre las hipótesis específicas según el criterio de la Tabla 8*

| Hipótesis | Meta | Estimación (IC 95 %) | p ajustado (Holm) | Decisión |
|---|---|---|---|---|
| H1 | Reducción mediana ≥ 60 % | 94,6 % (94,1 % – 95,1 %) | 7,8 × 10⁻¹⁶ | Respaldada |
| H2 | ≥ 85 % | 79,4 % (76,5 % – 82,4 %) | 1,2 × 10⁻¹⁰ (a favor de A) | No respaldada |
| H3 | ≥ 80 % | 62,2 % (51,9 % – 71,5 %) | 0,0013 (a favor de A) | No respaldada |
| H4 | ≥ 70 % | 97,0 % (91,5 % – 99,0 %) | No aplica | Respaldada |
| H5 | Sensibilidad ≥ 90 % | 70,0 % (39,7 % – 89,2 %) | No aplica | No respaldada |
| HG | Regla por dimensiones (sección 3.2) | Tiempo y eficiencia respaldadas; precisión no respaldada | — | Parcialmente respaldada |

*Nota.* En H2 y H3 el contraste es significativo, pero en la dirección contraria a la postulada: el escenario manual supera al automatizado. Por eso la dimensión de precisión del procesamiento, además de no estar respaldada, es desfavorable al sistema.

## 5.8 Análisis secundarios

Los análisis de esta sección son exploratorios y no tienen carácter confirmatorio (sección 3.9).

Precisión de clasificación por categoría de caso. En los casos completos, A clasificó correctamente el 90,0 % (IC 95 % Wilson: 74,4 % – 96,5 %; n = 30) y B, el 50,0 % (33,2 % – 66,8 %). En los parciales, A el 77,5 % (62,5 % – 87,7 %; n = 40) y B el 67,5 % (52,0 % – 79,9 %). En los ambiguos, A el 80,0 % (58,4 % – 91,9 %; n = 20) y B el 70,0 % (48,1 % – 85,5 %). La brecha entre escenarios es mayor en los casos completos, que son los que tienen más casos de prioridad alta en el ground truth (28 de 30).

Estabilidad del Escenario B entre corridas. 88 de los 90 casos (97,8 %; IC 95 % Wilson: 92,3 % – 99,4 %) recibieron la misma prioridad en las tres corridas; el kappa de Fleiss, tomando las corridas como evaluadores, fue de 0,98. El desvío estándar del score por caso tuvo una mediana de 0 y un máximo de 0,098. La detección de duplicados y la cantidad de casos completados fueron idénticas en las tres corridas. Con temperatura 0,1, el modelo local respondió de forma casi determinista.

Origen de los errores de clasificación de B. De los 34 casos que B clasificó mal, 29 se corrigen al reemplazar la intención asignada por su valor de referencia, 6 al reemplazar la urgencia y 2 al reemplazar la completitud (un mismo caso puede corregirse por más de un componente). El error de clasificación del sistema proviene, por lo tanto, casi por completo de la estimación de la intención, y no del cálculo del score ni de los umbrales, que el sistema aplica sin error.

Comparación con un extractor por reglas. La Tabla 19 compara los dos escenarios con un programa que aplica las tablas B1 a B3 del Anexo B mediante palabras clave y expresiones regulares, sin modelo de lenguaje (sección 3.9).

**Tabla 19**

*Precisión del extractor por reglas frente a los escenarios A y B*

| Medida | Extractor por reglas | Escenario A | Escenario B |
|---|---|---|---|
| Nombre | 100,0 % | 98,9 % | 100,0 % |
| Zona | 97,8 % | 98,9 % | 96,7 % |
| Tipo de operación | 97,8 % | 94,4 % | 84,4 % |
| Presupuesto | 98,9 % | 96,7 % | 98,9 % |
| Urgencia | 91,1 % | 92,2 % | 65,6 % |
| Intención | 97,8 % | 77,8 % | 31,1 % |
| Precisión de extracción global | 97,2 % | 93,1 % | 79,4 % |
| Precisión de clasificación | 95,6 % | 82,2 % | 62,2 % |

*Nota.* n = 90 casos no duplicados; mismas reglas de corrección para las tres columnas. Análisis exploratorio, agregado después del registro previo. Por categoría, el extractor por reglas clasificó correctamente 30 de 30 casos completos, 38 de 40 parciales y 18 de 20 ambiguos. Elaboración propia con scripts/extractor_reglas.py.

El extractor por reglas supera a los dos escenarios en casi todos los campos y en la clasificación. El resultado era esperable por la forma en que se construyó el ground truth: sus valores se derivan de una rúbrica de expresiones literales (sección 3.5), de modo que un programa que aplica esa misma rúbrica coincide con ellos casi por construcción. Sus errores se concentran en los casos ambiguos, que son los que más se apartan de las expresiones previstas.
