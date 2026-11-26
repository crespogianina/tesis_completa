# Capítulo 5. Resultados

Este capítulo presenta los resultados del experimento descrito en el Capítulo 3. Primero se informa cómo se ejecutó cada escenario y qué desvíos hubo respecto del procedimiento previsto (sección 5.1); luego, los resultados de cada hipótesis específica (secciones 5.2 a 5.6), la decisión sobre cada una según el criterio de la Tabla 8 (sección 5.7) y los análisis secundarios (sección 5.8). Todos los valores provienen de la ejecución de scripts/analisis_estadistico.py sobre la planilla consolidada (experimento/planilla_consolidada.csv; semilla 20260927, 10 000 remuestreos bootstrap); la interpretación de los resultados se reserva para el Capítulo 6.

> PENDIENTE: los campos de texto libre (nombre, zona y presupuesto) se evaluaron con la regla automática de la sección 3.4. Falta aplicar la revisión ciega del equipo (sección 3.5) sobre la planilla de las corridas definitivas y volver a correr el análisis. Puede modificar levemente los valores de esos tres campos y la precisión global de extracción; no modifica H1, H3, H4 ni H5.

## 5.1 Ejecución del experimento y desvíos del procedimiento

La Tabla 12 resume la ejecución de cada escenario.

**Tabla 12**

*Ejecución de los escenarios*

| Aspecto | Escenario A (manual) | Escenario B (automatizado) |
|---|---|---|
| Fechas de ejecución | 23 de noviembre de 2026, de 17:22 a 19:50 | 25 de noviembre de 2026: corrida 1 de 15:49 a 16:17, corrida 2 de 19:16 a 22:40 (con una pausa de la consola; desvío 4) y corrida 3 de 22:41 a 22:52 |
| Ejecutado por | Una persona externa al equipo (desvío 3) | n8n 2.12.2 y PostgreSQL 15.17 en Docker; WF-2 con el modelo local qwen2.5:7b servido por Ollama (temperatura 0,1, salida en formato JSON; desvío 1) |
| Versión evaluada | No aplica | Commit 2e65e7e de la rama experimento-definitivo; huella SHA-256 de los workflows y del esquema: 36c53a6a40315b79…, idéntica en las tres corridas |
| Sesiones o tandas | Dos sesiones, de 53 y 47 casos | Cada corrida, de forma continua desde la base vacía |
| Casos procesados | 100 / 100 | 100 / 100 en cada corrida |
| Casos no completados | — | 3 en cada corrida (L012, L017 y L088), derivados a revisión manual; ninguno con error de workflow ni sin terminar |

*Nota.* Los horarios corresponden a la hora de Argentina (UTC−3). En las corridas 2 y 3, el registro del entorno indica «con cambios sin commitear»: el único archivo modificado era experimento/entorno.txt, que el propio script de arranque reescribe; la huella de la versión confirma que el sistema evaluado fue el mismo en las tres corridas. Los registros de cada corrida están en experimento/qwen2.5_7b/.

Durante la ejecución se registraron los siguientes desvíos respecto del procedimiento de las secciones 3.6 a 3.8:

