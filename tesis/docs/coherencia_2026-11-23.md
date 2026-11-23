# Revisión de coherencia — 23/11/2026

Control cruzado de la tesis (`tesis/documento/`, versión del 23/11): números, citas, tablas y figuras,
remisiones a secciones y contradicciones entre capítulos. Complementa `revision_2026-11-23.md` y
`simulacion_tribunal_2026-11-23.md`.

Igual que en la revisión: cada hallazgo tiene un código, y en la columna **Decisión** el equipo anota qué
hace y quién lo toma.

---

## 1. Lo que está bien (verificado)

- **Números del Cap. 5.** Corrí `analisis_estadistico.py` sobre `experimento/planilla_consolidada_provisoria.csv`
  y **todos** los valores de las tablas 13 a 18 y de la sección 5.8 coinciden con la salida del script.
  También verifiqué con la planilla las cifras del texto: 48 de 58 casos con intención de referencia 1,0
  subestimados (31 en 0,7), 16 casos de urgencia 0,1 llevados a 0,4, 57 casos de prioridad alta (28 de
  ellos completos) y 29/6/2 en la descomposición de errores.
- **Cuentas internas.** Las tablas 15 y 16 cierran entre sí (56 y 74 aciertos; 49 + 7 + 25 + 9 = 90), y la
  precisión global de la Tabla 14 es el promedio de los seis campos. Los p ajustados de la Tabla 18 son los
  de Holm sobre los de las tablas 13 a 15.
- **Umbrales de 3.3.2.** 80 de 90 y 79 de 100 son, efectivamente, los mínimos para que el límite inferior
  de Wilson alcance el 80 % y el 70 %.
- **Resumen, Abstract y Cap. 6** usan los mismos números que el Cap. 5 (94,6 %; 3,3 s frente a 59 s;
  97 %; 79,4 % frente a 93,1 %; 62,2 % frente a 82,2 %; 7 de 10; 29 de 34; 97,8 %; kappa 0,98).
- **Citas.** Las 50 citas del texto tienen su entrada en `08_referencias.md`, y las 50 referencias se citan
  en el texto. Falta solo la de Claude (ya está en la revisión como **A8**).
- **Tablas y figuras.** Están numeradas de forma correlativa (Tablas 1–18, Figuras 1–4, Tablas B1–D2) y las
  cuatro imágenes existen en `docs/diagramas/`.
- **Remisiones.** Todas las «sección X.Y» del texto apuntan a secciones que existen.
- **Terminología.** «Precisión de clasificación» se usa igual en todo el texto (la nota de la Tabla 5
  lo promete). «Accuracy» solo aparece en el Abstract.

---

## 2. Contradicciones entre capítulos

