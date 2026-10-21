# Rúbrica de anotación — Anexo B

Reglas con las que se construye el ground truth (`scripts/generar_corpus.py`), las que aplica el evaluador
del Escenario A y las que usa el anotador externo (Cap. 3, secciones 3.4, 3.5 y 3.8). Las reglas de
comparación entre lo extraído y el ground truth están en `scripts/consolidar_planilla.py`.

Versión cerrada el 21/10/2026, después de revisar los casos con nota en la columna `nota` de
`corpus/ground_truth.csv`. Cualquier cambio posterior se registra en la bitácora (Cap. 3, 3.7).

## Campos

| Campo | Se registra | Ausente |
|---|---|---|
| Nombre | El del formulario; si no hay, el que el cliente da en el mensaje. | Vacío. |
| Zona | El departamento o barrio de interés. Si nombra dos zonas, vale cualquiera de las dos. | Vacío. |
| Tipo de operación | `compra`, `alquiler` o `venta` (el cliente quiere vender), cuando el mensaje la expresa o la implica sin ambigüedad. Si duda entre dos, no se registra. En una consulta combinada se registra lo que pide resolver primero. | Vacío (equivale a `consulta_general`). |
| Presupuesto | Monto y moneda. Un rango se registra por su tope. En alquiler, un monto sin moneda es en pesos. «Lucas» = miles de pesos; «verdes» = dólares. | Vacío. |

## Urgencia (cuatro niveles, los mismos de la guía del prompt de WF-2)

La rúbrica agrega a esa guía la expresión «para este mes» y la regla de desempate del final de esta sección.

| Nivel | Expresiones |
|---|---|
| 1,0 | «urgente», «para esta semana», «ya», «lo antes posible», «para este mes» |
| 0,7 | «en los próximos meses», «estoy buscando activamente» |
| 0,4 | «estoy viendo opciones», «consultando precios» |
| 0,1 | «solo por curiosidad», «solo quería saber», o **sin ninguna referencia temporal** |

Solo cuentan las expresiones que coinciden con la guía de forma literal; una paráfrasis («el año que viene»)
no fija nivel. Si el mensaje tiene expresiones de más de un nivel, se aplica la de mayor nivel.

## Intención (se aplica la primera condición que se cumple)

| Nivel | Condición |
|---|---|
| 1,0 | Menciona un presupuesto, pregunta el precio de una propiedad o pide visitarla. |
| 0,7 | Indica tipo de propiedad **y** zona. |
| 0,4 | Indica al menos uno de: tipo de propiedad, zona u operación. |
| 0,1 | Ninguno de los anteriores. |

«Preguntar el precio de una propiedad» incluye preguntar cuánto vale la propiedad propia (una tasación), pero
no preguntar la comisión. «Consultando precios» es una expresión de urgencia (0,4) y no cuenta como pregunta
de precio: una misma frase no suma en urgencia y en intención.

## Completitud, score y prioridad

- **Completitud** = campos presentes / 6, sobre nombre, teléfono, email, zona, tipo de operación (salvo
  consulta general) y presupuesto. Cuentan los datos del formulario y los del mensaje.
- **Score** = 0,40 · intención + 0,30 · urgencia + 0,30 · completitud, redondeado a dos decimales.
- **Prioridad:** alta si el score es ≥ 0,70; media entre 0,40 y 0,69; baja por debajo de 0,40.

## Duplicados

Un caso es duplicado cuando el mismo contacto reenvía la misma consulta, aunque cambie el formato del
teléfono, agregue un email, use otro canal o reformule el texto. La etiqueta viene de la construcción del
corpus, no del mecanismo evaluado (Cap. 3, 3.3.1).