1. Modelo de lenguaje del Escenario B. El procedimiento original fijaba `gemini-3.5-flash` para las dos llamadas de WF-2. Una corrida piloto con ese modelo en el nivel gratuito de la API, iniciada el 22 de octubre, alcanzó 86 casos en un mes por el límite de cuota y no se completó. El 25 de noviembre, antes de ejecutar las corridas definitivas, el equipo fijó como resultado principal el modelo local qwen2.5:7b, servido por Ollama en la misma computadora, con la misma configuración de WF-2 (instrucciones, validación, reintento y derivación a revisión manual), la misma temperatura (0,1) y salida restringida a JSON, y registró la decisión en la sección 3.7. Los resultados de H2 y H3 corresponden, por lo tanto, al sistema configurado con ese modelo de 7 mil millones de parámetros, y no a Gemini, que sigue siendo la configuración prevista para el despliegue.
2. Correcciones después de las corridas piloto. Las corridas piloto —los 86 casos con Gemini y tres corridas completas con qwen2.5:7b el 11 de noviembre— revelaron dos diferencias entre el sistema y la rúbrica del Anexo B, cerrada el 21 de octubre, antes del experimento. (a) Las instrucciones del modelo no reproducían la regla de intención de la Tabla B3: definían los niveles con descripciones que mezclaban la urgencia, sin el orden de aplicación de las condiciones, y en la urgencia omitían «para este mes» y la regla del nivel mayor. (b) WF-1 reconocía como duplicado solo un mensaje idéntico del mismo contacto, mientras que la rúbrica incluye las reformulaciones. Se corrigieron las instrucciones copiando las reglas de la rúbrica, sin ajustes caso por caso; WF-1 pasó a reconocer como duplicada la consulta del mismo contacto dentro de 24 horas que no nombra otra operación, otro tipo de propiedad ni una zona de otro departamento (sección 4.6); y el reintento de WF-2 pasó a validar igual que el primer intento, de modo que un dato ausente o inválido deriva el lead a revisión manual en lugar de completarse con un valor por defecto (sección 4.4). Además, las corridas piloto con qwen2.5:7b se ejecutaron con envío real de emails, mientras que la sección 3.7 prevé la simulación; las corridas definitivas usaron EMAIL_SIMULACION=true, verificado por el script antes de cada corrida. Como las correcciones se hicieron después de observar los errores sobre el mismo corpus, los resultados de H2, H3 y H5 pueden estar sesgados a favor del sistema; esta amenaza se discute en la sección 3.11. Los resultados de las corridas piloto se conservan en experimento/ y no entran en el análisis.
3. Perfil del evaluador manual. La sección 3.8 preveía una persona ajena a la construcción del corpus y del ground truth, preferentemente con experiencia comercial en el sector. El Escenario A lo ejecutó el 23 de noviembre, de 17:22 a 19:50, una persona ajena al equipo y a la construcción del corpus y del ground truth, familiar de un integrante y sin experiencia en el sector inmobiliario, con su propia cuenta y sin acceso a las respuestas de referencia ni a las salidas del Escenario B. En la práctica, sus dudas se respondieron con un asistente de IA (Claude) a partir del contenido del instructivo. Durante los 100 casos le consultó dos dudas de procedimiento —el redondeo del score a dos decimales y una fórmula para calcularlo en una celda auxiliar—, sin consultas sobre la clasificación de ningún caso. Trabajó en dos sesiones, de 53 y 47 casos, con una pausa de 16 minutos, en lugar de sesiones de hasta 25 casos; el caso L027 registra 621 segundos, probablemente por una interrupción. Una primera ejecución del 5 de noviembre, completada por una integrante del equipo que no participó en la construcción del corpus ni del ground truth y que no los abrió antes de terminar, se usa como segundo evaluador en la comparación entre evaluadores (sección 5.8).
4. Interrupciones del Escenario B. La primera ejecución de la corrida 2 se interrumpió por un cuelgue de la computadora a las 16:23, con 14 casos registrados. Según la regla de la sección 3.7, es una falla del entorno: la corrida 2 se repitió completa desde la base vacía y la ejecución parcial se conserva en experimento/qwen2.5_7b/descartada_r2_corte_pc. La corrida 1, terminada y exportada a las 16:17, no se vio afectada. Durante la corrida 2 repetida, la ventana de la consola entró en modo de selección después del caso L078 y el script quedó en pausa de 19:24 a 22:38; el caso L078 había terminado normalmente (4,2 segundos) y la corrida siguió desde L079. La pausa no afecta los tiempos de B, que se miden con las marcas de la base de datos (sección 3.4).
5. Script de ejecución. El procedimiento preveía scripts/run_experiment.py. Como la computadora donde se ejecutó el sistema no tenía Python, se usó una versión en PowerShell del mismo procedimiento (scripts/escenario_b.ps1), con las mismas reglas de espera, el mismo límite por caso (300 segundos) y el mismo formato de salida.
6. Anotador externo. La medida de acuerdo con un anotador externo (sección 3.5) no se realizó. En su lugar, la sección 5.8 informa el acuerdo entre los dos evaluadores manuales y la exactitud de cada uno frente al ground truth.

