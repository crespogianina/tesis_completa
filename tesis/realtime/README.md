# Actualizaciones del panel por eventos (SSE)

El servicio `realtime` conecta PostgreSQL con el navegador sin consultar periódicamente la tabla de leads.

1. n8n guarda el lead, su clasificación o una acción comercial como siempre.
2. Los triggers de `db/migrations/2026-10-23_panel_realtime.sql` emiten `NOTIFY` al confirmar la transacción. Un rollback no emite cambios.
3. Un listener PostgreSQL dedicado distribuye identificadores por SSE a las sesiones autenticadas.
4. El panel agrupa eventos durante 250 ms, consulta una vez cada lead afectado y actualiza el registro compartido. Una ráfaga grande, cambios de agentes o un truncate provocan una lectura completa.
5. Las secciones específicas solo se refrescan para los recursos/identificadores que muestran.

No se modificaron los JSON exportados de n8n. Los cambios del catálogo, fotos, agentes, eventos, seguimientos y mensajes de WhatsApp también generan invalidaciones.

## Ejecución local

`levantar.ps1` construye el nuevo servicio y aplica la migración como parte del arranque normal. Para una instalación existente, aplicar esa migración sin resetear datos y ejecutar, desde `tesis`:

```powershell
docker compose up -d --build --no-deps realtime
```

El servicio escucha solo en `127.0.0.1:5680` del host. El proxy de Vite publica `/api/events` en el mismo origen del panel; los webhooks existentes siguen en n8n. Vite reinicia el servidor cuando cambia su configuración. `/health` informa si el listener PostgreSQL está conectado.

## Sesión y reconexión

- El panel abre el flujo mediante `fetch` con `Authorization: Bearer`. El token no se agrega a una URL.
- Se verifica la firma HMAC y el vencimiento usando el contrato de WF-7. El usuario debe existir y estar activo. No se admite la API key administrativa como sesión SSE.
- La suscripción se registra antes de consultar si el agente sigue activo, para cubrir revocaciones concurrentes. Los cambios de su cuenta vuelven a comprobar el acceso; al vencer el token se cierra la sesión.
- Solo se envían recurso, operación e identificadores, nunca mensajes, teléfonos, filas completas ni claves.
- Cada 15 segundos se envía un comentario de mantenimiento de conexión: no es una consulta a los leads ni hace que el panel los recargue.
- Un corte dispara reconexión con espera creciente hasta 30 s. Una reconexión, un desborde de cola o un regreso a la pestaña hacen una lectura completa para recuperar el estado actual.
- `NOTIFY` no es un registro durable de eventos. No se promete reproducción de cada evento perdido: la recuperación es por snapshot. La notificación es una invalidación y la fuente de verdad sigue siendo la API autenticada.
- No hay polling de respaldo de la lista. Si falla el servicio, el estado muestra reconexión y el botón Sincronizar sigue disponible. Los errores al refrescar datos se recuperan con resuscripción y snapshot con espera creciente.
- La lectura inicial constituye la base; solo las consultas detectadas posteriormente se marcan como nuevas. Las marcas son por sesión del panel y no representan contacto comercial.

## Despliegue

En producción hay que configurar `REALTIME_URL` en el servidor del panel, apuntando a la dirección accesible del servicio. No usar un prefijo `VITE_` ni exponer PostgreSQL o la clave de sesión al navegador. El handler de `src/server.ts` reenvía `/api/events` sin bufferizar el cuerpo. El proxy/hosting debe permitir respuestas streaming, sin caché ni buffering y con timeout superior al heartbeat. Un frontend estático necesita un reverse proxy equivalente.

Límite del prototipo: 200 conexiones SSE simultáneas por proceso, con cola acotada por cliente y un listener de base de datos. Cada conexión valida el agente al entrar y ante los eventos pertinentes; no ejecuta consultas periódicas de leads. Un despliegue de mayor volumen requiere evaluar límites de sockets, threads y workers.

## Pruebas

Desde `marketflow-admin-hub`:

```powershell
node scripts/test-lead-sync.mjs
node scripts/test-panel-events.mjs
```

Desde la raíz del repositorio, con Docker disponible:

```powershell
Get-Content -Raw tesis/realtime/test_realtime.py | docker compose -f tesis/docker-compose.yml exec -T realtime python -
Get-Content -Raw tesis/realtime/test_integration.py | docker compose -f tesis/docker-compose.yml exec -T realtime python -
```

La integración usa una tabla temporal para comprobar commit/rollback y recepción SSE; no crea leads, no modifica registros de negocio ni llama a Twilio, Gmail o Gemini.

Referencias: [PostgreSQL NOTIFY](https://www.postgresql.org/docs/15/sql-notify.html), [Psycopg notifications](https://www.psycopg.org/psycopg3/docs/advanced/async.html), [SSE y formato de mensajes](https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events).
