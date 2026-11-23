# Escenario A con la persona externa: qué hace el equipo

Complementa la sección 5 de `docs/revision_2026-11-23.md`. El instructivo para la persona es
`Instrucciones_evaluador_Escenario_A.pdf` (incluye al final la declaración que firma).

## Quién puede ser

- No integra el equipo, no participó en el corpus ni en el ground truth y no vio el repositorio, el panel ni la planilla del 5/11.
- Preferentemente con experiencia comercial inmobiliaria; si no, cualquier persona ajena al proyecto.
- Para el anotador externo de 30 casos (A4) conviene una persona distinta.

## Antes

1. Crear una hoja de cálculo de Google **nueva y vacía** (no una copia de la del 5/11).
2. Extensiones → Apps Script → pegar `tesis/corpus/planilla_escenario_A_independiente.gs` → guardar → ejecutar `configurar` y aceptar los permisos.
3. Probar que al marcar «Abrir» en el primer caso se registra t0. Después rehacer la planilla o vaciar esa fila.
4. Compartir la planilla **con el email de la persona, como editora**, para que la complete con su propia cuenta. El historial de versiones de Sheets queda como respaldo de quién la completó.
5. Pasarle solo el instructivo en PDF. **No** compartir el corpus, el ground truth, la rúbrica con casos resueltos, la planilla del 5/11, el repositorio ni el panel.

## Durante

6. Hace los 5 casos de práctica y avisa. Uno del equipo le muestra las respuestas de esos 5 y aclara dudas. Desde ahí, sin devolución.
7. Sesiones de hasta 25 casos, pausas de al menos 15 minutos, en orden. Nadie del equipo le dice cómo clasificar un caso.
8. Anotar en `experimento/bitacora_escenario_A.md`: fecha, perfil (sin datos personales), inicio y fin de cada sesión, pausas e incidencias.

## Después

9. Hoja «Casos» → Archivo → Descargar → CSV. Guardarlo **sin editar** como `tesis/experimento/escenario_A.csv`.
10. Si falta un dato, anotarlo en la bitácora; no editar el CSV.
11. Guardar la declaración firmada fuera del repositorio (tiene el nombre). En la tesis se cita solo el perfil.
12. Pasarle el CSV a Claude para consolidar y analizar.