## 5.2 Tiempo de respuesta (H1)

**Tabla 13**

*Tiempo de respuesta inicial por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Mediana (s) | 61,5 | 9,9 |
| Rango intercuartílico (s) | 53,0 – 88,8 | 6,9 – 20,3 |
| Reducción relativa mediana por caso | — | 84,6 % (IC 95 % bootstrap: 82,6 % – 86,8 %) |
| Prueba de Wilcoxon | — | W = 4,0, p = 2,2 × 10⁻¹⁶, r biserial = 1,00 |

*Nota.* n = 90 casos no duplicados. En B, el tiempo va desde la recepción del lead hasta el registro del evento ia_procesado (sección 3.4). Los 3 casos que B derivó a revisión manual se cuentan con el tiempo de A (sección 3.7), por lo que no aportan reducción.

El sistema registró la prioridad en una mediana de 9,9 segundos por caso, frente a 61,5 segundos del proceso manual. En 86 de los 90 pares el tiempo de B fue menor que el de A; en los 3 casos derivados a revisión manual los tiempos se igualan por definición, y en L091 el sistema tardó 31,4 segundos frente a 30 del evaluador. La reducción relativa mediana fue del 84,6 %, con un intervalo cuyo límite inferior (82,6 %) supera la meta del 60 %. Entre los 87 casos que el sistema clasificó, el tiempo varió entre 3,1 y 66,3 segundos.

## 5.3 Precisión de extracción (H2)

**Tabla 14**

*Precisión de extracción por campo y global*

| Campo | Escenario A | Escenario B | p ajustado (Holm) |
|---|---|---|---|
| Nombre | 97,8 % | 96,7 % | 0,69 |
| Zona | 100,0 % | 91,1 % | 0,012 |
| Tipo de operación | 97,8 % | 76,7 % | 4,4 × 10⁻⁵ |
| Presupuesto | 100,0 % | 95,6 % | 0,12 |
| Urgencia | 95,6 % | 67,8 % | 4,3 × 10⁻⁶ |
| Intención | 97,8 % | 34,4 % | 4,2 × 10⁻¹⁷ |
| Global | 98,1 % | 77,0 % (IC 95 % bootstrap: 72,8 % – 80,9 %) | Wilcoxon por caso: p = 1,8 × 10⁻¹⁴ |

*Nota.* n = 90 casos no duplicados, seis campos por caso (540 valoraciones por escenario). La comparación por campo (McNemar mid-p) es exploratoria (sección 3.9). Nombre, zona y presupuesto se evaluaron con la regla automática; ver la nota al comienzo del capítulo. Los 3 casos derivados a revisión manual cuentan como incorrectos en todos los campos.

La precisión global de extracción del sistema fue del 77,0 %, por debajo de la meta del 85 % y del 98,1 % del escenario manual; la diferencia es significativa y favorece a A (r biserial = −0,95). En nombre y presupuesto el sistema supera el 95 % y no difiere significativamente del evaluador. Las diferencias se concentran en los campos que requieren un juicio:

- Intención (34,4 %). El error es sistemático: en 34 de los 58 casos con intención de referencia máxima (1,0), el modelo asignó 0,7, y acertó en 14.
- Urgencia (67,8 %). El error más frecuente es el inverso: en 22 de los 29 casos sin indicios de urgencia (0,1), el sistema asignó 0,4.
- Tipo de operación (76,7 %). B asignó «venta» a 6 consultas sin operación definida y a 5 consultas de compra, y «consulta general» a 6 consultas de compra.
- Zona (91,1 %). Además de los 2 casos derivados a revisión manual que tenían zona, el sistema dejó la zona vacía en L009, la confundió con el destino de una compra en L028 (Maipú en lugar de Las Heras), registró «MZA» en L045 y conservó la ortografía del cliente en L049 («Godoi Cruz») y L063 («Guaymayen»). Estos dos últimos casos son los que la revisión ciega pendiente puede reclasificar.

## 5.4 Precisión de clasificación (H3)

**Tabla 15**

