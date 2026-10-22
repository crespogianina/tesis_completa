# Capítulo 7. Recomendaciones y trabajo futuro

A partir del desarrollo realizado y de las limitaciones identificadas, se proponen las siguientes líneas de mejora y continuidad, organizadas según su horizonte temporal de implementación.

**Corto plazo (0–6 meses)**

- Completar la evaluación cuantitativa final con datos obtenidos de ejecuciones controladas sobre la totalidad de los 100 casos de prueba, calculando las métricas definidas en la matriz de operacionalización y contrastando formalmente las hipótesis planteadas.
- Finalizar la configuración de los workflows de seguimiento automatizado y notificación, completando así el flujo end-to-end del sistema tal como fue diseñado.
- Incorporar un panel de administración o visualización que permita al equipo comercial consultar el estado, historial y métricas de cada lead en tiempo real.

**Mediano plazo (6–18 meses)**

- Integrar fuentes de entrada reales adicionales, como WhatsApp Business API, formularios públicos de portales inmobiliarios argentinos (Zonaprop, Argenprop, MercadoLibre Inmuebles) y redes sociales, a fin de validar el sistema bajo condiciones de dato real.
- Evolucionar el modelo de scoring hacia enfoques híbridos que combinen las reglas explícitas actuales con evidencia histórica de conversión, una vez que el sistema acumule volúmenes suficientes de datos operativos etiquetados.
- Agregar mecanismos de autenticación robusta, rate limiting, cifrado de datos sensibles y auditoría de accesos para fortalecer la seguridad en un eventual despliegue productivo, en cumplimiento con la Ley N.º 25.326.

**Largo plazo (más de 18 meses)**

- Desplegar la solución en infraestructura cloud (preferentemente mediante contenedores Docker orquestados con Kubernetes o servicios equivalentes de bajo costo) para analizar el comportamiento del sistema bajo carga real y evaluar su tolerancia a fallos en condiciones productivas.
- Ampliar el alcance de la propuesta hacia otros sectores de servicios donde la captación digital de oportunidades tenga características similares al sector inmobiliario, como seguros, turismo o servicios financieros para PyMEs.
- Publicar los resultados cuantitativos definitivos en un formato académico o técnico que permita la replicabilidad de la experiencia y contribuya al estado del arte en automatización de gestión comercial para PyMEs latinoamericanas.
