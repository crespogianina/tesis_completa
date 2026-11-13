---
title: "MarketFlow · Cambios respecto del repo tesis_completa"
subtitle: "Versión unificada al 12 de noviembre de 2026"
---

# Punto de partida

La versión unificada parte del último estado de `crespogianina/tesis_completa` en GitHub, la rama `main` en el commit `d00610b` (28/10, «Cap. 5 Resultados, versión del modelo...»). Después de esa fecha no hubo nuevos commits en GitHub. Si Gianina tiene cambios locales sin subir posteriores al 28/10, no están incluidos y hay que compararlos con esta lista.

**Ningún cambio altera la lógica de clasificación** (prompt, escala de urgencia e intención, fórmula del score y umbrales) **ni el corpus, el ground truth o la rúbrica.** Los cambios en los workflows son de compatibilidad o correcciones puntuales, que se detallan abajo.

# 1. Workflows de n8n (`tesis/n8n/workflows/`)

| Workflow | Cambio | ¿Afecta lo que ya estaba? |
|---|---|---|
| WF-1 Ingesta | Límite de envíos por origen en el webhook: 20 cada 10 minutos por IP, 100 sin IP identificable y HTTP 429 si se supera. Las llamadas con `X-API-Key` quedan exentas. **Viene de la rama `mejoras-post-experimento` de Gianina**, que no estaba en `main`. | No cambia la validación ni el hash de duplicados. Requiere la migración `2026-10-22_ingesta_limites.sql` y 4 variables nuevas en `.env` (`INGESTA_*`, con valores por defecto). |
| WF-2 Procesamiento IA | En los dos nodos que leen la respuesta del modelo se agregó una rama: si la respuesta ya llega como objeto JSON, como pasa con Ollama, se usa tal cual. | No. Con Gemini la respuesta llega como texto y sigue por el camino de siempre. Prompt, validación, reintento y score sin cambios. |
| WF-WA Chatbot | El mismo ajuste para leer la respuesta del modelo local. | No, con Gemini funciona igual. |
| WF-6 Obtener leads | Corrección del «lead fantasma»: cuando la consulta no traía filas, devolvía un ítem vacío que el panel mostraba como «Sin nombre». | Solo corrige ese caso. |

# 2. Modelo de lenguaje local (Ollama)

- Variable `LLM_LOCAL=true` en `.env`, con `OLLAMA_URL` y `OLLAMA_MODELO`. Al arrancar, `levantar.ps1` reemplaza en una copia de los workflows los nodos de Gemini de WF-2 y WF-WA por nodos de Ollama. Los JSON del repo siguen con Gemini.
- Con `LLM_LOCAL=false` o sin definir, todo funciona con Gemini como antes.
- `docker-compose.yml` suma un contenedor opcional de Ollama, que solo se levanta con el perfil `llm-local`.

# 3. Scripts de arranque y prueba (Windows)

**En la raíz del proyecto:**
- `INICIAR.cmd`: nuevo.
- `DETENER.cmd`: nuevo.
- `EJECUTAR.cmd`, `PANEL.cmd` y `LANDING.cmd`: modificados.
- `ESCENARIO_B.cmd`: nuevo.
- `EXPORTAR_ERRORES.cmd`: nuevo.
- `LEEME.txt`: actualizado.

**`tesis/scripts/levantar.ps1`:**
- aplica el modelo local;
- abre Ollama si está cerrado;
- espera que terminen las ejecuciones antes de borrar los datos de prueba (antes daba un error de FK en WF-5);
- los mensajes de la prueba nombran el modelo en uso, en lugar de decir siempre «Gemini».

**Scripts nuevos:**
- `iniciar.ps1`: precarga el modelo.
- `probar_twilio.ps1`.
- `escenario_b.ps1` y `escenario_b_completo.ps1`: versión en PowerShell de `run_experiment.py`, para correr el experimento sin instalar Python. Siguen las mismas reglas: un caso por vez, espera hasta la clasificación y límite de 300 s.
- `exportar_errores.ps1`.

**Pruebas nuevas:** `tests/e2e.py` (la prueba de punta a punta que corre PROBAR, 80 verificaciones), `tests/mock_gemini.py` y `tests/mock_ollama.py`.

`run_experiment.py`: envía `X-API-Key` para no chocar con el límite de envíos. **Viene de la rama de Gianina.**

# 4. Análisis del experimento — revisar con atención

`tesis/scripts/consolidar_planilla.py` tiene dos cambios:

1. **Caso de A sin tiempo registrado.** Si una fila del Escenario A no tiene `t_A_seg`, el caso queda fuera de H1 en lugar de cortar el script. Pasó con L068.
2. **Definición de H4.** Ahora usa `flujo_completo_b_estricto`, es decir, ningún error en `workflow_errors`, que es lo que dice la sección 3.4 del Cap. 3. La variante anterior, que solo miraba la clasificación, queda como columna secundaria (`flujo_clasif_B`). En la ejecución válida las dos dan 97 %, así que no cambia el resultado.