*Precisión de clasificación por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Casos con prioridad correcta | 94,4 % (IC 95 % Wilson: 87,6 % – 97,6 %) | 65,6 % (IC 95 % Wilson: 55,3 % – 74,6 %) |
| Diferencia B − A | — | −28,9 pp (IC 95 % Newcombe: −39,5 – −17,8) |
| Prueba de McNemar mid-p | — | p = 1,4 × 10⁻⁶ |
| Diferencia respecto de la línea de base | +31,1 pp (IC 95 % Newcombe: 20,9 – 41,2); McNemar mid-p p = 3 × 10⁻⁸ | +2,2 pp (IC 95 % Newcombe: −11,7 – 16,0); McNemar mid-p p = 0,76 |
| Kappa de Cohen frente al ground truth | 0,89 | 0,41 |
| Exactitud balanceada | 89,2 % | 70,7 % |

*Nota.* n = 90. Tabla pareada: ambos correctos 56, solo B 3, solo A 29, ninguno 2. La línea de base asigna a todos los casos la prioridad más frecuente del ground truth (alta, 57 de 90 casos), con lo que acierta el 63,3 % (IC 95 % Wilson: 53,0 % – 72,6 %), con kappa 0 y exactitud balanceada del 33,3 %. La línea de base, el kappa y la exactitud balanceada son análisis descriptivos, agregados después del registro previo del plan de análisis (sección 3.9), y no intervienen en la decisión de la Tabla 18.

**Tabla 16**

*Matrices de confusión de la prioridad*

| Ground truth | A: baja | A: media | A: alta | B: baja | B: media | B: alta | B: sin prioridad |
|---|---|---|---|---|---|---|---|
| Baja (n = 9) | 7 | 2 | 0 | 8 | 1 | 0 | 0 |
| Media (n = 24) | 0 | 22 | 2 | 3 | 14 | 7 | 0 |
| Alta (n = 57) | 0 | 1 | 56 | 1 | 16 | 37 | 3 |

*Nota.* «Sin prioridad» corresponde a los casos que B derivó a revisión manual (L012, L017 y L088).

El sistema asignó la prioridad correcta en el 65,6 % de los casos, por debajo de la meta del 80 % y del 94,4 % del evaluador manual; la diferencia de −28,9 puntos es significativa. El error principal de B es subestimar la prioridad alta: clasificó como media 16 de los 57 casos de prioridad alta, frente a 1 del evaluador.

Como el ground truth está concentrado en la prioridad alta, una regla que asignara «alta» a todos los casos acertaría el 63,3 %. El evaluador supera esa línea de base por 31,1 puntos, con una diferencia significativa; el sistema la supera por 2,2 puntos, sin diferencia significativa. En precisión simple, por lo tanto, el sistema no se distingue de la regla trivial. Las medidas que no dependen de la proporción de cada clase matizan ese resultado —kappa de 0,41 frente a 0 de la línea de base, y exactitud balanceada del 70,7 % frente al 33,3 %—: el sistema sí distingue entre prioridades, pero con errores frecuentes en la prioridad alta, que es la más numerosa del corpus. El origen de esos errores se analiza en la sección 5.8.

## 5.5 Eficiencia operativa (H4)

En el Escenario B, 97 de los 100 casos completaron el flujo sin intervención humana y sin errores registrados en la tabla workflow_errors, según la definición de la sección 3.4 (97,0 %; IC 95 % Wilson: 91,5 % – 99,0 %). Los 3 casos restantes (L012, L017 y L088) son casos originales que WF-2 derivó a revisión manual porque la respuesta del modelo no superó la validación en ninguno de los dos intentos; los mismos tres casos se derivaron en las tres corridas. No hubo errores de workflow ni casos sin terminar. Sobre los 90 casos originales, la proporción es de 87 de 90 (96,7 %; IC 95 % Wilson: 90,7 % – 98,9 %; análisis descriptivo, sección 3.9).

## 5.6 Detección de duplicados (H5)

**Tabla 17**

*Detección de duplicados por escenario*

