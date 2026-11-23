# Simulación del tribunal — 23/11/2026

Ensayo de la defensa: tres evaluadores con enfoques distintos leen la tesis (`tesis/documento/`, versión del
23/11) y anotan lo que preguntarían. Complementa `revision_2026-11-23.md`: no repite sus hallazgos, salvo
cuando una pregunta del tribunal los toca (se indica el código, p. ej. «ver A1»).

**Importante.** Los números citados son los de las corridas piloto con qwen2.5:7b (Cap. 5 actual). Varias
preguntas hay que volver a mirarlas cuando estén las corridas definitivas (A3): pueden reforzarse o desaparecer.

Cómo leerlo:

- **Gravedad**: **Grave** = si no hay buena respuesta, puede bajar la nota por sí sola · **Resoluble** =
  se arregla con un párrafo, un dato o un cálculo · **De criterio** = opinión del evaluador; alcanza con
  responder con seguridad.
- **Qué lo dejaría conforme**: lo que el evaluador necesita ver u oír para dar el punto por cerrado.
- **Respuesta sugerida**: borrador para preparar la defensa. Revisarla con el equipo; no decir nada que no
  sea cierto.
- Columna **Decisión** (como en la revisión): «cambiar texto», «hacer cálculo», «solo preparar respuesta»
  o «no hace falta».

---

## Evaluador 1 — Metodológico

Mira el diseño del experimento, la validez de las conclusiones y la honestidad del análisis.

| Código | Gravedad | Pregunta / objeción | Qué lo dejaría conforme | Respuesta sugerida | Decisión |
|---|---|---|---|---|---|
| T1 | **Grave** | «En el ground truth, 57 de los 90 casos son de prioridad alta. Un sistema que dijera *alta* siempre acertaría el 63,3 %. El suyo acertó el 62,2 %. ¿Qué aporta la clasificación?» | Que la tesis informe una **línea de base trivial** (clase mayoritaria) junto a H3, y que el resultado definitivo la supere o que se discuta por qué no. | «Tiene razón, y lo agregamos al Cap. 5 como referencia. Con qwen el sistema no supera a la clase mayoritaria; el error está casi todo en la intención (5.8). [Con Gemini: dar el número.] Además, el corpus está cargado hacia casos con intención explícita, por eso hay tantos de prioridad alta.» | **Hecho (23/11):** línea de base en el script (`analisis_estadistico.py`), en la Tabla 15 y 5.4, y declarada en 3.9 como análisis agregado después del registro. Valores provisorios (piloto). |
| T2 | **Grave** | «Después de ver los errores de las corridas piloto **sobre este mismo corpus**, cambiaron el prompt y la regla de duplicados, y la regla nueva detecta justo los 3 duplicados que fallaron (L082, L093, L098). ¿No están ajustando el sistema al examen?» | Que el desvío diga explícitamente que el corpus dejó de ser «no visto», y que se mida el sistema corregido en **casos nuevos**: por ejemplo, 20–30 casos generados con otra semilla y **sin mirarlos antes**. Si no da el tiempo, declararlo como amenaza a la validez interna en 3.11 y en el Cap. 6. | «Las correcciones copian la rúbrica cerrada el 21/10, antes del experimento; no se ajustó nada caso por caso. Pero reconocemos que el corpus ya no es nuevo para el sistema, y por eso [lo medimos con N casos nuevos / lo declaramos como limitación].» | |
| T3 | **Grave** | «Se descartó una ejecución completa por Gmail vencido. En esa ejecución H4 daba 69 %, **debajo de la meta**. En la que conservaron da 97 %. ¿Cómo sé que no descartaron la que no les convenía?» | Que el criterio de descarte esté escrito **antes** de ver H4 (o que se justifique por qué un fallo del entorno no es un fallo del sistema), y que se informen **las dos**. Ya está en el desvío 4; falta defenderlo. Con A2 (emails simulados) el problema no se repite en las definitivas. | «La falla fue de una credencial vencida del entorno, no del sistema evaluado; la clasificación fue la misma (79,8 % vs 79,4 %). Informamos el 69 % justamente para que se vea. Igual, es un riesgo operativo real y por eso está en el Cap. 7 (verificar credenciales).» | |
| T4 | **Grave** | «La intención se define con una regla mecánica (Tabla B3: si hay presupuesto → 1,0; si hay tipo y zona → 0,7…) y la urgencia por **expresiones literales** (Tabla B2). Eso se programa con un `if` y una lista de palabras. ¿Para qué un modelo de lenguaje? ¿Probaron un baseline con reglas?» | Una **línea de base por reglas** (intención calculada a partir de los campos ya extraídos + urgencia por palabras clave) medida sobre el mismo corpus. O, como mínimo, una respuesta clara de por qué el LLM sigue siendo necesario. | «El LLM hace falta para *extraer* los campos de texto libre (zona, presupuesto con "lucas" o "verdes", operación implícita); ahí anduvo bien (>96 %). Lo que falló es dejarle al LLM la *aplicación de la regla*. La conclusión práctica es que la intención debería calcularse en código a partir de lo extraído: es la mejora más directa (Cap. 7).» ⚠️ Si el equipo coincide, conviene **decirlo así en el Cap. 6/7**: es un hallazgo, no una debilidad. | |
| T5 | Resoluble | «El corpus lo generó un script con plantillas ("Lo antes posible", "estoy viendo opciones") y las mismas frases de la rúbrica. En 1.3 dicen que aportan evidencia sobre *español informal*. ¿Es español informal real?» | Bajar el tono de la afirmación de 1.3 y 2.10: es español **sintético** con rasgos informales, no habla real. | «Es una limitación ya declarada (3.3.1, 3.11). Ajustamos la frase de 1.3 para no presentar el corpus como habla real.» | |
| T6 | Resoluble | «La completitud cuenta presupuesto y zona, y la intención también sube con presupuesto y zona. ¿No están contando dos veces lo mismo?» | Reconocer la superposición y explicar por qué se mantuvo (o declararla en 2.7). | «Sí, se superponen. La intención mide *qué* pide el cliente y la completitud *si podemos contactarlo y ofrecerle algo*. Los pesos son de inicialización y su calibración con datos reales está en el Cap. 7.» | |
| T7 | Resoluble | «Con sus umbrales, un cliente que da presupuesto, zona y operación pero **no deja email** y no menciona plazos queda en *media* (0,40 + 0,03 + 0,25 = 0,68). ¿Tiene sentido comercial?» | Que el equipo haya hecho el cálculo y tenga una postura. | «Es un efecto de los umbrales: sin urgencia, la prioridad alta exige los seis datos. Lo detectamos y es uno de los puntos de la calibración (Cap. 7). El agente igual ve el desglose en el panel (4.7).» | |
| T8 | De criterio | «En H1 el escenario manual incluye calcular el score a mano con la fórmula. Una inmobiliaria real no hace eso. ¿No inflan el tiempo manual?» | Respuesta clara. | «El escenario manual hace la misma tarea que el sistema, para que la comparación sea justa en precisión. Y el tiempo no incluye la espera en cola, que en la práctica es horas: eso favorece al manual (3.4). Aun sacando el cálculo, la diferencia sería de órdenes de magnitud.» | |

