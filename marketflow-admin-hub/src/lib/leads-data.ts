// Tipos del dominio usados por el panel. Los datos provienen de n8n (WF-6); no hay datos de ejemplo.
// "SIN CLASIFICAR": lead sin prioridad todavía (en procesamiento, error de IA o revisión manual).
export type Intent = "HOT" | "WARM" | "COLD" | "SIN CLASIFICAR";
// "Consulta": tipo_operacion = consulta_general (la IA no identificó una operación concreta).
export type OperationType = "Compra" | "Alquiler" | "Venta" | "Consulta";
export type LeadStatus =
  | "Pendiente"
  | "En seguimiento"
  | "Revisión manual"
  | "Contactado"
  | "En negociación"
  | "Cerrado"
  | "Perdido";

export const LEAD_STATUSES: LeadStatus[] = [
  "Pendiente",
  "En seguimiento",
  "Revisión manual",
  "Contactado",
  "En negociación",
  "Cerrado",
  "Perdido",
];

/** Estados que el agente puede marcar desde el panel (valor en la base → etiqueta). */
export const ESTADOS_EDITABLES: { value: string; label: LeadStatus }[] = [
  { value: "en_seguimiento", label: "En seguimiento" },
  { value: "contactado", label: "Contactado" },
  { value: "en_negociacion", label: "En negociación" },
  { value: "cerrado", label: "Cerrado" },
  { value: "perdido", label: "Perdido" },
];

export interface Lead {
  id: string;
  name: string;
  email: string;
  phone: string;
  intent: Intent;
  operationType: OperationType;
  location: string;
  status: LeadStatus;
  /** Estado tal como está en la base (nuevo, en_seguimiento, contactado, ...). */
  estado: string;
  /** Canal de entrada (web, whatsapp, ...). */
  channel: string;
  agent: string | null;
  agentId: number | null;
  score: number | null;
  /** Monto normalizado; null si el presupuesto no se informó o no se pudo interpretar. */
  budget: number | null;
  /** Presupuesto tal como lo extrajo la IA (incluye la moneda). */
  budgetText: string;
  notes: string;
  createdAt: string;
}
