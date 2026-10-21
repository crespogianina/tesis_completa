# MarketFlow - Dashboard de Gestión Inmobiliaria

Este proyecto es el panel de administración centralizado de **MarketFlow** diseñado para los gerentes y agentes inmobiliarios. Se conecta de forma dinámica a nuestra base de datos para monitorear métricas, visualizar gráficos de demanda y gestionar el estado de los leads.

## Tecnologías utilizadas
* React + Vite
* TanStack Router (Manejo de rutas)
* Recharts (Gráficos interactivos en vivo)
* Lucide React (Iconos)
* Tailwind CSS + shadcn/ui

##  Conexión e Integración (Arquitectura de la Tesis)
El Dashboard no se conecta directamente a la base de datos PostgreSQL por motivos de seguridad y buenas prácticas. En su lugar, consume una API que creamos a través de un webhook en **n8n**, el cual realiza las consultas a la base de datos de Docker de manera eficiente y segura.

### Características implementadas:
* **Mapeo de Datos en Tiempo Real:** n8n transforma las columnas de Postgres (`nombre`, `telefono`) al molde TypeScript esperado por el frontend (`name`, `phone`).
* **Paginación del Lado del Servidor (Server-Side):** El componente `useEffect` en `src/routes/index.tsx` solicita los leads en lotes de a 20 registros dinámicamente usando parámetros de `limit` y `offset` para no saturar la base de datos.
* **Manejo de CORS:** n8n tiene configuradas las cabeceras de seguridad (`Access-Control-Allow-Origin: *`) para permitir que este frontend local lea los datos sin bloqueos del navegador.

## Pasos para correrlo en tu computadora

1. **Clonar el repositorio:**

    git clone <URL_DE_ESTE_REPO>
    cd <NOMBRE_DE_LA_CARPETA>

2. **Instalar dependencias:**
npm install

3. **Verificar el puerto de la API:**
Abrí el archivo src/routes/index.tsx.
Buscá la función consultarLeadsN8N dentro del useEffect.
Asegurate de que la URL del fetch coincida con el puerto de tu n8n en Docker:
http://localhost:5679/webhook-test/obtener-leads (Cambiá 5679 por tu puerto si configuraste n8n en el 5678).

4. **Encender el entorno de Backend:**
Asegurate de tener los contenedores de Docker activos (PostgreSQL y n8n).
En n8n, el flujo de /obtener-leads debe estar guardado y en modo "Listen for test event" (o activo) para que no devuelva un error 404.

5. **Correr el Dashboard:**
-npm run dev-
Accedé al panel desde tu navegador. ¡Deberías ver cómo se cargan los leads reales de tu base de datos local directamente en los gráficos!