| Medida | Escenario A | Escenario B |
|---|---|---|
| Sensibilidad | 8/10 = 80 % (IC 95 % Wilson: 49,0 % – 94,3 %) | 10/10 = 100 % (IC 95 % Wilson: 72,2 % – 100 %) |
| Duplicados de formato (n = 7) | 5/7 | 7/7 |
| Duplicados reformulados (n = 3) | 3/3 | 3/3 |
| Falsos positivos | 0/90 = 0 % (IC 95 % Wilson: 0 % – 4,1 %) | 0/90 = 0 % (IC 95 % Wilson: 0 % – 4,1 %) |

*Nota.* Por el tamaño del subgrupo de duplicados, H5 puede alcanzar como máximo el nivel «compatible con la meta» (sección 3.3.2). La regla de duplicados reformulados se incorporó después de las corridas piloto (desvío 2).

El sistema detectó los 10 duplicados, tanto los que repiten el mensaje con cambios de formato como los tres en que el mismo cliente vuelve a escribir con otro texto, y no marcó como duplicado ningún caso original. Los resultados fueron idénticos en las tres corridas. El evaluador manual detectó 8: no reconoció como duplicados L052, que repite la consulta de L027 con el teléfono escrito con el 0 de larga distancia, ni L073, que repite la de L066 en mayúsculas y con otra puntuación.

## 5.7 Decisión sobre las hipótesis

**Tabla 18**

*Decisión sobre las hipótesis específicas según el criterio de la Tabla 8*

| Hipótesis | Meta | Estimación (IC 95 %) | p ajustado (Holm) | Decisión |
|---|---|---|---|---|
| H1 | Reducción mediana ≥ 60 % | 84,6 % (82,6 % – 86,8 %) | 6,7 × 10⁻¹⁶ | Respaldada |
| H2 | ≥ 85 % | 77,0 % (72,8 % – 80,9 %) | 3,7 × 10⁻¹⁴ (a favor de A) | No respaldada |
| H3 | ≥ 80 % | 65,6 % (55,3 % – 74,6 %) | 1,4 × 10⁻⁶ (a favor de A) | No respaldada |
| H4 | ≥ 70 % | 97,0 % (91,5 % – 99,0 %) | No aplica | Respaldada |
| H5 | Sensibilidad ≥ 90 % | 100 % (72,2 % – 100 %) | No aplica | Compatible con la meta |
| HG | Regla por dimensiones (sección 3.2) | Tiempo y eficiencia respaldadas; precisión no respaldada | — | Parcialmente respaldada |

*Nota.* En H2 y H3 el contraste es significativo, pero en la dirección contraria a la postulada: el escenario manual supera al automatizado. Por eso la dimensión de precisión del procesamiento, además de no estar respaldada, es desfavorable al sistema. En H5, la estimación alcanza la meta, pero el límite inferior del intervalo (72,2 %) no la supera, por el tamaño del subgrupo.

## 5.8 Análisis secundarios

Los análisis de esta sección son exploratorios y no tienen carácter confirmatorio (sección 3.9).

Precisión de clasificación por categoría de caso. En los casos completos, A clasificó correctamente el 100 % (IC 95 % Wilson: 88,6 % – 100 %; n = 30) y B, el 76,7 % (59,1 % – 88,2 %). En los parciales, A el 90,0 % (76,9 % – 96,0 %; n = 40) y B el 55,0 % (39,8 % – 69,3 %). En los ambiguos, A el 95,0 % (76,4 % – 99,1 %; n = 20) y B el 70,0 % (48,1 % – 85,5 %). La brecha entre escenarios es mayor en los casos parciales.

Estabilidad del Escenario B entre corridas. 82 de los 87 casos clasificados en las tres corridas (94,3 %; IC 95 % Wilson: 87,2 % – 97,5 %) recibieron la misma prioridad en las tres; el kappa de Fleiss, tomando las corridas como evaluadores, fue de 0,94. El desvío estándar del score por caso tuvo una mediana de 0 y un máximo de 0,105. Los casos derivados a revisión manual, la detección de duplicados y la cantidad de casos completados fueron idénticos en las tres corridas.

