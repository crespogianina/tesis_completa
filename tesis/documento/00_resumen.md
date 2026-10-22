# Resumen

El sector inmobiliario recibe un volumen creciente de consultas por canales digitales —portales, redes sociales, formularios web y mensajería instantánea—, pero muchas organizaciones pequeñas y medianas las gestionan de forma manual, con demoras en el primer contacto, criterios de prioridad poco consistentes y pérdida de la información contenida en mensajes no estructurados.

Este trabajo diseña, implementa y evalúa un sistema automatizado para la gestión inicial de leads inmobiliarios. El sistema recibe las consultas por formulario web y por WhatsApp, valida los datos, detecta duplicados, extrae la información de cada mensaje con un modelo de lenguaje, clasifica el lead mediante un modelo de scoring basado en reglas explícitas, programa su seguimiento y registra cada paso para su trazabilidad. Está construido con n8n como motor de orquestación, PostgreSQL como base de datos y la API de Google Gemini para la extracción de información, e incluye un panel de administración para el equipo comercial.

La evaluación sigue un diseño cuasi-experimental de medidas repetidas: los mismos 100 casos sintéticos se procesan de forma manual, por una persona ajena a la construcción del corpus, y con el sistema. Se comparan el tiempo de respuesta, la precisión de extracción, la precisión de clasificación, la proporción de casos completados sin intervención humana y la detección de duplicados, con procedimientos estadísticos para datos pareados.

> PENDIENTE (con los resultados del Cap. 5): un párrafo con los resultados principales (mediana de reducción del tiempo, precisión de extracción y de clasificación, eficiencia y duplicados) y la conclusión, en no más de 3 oraciones.

**Palabras clave:** leads inmobiliarios; automatización; inteligencia artificial; modelos de lenguaje; extracción de información; lead scoring; n8n.

# Abstract

Real estate organizations receive a growing volume of inquiries through digital channels, but many small and medium-sized firms still handle them manually, with delayed first contact, inconsistent prioritization criteria and loss of the information contained in unstructured messages.

This work designs, implements and evaluates an automated system for the initial management of real estate leads. The system receives inquiries through a web form and WhatsApp, validates the data, detects duplicates, extracts information from each message with a large language model, classifies the lead with an explicit rule-based scoring model, schedules follow-up actions and logs every step for traceability. It is built on n8n as the orchestration engine, PostgreSQL as the database and the Google Gemini API for information extraction, and includes an administration panel for the sales team.

The evaluation follows a quasi-experimental repeated-measures design: the same 100 synthetic cases are processed manually, by a person not involved in building the corpus, and by the system. Response time, extraction accuracy, classification accuracy, the proportion of cases completed without human intervention and duplicate detection are compared using statistical procedures for paired data.

> PENDIENTE: a paragraph with the main results and the conclusion (mirror of the Spanish summary).

**Keywords:** real estate leads; automation; artificial intelligence; large language models; information extraction; lead scoring; n8n.
