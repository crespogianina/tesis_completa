---
title: "Instrucciones para el evaluador — MarketFlow, Escenario A"
lang: es
---

Gracias por colaborar. Vas a hacer a mano el trabajo que hace un asistente comercial con cada consulta que llega a una inmobiliaria: leerla, sacar los datos clave y decidir qué tan prioritaria es. Tu trabajo se compara con el de un sistema automático. No es un examen: no hay que apurarse ni hacerlo perfecto, sino trabajar como lo harías en una oficina, con atención normal.

# Antes de empezar

- Leé estas instrucciones completas (unos 10 minutos).
- Hacé los **5 casos de práctica** (hoja «Práctica»). Cuando termines, avisale al equipo: te van a mostrar las respuestas correctas de esos 5 casos y aclarar dudas. Después de eso ya no hay devolución.
- Usá una computadora (no el celular) y la planilla de Google Sheets que te compartieron, **abierta con tu propia cuenta de Google**.
- En total lleva entre 2 y 3 horas. Podés repartirlas en varios días, respetando las sesiones y pausas de abajo.

# Cómo se usa la planilla

1. En la hoja «Casos», marcá la casilla **Abrir** de la primera fila. Recién ahí aparecen los datos y el mensaje del cliente, y empieza a correr el tiempo de ese caso.
2. Completá los campos de esa fila (detalle abajo). El tiempo se detiene solo cuando elegís la **prioridad**: completala al final.
3. Pasá a la fila siguiente. Los casos se hacen **en orden**, sin saltear: un caso no se abre hasta que el anterior tenga prioridad.
4. No edites las columnas t0, t1 ni t_A_seg: las completa la planilla sola.

Para calcular completitud y score podés usar calculadora o una celda auxiliar: el cálculo es parte de la tarea.

# Reglas

- **Sesiones de hasta 25 casos**, con una pausa de al menos 15 minutos entre sesiones. No dejes un caso abierto a mitad de camino: cortá después de registrar una prioridad.
- **No uses inteligencia artificial** (ChatGPT, Gemini, etc.) ni le preguntes a nadie cómo clasificar un caso. Sí podés releer estas instrucciones cuando quieras.
- No abras otros archivos del proyecto (repositorio, panel, planillas anteriores, respuestas de referencia) ni hables de los casos con el equipo hasta terminar.
- Para saber si un caso es **duplicado**, buscá en las filas que ya hiciste (Ctrl+F sirve).
- Si un caso te parece raro o dudoso, decidí igual y anotá la duda en **observaciones**.
- No cambies respuestas de casos ya terminados.

# Qué registrar en cada caso

## Campos

| Campo | Se registra | Ausente |
|---|---|---|
| Nombre | El del formulario; si no hay, el que el cliente da en el mensaje. | Vacío. |
| Zona | El departamento o barrio de interés. Si nombra dos zonas, vale cualquiera de las dos. | Vacío. |
| Tipo de operación | `compra`, `alquiler` o `venta` (el cliente quiere vender), cuando el mensaje la expresa o la implica sin ambigüedad. Si duda entre dos, no se registra. En una consulta combinada se registra lo que pide resolver primero. | Vacío (equivale a `consulta_general`). |
| Presupuesto | Monto y moneda. Un rango se registra por su tope. En alquiler, un monto sin moneda es en pesos. «Lucas» = miles de pesos; «verdes» = dólares. | Vacío. |

## Urgencia (cuatro niveles)


| Nivel | Expresiones |
|---|---|
| 1,0 | «urgente», «para esta semana», «ya», «lo antes posible», «para este mes» |
| 0,7 | «en los próximos meses», «estoy buscando activamente» |
| 0,4 | «estoy viendo opciones», «consultando precios» |
| 0,1 | «solo por curiosidad», «solo quería saber», o **sin ninguna referencia temporal** |

Solo cuentan las expresiones que coinciden con la tabla de forma literal; una paráfrasis («el año que viene»)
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
teléfono, agregue un email, use otro canal o reformule el texto.

# Al terminar

Avisale al equipo. Ellos descargan la hoja «Casos». Si alguna sesión se interrumpió (corte de luz, una llamada larga, etc.), contalo: queda registrado como desvío.

Por último, completá y firmá la declaración de la página siguiente. El equipo la guarda y no se publica con tus datos personales.

```{=openxml}
<w:p><w:r><w:br w:type="page"/></w:r></w:p>
```

# Declaración del evaluador

Declaro que:

1. Participé de forma voluntaria en la evaluación del Escenario A del trabajo final «MarketFlow» y conozco su propósito.
2. No formo parte del equipo que desarrolló el trabajo ni participé en la construcción de los casos ni de sus respuestas de referencia.
3. Hasta terminar los 100 casos no tuve acceso a las respuestas de referencia, a los resultados del sistema automático ni a planillas de otros evaluadores.
4. Completé la planilla personalmente, con mi cuenta de Google, siguiendo estas instrucciones, sin usar inteligencia artificial ni consultar a otras personas sobre cómo clasificar los casos.

Perfil (sin datos personales; por ejemplo, «empleado administrativo de inmobiliaria, 3 años»): ______________________________

Fechas en que realicé la evaluación: ______________________________

Nombre y apellido: ______________________________

Firma: ______________________________