Origen de los errores de clasificación de B. De los 28 casos clasificados que B clasificó mal, 21 se corrigen al reemplazar la intención asignada por su valor de referencia, 6 al reemplazar la urgencia y 3 al reemplazar la completitud (un mismo caso puede corregirse por más de un componente). El error de clasificación del sistema proviene, por lo tanto, sobre todo de la estimación de la intención, y no del cálculo del score ni de los umbrales, que el sistema aplica sin error.

Comparación con un extractor por reglas. La Tabla 19 compara los dos escenarios con un programa que aplica las tablas B1 a B3 del Anexo B mediante palabras clave y expresiones regulares, sin modelo de lenguaje (sección 3.9).

**Tabla 19**

*Precisión del extractor por reglas frente a los escenarios A y B*

| Medida | Extractor por reglas | Escenario A | Escenario B |
|---|---|---|---|
| Nombre | 100,0 % | 97,8 % | 96,7 % |
| Zona | 97,8 % | 100,0 % | 91,1 % |
| Tipo de operación | 97,8 % | 97,8 % | 76,7 % |
| Presupuesto | 98,9 % | 100,0 % | 95,6 % |
| Urgencia | 91,1 % | 95,6 % | 67,8 % |
| Intención | 97,8 % | 97,8 % | 34,4 % |
| Precisión de extracción global | 97,2 % | 98,1 % | 77,0 % |
| Precisión de clasificación | 95,6 % | 94,4 % | 65,6 % |

*Nota.* n = 90 casos no duplicados; mismas reglas de corrección para las tres columnas. Análisis exploratorio, agregado después del registro previo. Por categoría, el extractor por reglas clasificó correctamente 30 de 30 casos completos, 38 de 40 parciales y 18 de 20 ambiguos. Elaboración propia con scripts/extractor_reglas.py.

El extractor por reglas alcanza una precisión similar a la del evaluador manual y muy superior a la del sistema. El resultado era esperable por la forma en que se construyó el ground truth: sus valores se derivan de una rúbrica de expresiones literales (sección 3.5), de modo que un programa que aplica esa misma rúbrica coincide con ellos casi por construcción. Sus errores se concentran en los casos ambiguos, que son los que más se apartan de las expresiones previstas.

Comparación entre evaluadores manuales. La Tabla 20 compara la ejecución de la persona externa con la de la integrante del equipo (desvío 3) en los 90 casos no duplicados.

**Tabla 20**

*Acuerdo entre los dos evaluadores manuales y exactitud de cada uno frente al ground truth*

| Variable | Coincidencia entre evaluadores (IC 95 % Wilson) | Kappa de Cohen | Kappa ponderado | Persona externa vs. ground truth | Integrante del equipo vs. ground truth |
|---|---|---|---|---|---|
| Prioridad | 73/90 = 81,1 % (71,8 % – 87,9 %) | 0,66 | 0,81 | 85/90 = 94,4 % | 74/90 = 82,2 % |
| Urgencia | 83/90 = 92,2 % (84,8 % – 96,2 %) | 0,90 | 0,97 | 86/90 = 95,6 % | 83/90 = 92,2 % |
| Intención | 68/90 = 75,6 % (65,8 % – 83,3 %) | 0,60 | 0,78 | 88/90 = 97,8 % | 70/90 = 77,8 % |

*Nota.* Kappa ponderado cuadrático (Cohen, 1968). Elaboración propia con scripts/comparar_evaluadores.py.

Según la escala de Landis y Koch (1977), el acuerdo entre los dos evaluadores es casi perfecto en la urgencia y sustancial en la prioridad y en la intención. La persona externa obtuvo una precisión mayor que la integrante del equipo, sobre todo en la intención (97,8 % frente a 77,8 %). El resultado no apoya la sospecha de que conocer el sistema y los criterios de anotación favoreciera al evaluador del equipo (sección 3.9): el evaluador con más precisión fue el externo. Las dos ejecuciones difieren también en otras condiciones —la persona externa recibió las aclaraciones de la práctica con ayuda de un asistente de IA y trabajó tres semanas después—, por lo que la comparación no permite atribuir la diferencia a una sola causa.