---

## Evaluador 2 — Técnico (programación)

Es la Tecnicatura en Programación: esperen preguntas sobre ingeniería de software, no solo sobre el experimento.

| Código | Gravedad | Pregunta / objeción | Qué lo dejaría conforme | Respuesta sugerida | Decisión |
|---|---|---|---|---|---|
| T9 | **Grave** | «En la nota de la Tabla 12 dicen que el sistema se ejecutó "desde una copia del repositorio sin control de versiones". Para una carrera de programación, ¿cómo no usaron git?» | Que las corridas definitivas se hagan **desde un commit** y se cite su hash en 5.1. El repositorio ya tiene git (`15e4b65`). | «Las corridas piloto se hicieron en otra máquina, desde una copia; por eso usamos la huella SHA-256 de los workflows. Las definitivas se corrieron desde el commit X.» | |
| T10 | Resoluble | «¿Por qué n8n y no una aplicación en Python o Node? ¿Cómo se testea y se versiona lógica que vive dentro de nodos de un JSON?» | Saber justificar la elección y mostrar cómo resolvieron el testing. | «Bajo código para que una PyME pueda mantenerlo, integraciones ya hechas (Twilio, Gmail, Discord) y ejecución local sin licencia (2.10). Para el testing extraemos el JS de los nodos y lo probamos fuera del motor: 135 pruebas (4.9). Los workflows se versionan como JSON en el repositorio.» Tener abierto `tests/wf_logic.test.js` por si piden verlo. | |
| T11 | Resoluble | «¿El chatbot de WhatsApp se evaluó en el experimento?» | Respuesta honesta y que quede claro en el texto. | «No: el experimento envía los 100 casos al webhook de ingesta (3.7). WF-WA se verificó con la prueba de punta a punta (4.9), pero su desempeño no se midió.» Verificar que 1.6 o 3.11 lo digan; si no, agregar una línea. | |
| T12 | Resoluble | «¿Cuánto cuesta por mes con Gemini pago para una PyME con, digamos, 100 consultas por día? Dicen que es "accesible en costo" (2.10).» | Un número: tokens promedio por consulta × precio × volumen. Hoy la tesis **no da ninguna cifra**. | Calcular con los tokens reales de las corridas definitivas con Gemini y agregar una o dos líneas en 4.4 o 6.3. | |
| T13 | Resoluble | «Cualquier agente ve todos los leads. ¿Eso cumple la Ley 25.326?» (ver **B4**) | Arreglado o declarado. | Si no se arregla: «Es una limitación del prototipo, declarada en 4.7; en producción cada agente vería solo sus leads.» | |
| T14 | De criterio | «Si mañana entran 10.000 consultas por día, ¿qué se rompe primero?» | Que sepan nombrar el cuello de botella. | «La llamada al modelo de lenguaje: cuota y latencia. Después, una sola instancia de n8n procesando en secuencia. n8n tiene modo con colas (4.7, 7.3), que no evaluamos.» | |
| T15 | De criterio | «La duplicación usa palabras clave ("alquilar", "depto"…). ¿Por qué no usar el mismo LLM o embeddings?» | Respuesta breve. | «Ya está en el Cap. 7 como mejora. Se eligieron palabras clave por costo y porque no se quería una llamada al modelo para cada mensaje antes de saber si es un duplicado.» | |