`analisis_estadistico.py` no cambió.

# 5. Panel (`marketflow-admin-hub`)

- **Desglose del score:** la tabla «Por qué esta prioridad» (intención, urgencia y completitud con sus pesos). **Viene de la rama de Gianina.** Su versión iba en `LeadDetailDialog.tsx`, que ya no existe en `main` desde el rediseño de la ficha, así que se adaptó como componente nuevo (`components/ficha/DesgloseScore.tsx`) en la pestaña Consulta de la ficha del lead.
- **Robustez:** se filtran los ítems sin id (el lead fantasma), y los ids, scores o fechas vacíos ya no generan «NaN». El teléfono se muestra con formato argentino.
- **Textos:** la página de error y las etiquetas de los componentes pasaron al español.
- **Paquete:** se llama «marketflow-panel». Se borraron `bun.lock`, `pnpm-lock.yaml`, `bunfig.toml` y `.lovable/`; queda `package-lock.json`.

# 6. Landing (`lead-flow-pro`)

- **Formulario:** valida los campos con mensajes claros, como «Ingresá tu nombre» o «Dejanos al menos un email o un teléfono».
- **Webhook:** `VITE_WEBHOOK_URL` vacía ya no rompe la URL del webhook (`||` en lugar de `??`).
- **Página de error y paquete:** página de error en español y la misma limpieza de archivos de Lovable que en el panel.

# 7. Escenario A

- `tesis/docs/escenario_A/`: guía del evaluador en .md, .docx y .pdf.
- `tesis/corpus/planilla_escenario_A_independiente.gs`: el script que quedó instalado en la planilla de Google Sheets. Es el mismo `planilla_escenario_A.gs` de Gianina, con los mismos casos y columnas, adaptado para funcionar desde un proyecto de Apps Script aparte. El original no se tocó.
- `tesis/experimento/escenario_A.csv`: la planilla completa del 5/11, tal como se exportó.
- `tesis/experimento/bitacora_escenario_A.md`: registra la aclaración de L063, el tiempo faltante de L068 y las pausas.

# 8. Escenario B y datos del experimento (`tesis/experimento/`)

- `resultados_B_r1..3.csv` y `resultados_db_B_r1..3.csv`: las 3 corridas válidas del 11/11, de 22:14 a 22:51, con el modelo local qwen2.5:7b.
- `descartadas_gmail_vencido/`: una ejecución anterior descartada porque la autorización de Gmail estaba vencida. Se conserva y está declarada en el Cap. 5.
- `planilla_consolidada_provisoria.csv`, `analisis_provisorio.txt`, `entorno.txt` y `revision_ciega.csv`.

**El Escenario B no se corrió con Gemini.** La corrida con Gemini que había empezado Gianina el 22/10 no se usa; está declarado como desvío en el Cap. 5.

# 9. Texto de la tesis (`tesis/documento/`)

| Archivo | Cambio |
|---|---|
| 00_resumen.md | Párrafo de resultados en español e inglés. Se menciona el modelo local. |
| 01_introduccion.md | Una línea: límite de envíos implementado. **Viene de la rama de Gianina.** |
| 03_metodologia.md | 3.3.1 y 3.5: el corpus y el ground truth se generaron con `generar_corpus.py`, con asistencia de IA, aplicando la rúbrica, en lugar de «por consenso de los tres integrantes». Se quitaron los `[COMPLETAR]`: el anotador externo no se hizo y se declara como limitación en 3.11. Quedó un `[VERIFICAR]` en 3.5. |
| 04_desarrollo.md | Límite de envíos y desglose del score (de la rama de Gianina). Párrafo nuevo sobre la opción de modelo local en 4.4. |
| 05_resultados.md | **Reescrito completo con los datos reales:** tablas 12 a 18, seis desvíos declarados en 5.1 y análisis secundarios. Quedó un `[VERIFICAR]` en 5.1. |
| 06_conclusiones.md | Pendientes reemplazados por los resultados: objetivos 3, 4 y 6, y respuesta a la pregunta de investigación en 6.2. |
| 07_recomendaciones.md | Dos recomendaciones nuevas: mejorar la estimación de la intención y vigilar la vigencia de las credenciales. Otra línea viene de la rama de Gianina. |
| 09_anexos.md | Anexo C.3 con el entorno real del experimento y la huella de la versión. |

Los capítulos 02, 08 (referencias) y 10 (Anexo D) no cambiaron.

# Dónde puede haber choques con lo que hizo Gianina

- Si siguió editando los capítulos 03, 05 o 06 en su copia local después del 28/10, va a haber diferencias con esta versión. Conviene comparar archivo por archivo antes de unificar.
- Si modificó workflows en n8n y los exportó, comparar los JSON de WF-1, WF-2, WF-6 y WF-WA.
- La rama `mejoras-post-experimento` ya está incorporada acá; no hace falta mergearla aparte.
