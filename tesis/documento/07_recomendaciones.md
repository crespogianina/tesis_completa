# Capítulo 7. Recomendaciones y trabajo futuro

A partir del desarrollo realizado y de las limitaciones identificadas, se proponen las siguientes líneas de mejora y continuidad, organizadas según su horizonte temporal.

## 7.1 Corto plazo (0 a 6 meses)

- **Condiciones para un uso con datos reales.** Antes de procesar consultas de clientes reales, el sistema debe informar a cada persona qué datos se recogen y que se procesan mediante un servicio con infraestructura en el exterior, obtener su consentimiento, formalizar la transferencia internacional con el proveedor y utilizar la modalidad paga de la API, conforme a lo analizado en la sección 4.8.
- **Seguridad del punto de entrada público.** Ubicar el webhook del formulario detrás de un servicio con limitación de tasa y protección contra envíos automatizados, y cifrar la comunicación con el panel (sección 4.7).
- **Componentes del score en el panel.** Mostrar por separado la intención, la urgencia y la completitud de cada lead, para que el equipo pueda auditar la prioridad asignada.
- **Canal de WhatsApp productivo.** Reemplazar el entorno de prueba de Twilio por un número de WhatsApp Business aprobado y alojar el sistema en un servidor con dirección estable, en lugar del túnel utilizado durante el desarrollo.

## 7.2 Mediano plazo (6 a 18 meses)

- **Evaluación con datos reales.** Implementar el sistema en una inmobiliaria y medir su efecto sobre indicadores comerciales —tiempo hasta el primer contacto, tasa de contacto efectivo y conversión—, que este trabajo no pudo medir con un corpus sintético.
- **Calibración del scoring.** Con un historial de leads y su resultado comercial, calibrar los pesos y los umbrales del modelo, y evaluar un modelo híbrido que combine las reglas actuales con un componente predictivo (Wu et al., 2024).
- **Detección de reformulaciones.** Incorporar una medida de similitud semántica entre consultas recientes del mismo contacto, para reconocer como duplicados las reformulaciones que hoy se registran como leads nuevos (sección 4.6).
- **Nuevas fuentes de entrada.** Integrar los formularios de portales inmobiliarios argentinos y otras redes sociales.

## 7.3 Largo plazo (más de 18 meses)

- **Escalabilidad.** Evaluar el modo de ejecución de n8n con colas y varios procesos de trabajo, o la migración de las etapas más demandadas a una arquitectura orientada a eventos, para volúmenes superiores a los de una PyME.
- **Otros sectores.** Adaptar la propuesta a sectores de servicios con una dinámica de captación similar, como seguros, turismo o servicios financieros para PyMEs.
- **Difusión.** Publicar el corpus, el ground truth y los resultados para que la evaluación pueda replicarse y compararse con otros modelos de lenguaje.
