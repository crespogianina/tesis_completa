# Resumen

El sector inmobiliario recibe un volumen creciente de consultas por canales digitales —portales, redes sociales, formularios web y mensajería instantánea—, pero muchas organizaciones pequeñas y medianas las gestionan de forma manual, con demoras en el primer contacto, criterios de prioridad poco consistentes y pérdida de la información contenida en mensajes no estructurados.

Este trabajo diseña, implementa y evalúa un sistema automatizado para la gestión inicial de leads inmobiliarios. El sistema recibe las consultas por formulario web y por WhatsApp, valida los datos, detecta duplicados, extrae la información de cada mensaje con un modelo de lenguaje, clasifica el lead mediante un modelo de scoring basado en reglas explícitas, programa su seguimiento y registra cada paso para su trazabilidad. Está construido con n8n como motor de orquestación, PostgreSQL como base de datos y un modelo de lenguaje para la extracción de información —la API de Google Gemini o un modelo local servido por Ollama—, e incluye un panel de administración para el equipo comercial.

La evaluación sigue un diseño cuasi-experimental de medidas repetidas: los mismos 100 casos sintéticos se procesan de forma manual, por una integrante del equipo, y con el sistema, en tres corridas con el modelo local qwen2.5:7b. Se comparan el tiempo de respuesta, la precisión de extracción, la precisión de clasificación, la proporción de casos completados sin intervención humana y la detección de duplicados, con procedimientos estadísticos para datos pareados.

El sistema redujo el tiempo de respuesta en un 94,6 % (mediana de 3,3 segundos frente a 59) y completó sin intervención humana el 97 % de los casos, pero su precisión de extracción (79,4 %) y de clasificación (62,2 %) fue menor que la del proceso manual (93,1 % y 82,2 %) y no alcanzó las metas, al igual que la detección de duplicados (7 de 10). Los errores de clasificación provienen casi por completo de la estimación de la intención del cliente por parte del modelo. Con la configuración evaluada, el sistema mejora la velocidad de respuesta, pero no la calidad de la clasificación, cuyo punto de mejora principal está identificado.

**Palabras clave:** leads inmobiliarios; automatización; inteligencia artificial; modelos de lenguaje; extracción de información; lead scoring; n8n.

# Abstract

Real estate organizations receive a growing volume of inquiries through digital channels, but many small and medium-sized firms still handle them manually, with delayed first contact, inconsistent prioritization criteria and loss of the information contained in unstructured messages.

This work designs, implements and evaluates an automated system for the initial management of real estate leads. The system receives inquiries through a web form and WhatsApp, validates the data, detects duplicates, extracts information from each message with a large language model, classifies the lead with an explicit rule-based scoring model, schedules follow-up actions and logs every step for traceability. It is built on n8n as the orchestration engine, PostgreSQL as the database and a large language model for information extraction (the Google Gemini API or a local model served by Ollama), and includes an administration panel for the sales team.

The evaluation follows a quasi-experimental repeated-measures design: the same 100 synthetic cases are processed manually, by a team member, and by the system, in three runs with the local model qwen2.5:7b. Response time, extraction accuracy, classification accuracy, the proportion of cases completed without human intervention and duplicate detection are compared using statistical procedures for paired data.

The system reduced response time by 94.6% (median of 3.3 seconds versus 59) and completed 97% of cases without human intervention, but its extraction accuracy (79.4%) and classification accuracy (62.2%) were lower than those of the manual process (93.1% and 82.2%) and did not reach their targets, nor did duplicate detection (7 of 10). Classification errors stem almost entirely from the model's estimation of customer intent. With the evaluated configuration, the system improves response speed but not classification quality, whose main improvement point has been identified.

**Keywords:** real estate leads; automation; artificial intelligence; large language models; information extraction; lead scoring; n8n.

# Declaración sobre el uso de inteligencia artificial

En este trabajo se utilizaron herramientas de inteligencia artificial generativa con tres funciones distintas, que se declaran para que el lector pueda valorar su alcance.

**Como componente del sistema evaluado.** El sistema usa un modelo de lenguaje —la API de Google Gemini o el modelo local qwen2.5:7b— para extraer la información de los mensajes y para conversar con el cliente por WhatsApp. Ese uso es el objeto del estudio y se describe en los Capítulos 3 a 5.

**Como asistencia en el desarrollo.** El equipo utilizó Claude Code, la herramienta de programación de Anthropic basada en el modelo Claude (Anthropic, 2026), para escribir y revisar parte del código: los workflows de n8n, el esquema y las migraciones de la base de datos, los scripts del experimento y del análisis estadístico, las pruebas automatizadas y el generador del corpus (Capítulo 3, sección 3.3.1). El sitio con el formulario de contacto y el panel de administración se desarrollaron con Lovable (Lovable, s.f.), una herramienta que genera aplicaciones web a partir de instrucciones en lenguaje natural, y se modificaron después con Claude Code. Además, un modelo de la familia Gemini se consultó como orientación auxiliar para definir los pesos del modelo de scoring (Anexo A).

**Como asistencia en la redacción.** Claude Code se utilizó también para revisar la redacción de este documento, proponer reformulaciones, controlar la coherencia entre capítulos, buscar antecedentes bibliográficos y hacer una revisión crítica del trabajo antes de su entrega. Las referencias se verificaron contra su fuente: el registro de Crossref, la página del editor o el texto del trabajo citado.

El planteo del problema, las decisiones de diseño, las hipótesis, la ejecución del experimento, la interpretación de los resultados y las conclusiones son responsabilidad del equipo, que revisó todo el contenido producido con asistencia de estas herramientas. Las instrucciones del Escenario A del experimento prohibieron expresamente a la evaluadora usar herramientas de inteligencia artificial.