| Código | Sev. | Hallazgo | Dónde | Recomendación | Decisión |
|---|---|---|---|---|---|
| C1 | **Alto** | La tesis dice que el sistema tiene **nueve workflows**, pero el repositorio tiene **diez**: falta **WF-9 «API de propiedades y conversación»**. Tampoco aparecen en la Tabla 9 las tablas **`propiedades`, `propiedad_fotos` y `zonas`**, aunque 4.6 cita «la tabla `zonas`». La búsqueda de propiedades que hace WF-4 para los emails no se describe en ningún lado. | 4.3 (texto y Tabla 10), 4.2 (Tabla 9), 6.1 (objetivo 2), Anexo C.1 | Agregar WF-9 a la Tabla 10, las tres tablas a la Tabla 9 y una oración sobre las propiedades sugeridas en 4.3. Cambiar «nueve» por «diez» en 4.3, 6.1 y C.1. Si el tribunal abre el repositorio, es lo primero que se ve. | **Hecho (23/11):** WF-9 en la Tabla 10 y en 4.7; WF-4 actualizado; tres tablas en la Tabla 9; párrafo sobre el catálogo en 4.3; «diez» en 4.3, 6.1 y C.1. Figura 2 (ER) actualizada con `propiedad_fotos` y `zonas`, y su nota aclara qué tablas auxiliares se omiten. |
| C2 | **Alto** | Los Cap. 6.2 y 6.3 dicen que la detección de duplicados **no reconoce las reformulaciones**, pero 4.6 describe la regla nueva de 24 horas, que justamente las reconoce. Es cierto para las corridas piloto, no para el sistema descrito. | 6.2 («el criterio del hash no reconoce…»), 6.3 (tercera observación) | Reescribir con los resultados de H5 de las corridas definitivas. Ya cubierto por **A3**; lo anoto para que no se olvide en el Cap. 6. | |
| C3 | **Alto** | **Qué modelo se evaluó.** Los Cap. 1.6, 4.1, 4.3 (Tabla 10: «extrae las entidades con Gemini») y 4.4 («El modelo utilizado es `gemini-3.5-flash`») hablan de Gemini, mientras que el Resumen, el Abstract, el Cap. 5.1, el Cap. 6 y el Anexo C.3 hablan de qwen2.5:7b. Con el plan nuevo (Gemini principal y qwen de comparación), además, 3.7 dice que «la primera corrida es la corrida principal», sin decir de qué modelo. | 1.6, 3.7, 4.4, Resumen, Abstract, 5.1, 6, C.3 | Al reescribir tras **A3**: en 3.7, definir que la corrida principal es la primera de Gemini; en 4.4, decir que se evaluaron los dos modelos; en C.3, documentar las dos configuraciones (qwen tiene un límite de 1024 tokens de salida y Gemini, 4096). | |
| C4 | Medio | **Quién hizo el Escenario A.** El Cap. 3.8 ya dice que el escenario se repite con una persona externa, pero el Resumen, el Abstract («by a team member»), 5.1 (desvío 2) y 6.2 siguen diciendo que lo hizo una integrante del equipo. | Resumen, Abstract, 5.1, 6.2 | Reescribir después de **A1**. | |
| C5 | Medio | La introducción del Cap. 4 afirma que «todo lo que se describe […] se corresponde con la versión […] utilizada en el experimento». Hoy no es cierto: el prompt y la regla de duplicados cambiaron después de las corridas piloto. | Cap. 4, primer párrafo | Queda bien en cuanto las corridas definitivas se hagan con la versión actual. Revisarlo al cerrar **A3**. | |
| C6 | Medio | El desvío 2 de 5.1 dice que la condición del evaluador «se analiza como amenaza a la validez interna en el Capítulo 6», pero el Cap. 6 solo la menciona de pasada en 6.2. | 5.1, desvío 2 | Cambiar la remisión a la sección 3.11, que sí la analiza, o agregar dos líneas en 6.2. | **Hecho (23/11):** remite a 3.11 y a la comparación entre evaluadores de 3.9. Revisar al reescribir el desvío 2 tras A1. |
| C7 | Bajo | El Anexo C.1 lista `run_experiment.py` como script de envío del Escenario B, pero las corridas usaron `escenario_b.ps1` (desvío 5). | Anexo C.1 | Agregar `escenario_b.ps1` a la lista, aclarando que fue el usado. | **Hecho (23/11).** |
| C8 | Bajo | Las tablas **13, 14, 15, 16 y 17** no se mencionan en el texto: aparecen sin una frase que las presente. APA 7 pide que cada tabla se cite antes de aparecer. | Cap. 5 | Al reescribir el Cap. 5, agregar «(Tabla 13)», etc., en la primera oración de cada sección. | |

---

## 3. Corregido en esta revisión

| Qué | Dónde |
|---|---|
| La introducción del Cap. 3 decía que **todos** los análisis se fijaron antes del experimento; ahora aclara la excepción de la línea de base (3.9). | `03_metodologia.md`, primer párrafo |
| La Tabla 5 no se mencionaba en el texto; ahora se presenta en 3.4. | `03_metodologia.md`, 3.4 |
| 3.8 no decía la duración mínima de las pausas, pero el desvío 3 de 5.1 mide contra «15 minutos fijados en el instructivo». Ahora 3.8 lo dice. | `03_metodologia.md`, 3.8 |

---

## 4. Marcas pendientes en el texto

Quedan **7** marcas (`PENDIENTE` y `[VERIFICAR]`). Las que empiezan con `>` no salen en el Word, pero los
`[VERIFICAR]` **sí**, porque están dentro de un párrafo: hay que resolverlos antes de generar la versión
de entrega.

| Dónde | Marca | Va al Word | Relacionado |
|---|---|---|---|
| 3.5 | [VERIFICAR] revisión por consenso de urgencia e intención | **Sí** | A6 (a) |
| 5, inicio | PENDIENTE revisión ciega | No | A5 |
| 5, inicio | PENDIENTE (23/11) corridas definitivas | No | A3 |
| 5.1, desvío 2 | [VERIFICAR] la evaluadora no vio el ground truth | **Sí** | A1, A6 (b) |
| 5.4, Tabla 15 | PENDIENTE valores de la línea de base | No | T1 |
| Anexo A, A.2 | PENDIENTE herramienta, versión y fecha de la consulta a Gemini | No | A9 |
| Anexo C, C.1 | PENDIENTE repositorio público o copia entregada | No | Punto 12 de la auditoría |

---

## 5. Orden sugerido

1. **C1** ahora: no depende de las corridas y es lo más visible para un evaluador técnico.
2. **C6, C7**: son de una línea.
3. **C2, C3, C4, C5, C8**: juntos, cuando se reescriban los Cap. 5 y 6 con las corridas definitivas.
4. Antes de generar el Word de entrega: buscar `VERIFICAR` y `PENDIENTE` en `documento/` y que no quede
   ninguno.
