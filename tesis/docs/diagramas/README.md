# Diagramas de la tesis

Fuente en Mermaid (`.mmd`, se ve directo en GitHub) y versiones renderizadas para insertar en el documento:
`.png` (escala 3, para Word) y `.svg`.

| Archivo | Figura | Sección sugerida |
|---|---|---|
| `fig_componentes` | Componentes del sistema y servicios externos | 4.1 Arquitectura (reemplaza la Figura 1 actual) |
| `fig_er` | Entidad-relación (atributos principales) | 4.2 Modelo de datos |
| `fig_secuencia` | Secuencia del procesamiento de un lead (WF-1 → WF-4) | 4.3 Diseño de workflows |
| `fig_estados` | Estados del lead | 4.3 (reemplaza la Tabla 3 de estados) |

Cada figura lleva en la tesis número en negrita, título en cursiva y una nota de fuente en formato APA,
por ejemplo: *Nota.* Elaboración propia a partir de `db/init/01_schema.sql` y `db/migrations/`.

Para volver a renderizar después de cambiar un `.mmd` (requiere Node.js y Chrome o Edge):

```powershell
powershell -ExecutionPolicy Bypass -File .\docs\diagramas\render.ps1
```

Si cambian los workflows o la base, actualizar el diagrama correspondiente en el mismo commit.
