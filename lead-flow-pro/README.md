# MarketFlow - Landing Page & Captura de Leads 

Este proyecto contiene la Landing Page de cara al cliente para **MarketFlow**. Su función principal es recolectar los datos de los interesados (leads inmobiliarios) y enviarlos en tiempo real a nuestro backend de automatización para su procesamiento.

##  Tecnologías utilizadas
* React + Vite
* TypeScript
* Tailwind CSS (Componentes de shadcn/ui)

## Requisitos Previos
Antes de levantar este proyecto, asegurate de tener:
1. **Node.js** instalado (versión 18 o superior recomendada).
2. El contenedor de **n8n** corriendo en tu entorno local de Docker.
3. El flujo de n8n para la **recepción y clasificación de leads** activo.

##  Pasos para correrlo en tu computadora

1. **Clonar el repositorio e ingresar a la carpeta:**
   git clone <URL_DE_ESTE_REPO>
   cd <NOMBRE_DE_LA_CARPETA>

2. **Instalar todas las dependencias del proyecto:**
    -npm install
   
3. **Configurar la conexión con n8n:**
  Abrí el archivo donde se maneja el envío del formulario (generalmente src/components/... o donde se haga el fetch hacia el webhook de n8n).
  Verificá que la URL apunte al puerto correcto de tu contenedor de n8n. Por defecto, está configurada en:
  http://localhost:5679/webhook-test/nuevo-lead (o tu puerto correspondiente como 5678).

4. **Levantar el servidor de desarrollo local:**
   -npm run dev
  Abrí en tu navegador la URL local que te dé la terminal (normalmente http://localhost:5173).
