# Corpus del experimento

Generado por `scripts/generar_corpus.py` (semilla 20260927). **No editar a mano:** para cambiar un caso,
cambiar el script y volver a generar, así corpus, ground truth y huellas siguen siendo consistentes.

| Archivo | Para qué | Quién lo ve |
|---|---|---|
| `corpus.csv` | Entrada de `run_experiment.py`. Incluye categoría y grupo de duplicado. | Equipo |
| `ground_truth.csv` | Valores de referencia (rúbrica: `docs/rubrica_anexo_B.md`). La columna `nota` explica los casos dudosos. | Equipo |
| `escenario_A_plantilla.csv` | Planilla del evaluador manual, en el orden de presentación. | Evaluador del Escenario A |
| `anotacion_externa.csv` | Submuestra de 30 casos para el kappa de Cohen. | Anotador externo |
| `huellas.txt` | SHA-256 de cada archivo para el congelamiento (Cap. 3, 3.7). | Se cita en la tesis |
| `planilla_escenario_A.gs` | Script de Google Sheets con la práctica y los 100 casos: oculta cada mensaje hasta que el evaluador lo abre y registra t0, t1 y t_A_seg solo. Lo arma `scripts/generar_planilla_A.py`; el paso a paso está en su encabezado. | Equipo (lo pega en la planilla) |
| `practica/practica_plantilla.csv` | 5 casos de práctica, fuera del corpus (Cap. 3, 3.8). Escritos a mano, no los genera el script. | Evaluador del Escenario A |
| `practica/practica_respuestas.csv` | Respuestas de la práctica, con la explicación de cada una para la devolución. | Equipo (se muestran después de la práctica) |

Composición: 30 completos, 40 parciales, 20 ambiguos y 10 duplicados (7 con cambios de formato y 3 con el
texto reformulado). Todos los datos son ficticios: teléfonos `26155xxxxx` y emails `@example.com`.

Antes de congelar:
1. Revisar por consenso urgencia, intención y las notas del ground truth (Cap. 3, 3.5).
2. Volver a generar si se cambió algo, hacer commit y registrar las huellas en la tesis.
3. El evaluador del Escenario A y el anotador externo reciben **solo** su planilla.
