# MarketFlow – Landing de consultas inmobiliarias

Landing con formulario de contacto del prototipo **MarketFlow**, Trabajo Final de la Tecnicatura
Universitaria en Programación (UTN FRM). Es un **prototipo académico**: no representa a una empresa real
y los datos que muestra son de demostración.

El formulario envía cada consulta al workflow **WF-1 (Ingesta)** de n8n, que la valida, detecta
duplicados y la deja lista para el procesamiento con IA (WF-2) y el seguimiento (WF-3 a WF-5).

## Tecnologías

- React 19 + TanStack Start/Router, sobre Vite 7
- TypeScript
- Tailwind CSS 4 y componentes shadcn/ui

## Requisitos

1. Node.js 20 o superior y npm.
2. El stack del repo `tesis` levantado (`docker compose up`), con n8n en `http://localhost:5679`.
3. El workflow WF-1 **activo** en n8n. Con el workflow inactivo el webhook responde 404 y el
   formulario lo informa.

## Desarrollo

```bash
npm install
npm run dev
```

La app queda en <http://localhost:8081> (puerto fijado en `vite.config.ts`).

En desarrollo el formulario envía a la ruta relativa `/webhook/leads/ingest`, y Vite la reenvía a
n8n (`http://localhost:5679`). Así el navegador habla con un solo origen y no hace falta configurar
CORS. Si n8n corre en otro host o puerto, se puede cambiar el destino del proxy con la variable
`N8N_PROXY_TARGET` al levantar el servidor:

```bash
N8N_PROXY_TARGET=http://localhost:5678 npm run dev
```

## Contrato con el backend

`POST /webhook/leads/ingest` con JSON:

```json
{ "nombre": "...", "email": "...", "telefono": "...", "mensaje": "...", "canal": "web" }
```

Reglas (las mismas en el formulario y en el nodo `Validar_payload` de WF-1):

- `nombre` es obligatorio en el formulario.
- Hace falta un email válido **o** un teléfono con 7 a 15 dígitos (sin contar espacios, guiones, `+`,
  paréntesis ni puntos). Si se completa el email, tiene que ser válido.
- `mensaje` debe tener al menos 3 caracteres.

Respuestas: `200` cuando la consulta se registra (también si es un duplicado) y `400` con
`{ "status": "error", "errores": "..." }` cuando los datos no pasan la validación. El detalle se
muestra en el aviso del formulario.

## Variables de entorno

| Variable           | Uso                                                                                                                                                                                                                   |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_WEBHOOK_URL` | URL completa del webhook. Opcional; si falta o está vacía se usa `/webhook/leads/ingest` en desarrollo y `http://localhost:5679/webhook/leads/ingest` en el build. Debe apuntar a `/webhook/`, no a `/webhook-test/`. |

Ver `.env.example`. Las variables `VITE_*` se incorporan en el momento del build.

## Build

```bash
npm run build     # genera dist/
npm run preview   # sirve el build localmente
```

Para un despliegue fuera de la máquina local, definí `VITE_WEBHOOK_URL` antes del build y habilitá
CORS en n8n para el dominio de la landing.

## Scripts

| Comando           | Qué hace                      |
| ----------------- | ----------------------------- |
| `npm run dev`     | Servidor de desarrollo (8081) |
| `npm run build`   | Build de producción           |
| `npm run preview` | Sirve el build                |
| `npm run lint`    | ESLint                        |
| `npm run format`  | Prettier                      |
