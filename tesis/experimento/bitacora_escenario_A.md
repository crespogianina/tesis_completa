# Bitácora del Escenario A (evaluador manual)

- Fecha: 5/11/2026, de 16:19 a 19:09. Planilla exportada sin cambios: `escenario_A_piloto_equipo.csv` (se llamaba `escenario_A.csv`; renombrada el 23/11).
- Evaluadora: integrante del equipo (declarar como limitación en el Cap. 5).
- L063: la columna `duplicado` quedó vacía. La evaluadora confirmó el 9/11 que quiso registrar 0 (no duplicado). Se toma 0 sin editar el CSV.
- L068: falta t1 y t_A_seg (la prioridad está cargada, pero el registro automático no se disparó). Dato de tiempo perdido: los tiempos se analizan con n = 99. Cota superior: 50 s (t0 de L069 − t0 de L068).
- Pausas entre tandas: 15,4 min (antes de L026), 16,1 min (antes de L051), 6,4 min (antes de L063) y 13,9 min (antes de L082). Las dos últimas no cumplen el mínimo de 15 min del protocolo (Cap. 3, 3.8): se declaran como desvío.

## Decisión del 23/11/2026: repetir el Escenario A con una persona externa

- La ejecución del 5/11 la hizo una integrante del equipo, y la sección 3.8 exige una persona ajena a la construcción del corpus y del ground truth. Se repite el escenario con una persona externa, preferentemente con experiencia comercial inmobiliaria.
- Los datos de la persona externa son los únicos que se usan para H1 a H5. La planilla del 5/11 se conserva sin cambios y se usa solo en el análisis secundario de comparación entre evaluadores (Cap. 3, 3.9).
- La decisión se toma antes de conocer los resultados de la ejecución externa.
- Condiciones para la persona externa:
  - planilla nueva en blanco, sin acceso a la planilla del 5/11, al ground truth ni a las salidas del Escenario B;
  - los 5 casos de práctica antes de empezar;
  - sesiones de hasta 25 casos con pausas de al menos 15 minutos;
  - el mismo orden de casos.
- Su planilla se guarda como `escenario_A.csv`.
- Registrar aquí: fecha, perfil (sin datos personales), horarios de cada sesión, pausas e incidencias.

## Ejecución con la persona externa: 23/11/2026, de 17:22 a 19:50

- Horarios tomados de las marcas de tiempo de la planilla. Planilla exportada sin editar: `escenario_A.csv`.
- Perfil: persona ajena al equipo y a la construcción del corpus y del ground truth, familiar de un integrante, sin experiencia en el sector inmobiliario. Completó la planilla con su propia cuenta de Google.
- Práctica: hizo los 5 casos de práctica. Las dudas de esa etapa (cálculo de completitud, score y prioridad, criterio de duplicado y un ejemplo resuelto con un caso inventado) se respondieron con un asistente de IA (Claude), a partir del contenido del instructivo.
- Durante los 100 casos hizo dos consultas de procedimiento al mismo asistente: el redondeo del score a dos decimales (durante L030, 18:17) y una fórmula de celda auxiliar para calcular el score (durante L054, 19:04). No consultó la clasificación de ningún caso.
- Pausas: una sola, de 16,1 min, antes de L054. Trabajó en dos sesiones, de 53 y 47 casos, en lugar de sesiones de hasta 25: se declara como desvío.
- L027 registra 621 s, muy por encima del resto; probablemente hubo una interrupción dentro del caso. L054 registra 317 s e incluye la consulta de la fórmula.
