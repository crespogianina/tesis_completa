import type { Intent, OperationType, LeadStatus, Lead } from "@/lib/leads-data";
import { WEBHOOKS } from "@/lib/config";
import { api } from "@/lib/auth";

export interface ApiLead {
  id: string;
  nombre_cliente: string;
  telefono_cliente: string | null;
  email_cliente: string | null;
  canal: string;
  mensaje: string | null;
  estado: string;
  zona_interes: string | null;
  tipo_operacion: string | null;
  tipo_propiedad: string | null;
  presupuesto: string | null;
  urgencia: string | null;
  intencion: string | null;
  /** Solo en el detalle (WF-7): proporción de los seis campos presentes, la que usó WF-2 en el score. */
  completitud?: string | null;
  score: string | null;
  prioridad: string | null;
  resumen_ia: string | null;
  fecha_creacion: string;
  fecha_actualizacion: string;
  agente_id: number | string | null;
  agente_nombre: string | null;
  fecha_asignacion?: string | null;
}

export interface LeadEvento {
  id: number | string;
  tipo_evento: string;
  descripcion: string | null;
  created_at: string;
}

export interface LeadSeguimiento {
  id: number | string;
  prioridad: string;
  accion_agente: string;
  estado: string;
  intento_actual: number;
  intentos_max: number;
  programado_para: string;
  enviado_at: string | null;
}

export interface LeadDetalle {
  lead: ApiLead;
  eventos: LeadEvento[];
  seguimientos: LeadSeguimiento[];
}

const PRIORIDAD_TO_INTENT: Record<string, Intent> = {
  alta: "HOT",
  media: "WARM",
  baja: "COLD",
};

const OPERACION_TO_LABEL: Record<string, OperationType | undefined> = {
  compra: "Compra",
  alquiler: "Alquiler",
  venta: "Venta",
  consulta_general: "Consulta",
};

// Estados de la base → etiqueta del panel. Los primeros los pone el sistema; desde "contactado"
// los marca el agente (WF-7). calificado / en_proceso / baja_prioridad son estados transitorios de WF-2.
export const ESTADO_TO_STATUS: Record<string, LeadStatus> = {
  nuevo: "Pendiente",
  priorizado: "Pendiente",
  calificado: "Pendiente",
  en_proceso: "Pendiente",
  baja_prioridad: "Pendiente",
  en_seguimiento: "En seguimiento",
  revision_manual: "Revisión manual",
  contactado: "Contactado",
  en_negociacion: "En negociación",
  cerrado: "Cerrado",
  perdido: "Perdido",
};

/** Asigna un lead a un agente (WF-8). Un agente solo puede tomarlo para sí; el admin, para cualquiera. */
export async function assignLead(leadId: string, agenteId: number): Promise<{ agente: string }> {
  return api(WEBHOOKS.asignarLead, {
    method: "POST",
    body: JSON.stringify({ lead_id: Number(leadId), agente_id: agenteId }),
  });
}

/** Cambia el estado comercial y/o agrega una nota (WF-7). */
export async function updateLead(
  leadId: string,
  cambios: { estado?: string; nota?: string },
): Promise<{ estado: string; seguimientos_cancelados: number }> {
  return api(WEBHOOKS.actualizarLead, {
    method: "POST",
    body: JSON.stringify({ lead_id: Number(leadId), ...cambios }),
  });
}

/** Lead con historial de eventos (incluye notas) y seguimientos programados (WF-7). */
export async function fetchLeadDetail(leadId: string): Promise<LeadDetalle> {
  return api(`${WEBHOOKS.detalleLead}?id=${encodeURIComponent(leadId)}`);
}

/** Todos los leads, paginando WF-6. */
export async function fetchAllLeads(signal?: AbortSignal): Promise<Lead[]> {
  const timeout = AbortSignal.timeout(30_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
  const LIMIT = 200;
  const all = new Map<string, Lead>();
  for (let offset = 0; ; offset += LIMIT) {
    const data = await api<{ leads?: ApiLead[] }>(
      `${WEBHOOKS.obtenerLeads}?limit=${LIMIT}&offset=${offset}`,
      { signal: requestSignal, cache: "no-store" },
    );
    if (!Array.isArray(data.leads)) throw new Error("Respuesta inválida al sincronizar los leads.");
    // WF-6 puede devolver un ítem vacío (p. ej. un "{}" cuando la consulta no trae filas):
    // sin id no es un lead y aparecería como "Sin nombre" en todas las vistas.
    const crudos = data.leads.filter((l) => l && l.id != null && String(l.id) !== "");
    const batch = crudos.map(mapApiLeadToLead);
    batch.forEach((lead) => all.set(lead.id, lead));
    if (data.leads.length < LIMIT) return [...all.values()];
  }
}

/**
 * Convierte el presupuesto que devuelve Gemini (texto libre: "USD 120.000", "$85000",
 * "150 mil dólares", "1,5 millones") a número. Devuelve null si no hay un monto reconocible:
 * en ese caso la interfaz muestra el texto original en lugar de inventar un valor.
 */
export function parsePresupuesto(texto: string | null): number | null {
  if (!texto) return null;
  const s = texto.toLowerCase().replace(/\s+/g, " ");
  const m = s.match(/\d[\d.,]*/);
  if (!m) return null;
  let num = m[0];
  // Formato argentino: el punto separa miles y la coma, decimales ("120.000,50").
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(num)) num = num.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(num)) num = num.replace(/,/g, "");
  else num = num.replace(",", ".");
  let valor = Number(num);
  if (!Number.isFinite(valor)) return null;
  const resto = s.slice((m.index ?? 0) + m[0].length);
  // En rangos ("entre 80 y 100 mil") el multiplicador del segundo número vale para el primero;
  // se toma el límite inferior del rango.
  const rango = String.raw`^\s*(?:(?:y|a|al|hasta|-|–)\s*\d[\d.,]*\s*)?`;
  if (new RegExp(rango + "(millones|millón|millon|mm?\\b)").test(resto)) valor *= 1_000_000;
  else if (new RegExp(rango + "(mil\\b|k\\b)").test(resto)) valor *= 1_000;
  return valor > 0 ? Math.round(valor) : null;
}

/** Número finito o null: evita que un id vacío o mal formado termine como NaN en filtros y totales. */
function aNumero(v: number | string | null | undefined): number | null {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function mapApiLeadToLead(api: ApiLead): Lead {
  const score = aNumero(api.score);
  return {
    id: String(api.id),
    name: api.nombre_cliente || "Sin nombre",
    email: api.email_cliente ?? "",
    phone: api.telefono_cliente ?? "",
    location: api.zona_interes || "Sin especificar",
    operationType: OPERACION_TO_LABEL[api.tipo_operacion ?? ""] ?? "Consulta",
    budget: parsePresupuesto(api.presupuesto),
    budgetText: api.presupuesto ?? "",
    intent: PRIORIDAD_TO_INTENT[api.prioridad ?? ""] ?? "SIN CLASIFICAR",
    status: ESTADO_TO_STATUS[api.estado] ?? "Pendiente",
    estado: api.estado,
    channel: api.canal,
    agent: api.agente_nombre ?? null,
    agentId: aNumero(api.agente_id),
    score,
    notes: api.resumen_ia ?? api.mensaje ?? "",
    createdAt: api.fecha_creacion ?? "",
  };
}
