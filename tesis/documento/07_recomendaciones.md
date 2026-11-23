# Capítulo 7. Recomendaciones y trabajo futuro

A partir del desarrollo realizado y de las limitaciones identificadas, se proponen las siguientes líneas de mejora y continuidad, organizadas según su horizonte temporal.

## 7.1 Corto plazo (0 a 6 meses)

- **Estimación de la intención.** Es el punto de mejora con más impacto según el experimento: 29 de los 34 errores de clasificación del sistema se originan en ese componente (sección 5.8). Se propone agregar al prompt de WF-2 ejemplos resueltos de cada nivel de la rúbrica y repetir la evaluación con el modelo previsto en la metodología y con modelos locales de mayor tamaño, sobre el mismo corpus y con el mismo plan de análisis, para separar el efecto del prompt del efecto del modelo.
- **Vigencia de las credenciales externas.** Durante el experimento, la autorización de Gmail en n8n venció y obligó a descartar y repetir una ejecución del Escenario B (sección 5.1). Se propone que el sistema verifique al arrancar y una vez por día la validez de las credenciales de Gmail y Discord, y avise al equipo antes de que venzan.
- **Condiciones para un uso con datos reales.** Antes de procesar consultas de clientes reales, el sistema debe informar a cada persona qué datos se recogen y que se procesan mediante un servicio con infraestructura en el exterior, obtener su consentimiento, formalizar la transferencia internacional con el proveedor y utilizar la modalidad paga de la API, conforme a lo analizado en la sección 4.8.
- **Seguridad del punto de entrada público.** Complementar el límite de envíos por origen con un servicio de protección contra envíos automatizados distribuidos, y cifrar la comunicación con el panel (sección 4.7).
- **Canal de WhatsApp productivo.** Reemplazar el entorno de prueba de Twilio por un número de WhatsApp Business aprobado y alojar el sistema en un servidor con dirección estable, en lugar del túnel utilizado durante el desarrollo.

## 7.2 Mediano plazo (6 a 18 meses)

- **Evaluación con datos reales.** Implementar el sistema en una inmobiliaria y medir su efecto sobre indicadores comerciales —tiempo hasta el primer contacto, tasa de contacto efectivo y conversión—, que este trabajo no pudo medir con un corpus sintético.
- **Calibración del scoring.** Con un historial de leads y su resultado comercial, calibrar los pesos y los umbrales del modelo, y evaluar un modelo híbrido que combine las reglas actuales con un componente predictivo (Wu et al., 2024).
- **Extracción híbrida.** Aplicar la urgencia, la intención y el tipo de operación mediante reglas cuando el mensaje contiene las expresiones de la rúbrica, y recurrir al modelo de lenguaje solo cuando no las contiene o para los campos de texto libre. El extractor por reglas de la sección 5.8 es el punto de partida.
- **Evaluación con mensajes fuera de la rúbrica.** Construir un corpus de validación con mensajes reales anonimizados o con paráfrasis de las expresiones de la rúbrica, anotado por personas ajenas al equipo, para medir el aporte del modelo de lenguaje donde las reglas no alcanzan, que el corpus de este trabajo no permite medir.
- **Consultas distintas del mismo contacto.** Reemplazar las palabras clave con las que WF-1 decide si una nueva consulta del mismo contacto contradice la anterior por una comparación semántica, por ejemplo con el mismo modelo de lenguaje, para reconocer consultas distintas que no nombran una operación, una propiedad o una zona (sección 4.6).
- **Nuevas fuentes de entrada.** Integrar los formularios de portales inmobiliarios argentinos y otras redes sociales.

## 7.3 Largo plazo (más de 18 meses)

- **Escalabilidad.** Evaluar el modo de ejecución de n8n con colas y varios procesos de trabajo, o la migración de las etapas más demandadas a una arquitectura orientada a eventos, para volúmenes superiores a los de una PyME.
- **Otros sectores.** Adaptar la propuesta a sectores de servicios con una dinámica de captación similar, como seguros, turismo o servicios financieros para PyMEs.
- **Difusión.** Publicar el corpus, el ground truth y los resultados para que la evaluación pueda replicarse y compararse con otros modelos de lenguaje.
