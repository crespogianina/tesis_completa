// URL base de los webhooks de n8n. En desarrollo (npm run dev) se usa el mismo origen del panel y
// Vite reenvía /webhook a n8n (ver vite.config.ts). Se puede fijar con VITE_N8N_URL en un .env
// (por ejemplo, VITE_N8N_URL=https://n8n.mi-inmobiliaria.com). Sin barra final.
export const N8N_BASE_URL = (
  import.meta.env.VITE_N8N_URL ?? (import.meta.env.DEV ? "" : "http://localhost:5679")
).replace(/\/$/, "");

const W = `${N8N_BASE_URL}/webhook`;

export const WEBHOOKS = {
  login: `${W}/auth/login`, // WF-7 (público)
  obtenerLeads: `${W}/obtener-leads`, // WF-6
  detalleLead: `${W}/leads/detalle`, // WF-7
  actualizarLead: `${W}/leads/actualizar`, // WF-7: estado y notas
  asignarLead: `${W}/asignar-lead`, // WF-8
  obtenerAgentes: `${W}/obtener-agentes`, // WF-7
  guardarAgente: `${W}/agentes/guardar`, // WF-7 (solo admin)
  propiedades: `${W}/propiedades`, // WF-9
  guardarPropiedad: `${W}/propiedades/guardar`, // WF-9 (solo admin)
  propiedadesSugeridas: `${W}/propiedades/sugeridas`, // WF-9
  subirFoto: `${W}/propiedades/fotos/subir`, // WF-9 (solo admin)
  editarFoto: `${W}/propiedades/fotos/editar`, // WF-9 (solo admin): borrar o hacer portada
  verFoto: `${W}/propiedades/foto`, // WF-9 (público: lo usan <img> y los links al cliente)
  conversacionLead: `${W}/leads/conversacion`, // WF-9: mensajes del cliente y emails de seguimiento
} as const;