---

## Evaluador 3 — Escéptico / visión de negocio

Lee el resumen y las conclusiones y se pregunta si una inmobiliaria lo usaría.

| Código | Gravedad | Pregunta / objeción | Qué lo dejaría conforme | Respuesta sugerida | Decisión |
|---|---|---|---|---|---|
| T16 | **Grave** | «Su sistema es más rápido, pero clasifica peor que una persona. ¿Por qué una inmobiliaria lo usaría?» | Una respuesta que no esquive el resultado. Si con Gemini mejora, mostrarlo; si no, defender el valor de la velocidad y de la trazabilidad. | «Porque hoy la alternativa real no es una persona que responde en 59 segundos, sino una que responde en horas (Oldroyd et al., 2011). El sistema contesta y deja todo registrado al instante, y el agente revisa la prioridad con el desglose en el panel. La clasificación tiene una causa identificada y una corrección concreta (T4).» | |
| T17 | Resoluble | «Los pesos del scoring los sugirió Gemini y la intención la mide Gemini. ¿No es circular?» | Ya está declarado (3.5, A.3). Saber responderlo en una frase. | «Sí, y por eso no presentamos H3 como validación de los pesos: mide si el sistema aplica su propia regla. La validación comercial necesita datos de conversión reales (Cap. 7).» Completar antes el **A9** (fecha y versión de la consulta). | |
| T18 | Resoluble | «Las metas (85 %, 80 %, 70 %) ¿de dónde salen?» | Ya está en 3.2 («criterios de aceptación de un MVP»). | «Las fijamos nosotros antes del experimento como criterios de aceptación; no hay un estándar publicado. Por eso además informamos el intervalo y la comparación con el manual.» | |
| T19 | De criterio | «¿Lo probaron con alguna inmobiliaria real, aunque sea para que lo miren?» | Sinceridad. | Si hubo alguna conversación informal, mencionarla sin exagerar (la auditoría ya objetó «revisado con profesionales»). Si no, decir que es el primer paso del trabajo futuro (7.2). | |

---

## Las 8 preguntas que hay que tener ensayadas sí o sí

1. **T1** — ¿Por qué el sistema no supera a decir «alta» siempre?
2. **T4** — ¿Para qué un LLM, si la regla de intención se programa con un `if`?
3. **T2** — ¿No ajustaron el sistema al mismo corpus con el que lo evalúan?
4. **T3** — ¿Por qué descartaron la corrida en la que H4 no se cumplía?
5. **T16** — ¿Por qué una inmobiliaria lo usaría si clasifica peor?
6. **A1 / A6** (de la revisión) — ¿Quién hizo el escenario manual y vio el ground truth?
7. **T9** — ¿Por qué no hay commit de las corridas?
8. **T17** — Circularidad de Gemini en los pesos y en la medición.

## Cambios en el texto que salen de esta simulación

Además de lo que ya está en la revisión, en orden de impacto:

1. **Cap. 5:** agregar la línea de base de clase mayoritaria junto a H3 (T1). Es una línea en el script de
   análisis y una fila en la Tabla 15.
2. **Cap. 5.1 / 3.11:** declarar que el prompt y la regla de duplicados se corrigieron viendo errores del mismo
   corpus; si se puede, medir el sistema corregido en casos nuevos (T2).
3. **Cap. 6 y 7:** presentar como hallazgo que el LLM extrae bien y aplica mal la regla, y que la intención
   debería calcularse en código (T4). Si hay tiempo, medir esa variante como análisis secundario.
4. **Cap. 1.3 y 2.10:** bajar el tono de «español informal» a «español sintético con rasgos informales» (T5).
5. **Cap. 4.4 o 6.3:** una estimación del costo mensual con Gemini pago (T12).
6. **Cap. 5.1:** hash del commit de las corridas definitivas (T9).
7. **Cap. 1.6 o 3.11:** aclarar que el chatbot de WhatsApp no se evaluó en el experimento (T11).
