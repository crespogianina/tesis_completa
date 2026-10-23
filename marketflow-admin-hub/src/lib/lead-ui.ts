import type { Intent, Lead, LeadStatus } from "./leads-data";

export function intentBadgeClass(intent: Intent) {
  switch (intent) {
    case "HOT":
      return "bg-red-500 hover:bg-red-500/90 text-white border-transparent";
    case "WARM":
      return "bg-yellow-400 hover:bg-yellow-400/90 text-yellow-950 border-transparent";
    case "COLD":
      return "bg-green-500 hover:bg-green-500/90 text-white border-transparent";
    case "SIN CLASIFICAR":
      return "bg-muted text-muted-foreground hover:bg-muted border-transparent";
  }
}

export const PRIORIDAD_LABEL: Record<Intent, string> = {
  HOT: "Prioridad alta",
  WARM: "Prioridad media",
  COLD: "Prioridad baja",
  "SIN CLASIFICAR": "Sin clasificar",
};

/** Orden para listas de trabajo: primero lo más prioritario. */
export const ORDEN_PRIORIDAD: Record<Intent, number> = { HOT: 0, WARM: 1, "SIN CLASIFICAR": 2, COLD: 3 };

/** El agente todavía no habló con el cliente. */
export const ESTADOS_SIN_CONTACTAR: LeadStatus[] = ["Pendiente", "En seguimiento", "Revisión manual"];
/** Hay conversación abierta con el cliente. */
export const ESTADOS_EN_CURSO: LeadStatus[] = ["Contactado", "En negociación"];

export const sinContactar = (l: Lead) => ESTADOS_SIN_CONTACTAR.includes(l.status);
export const enCurso = (l: Lead) => ESTADOS_EN_CURSO.includes(l.status);
export const abierto = (l: Lead) => sinContactar(l) || enCurso(l);

/**
 * Horas máximas sin contactar antes de marcar el lead como atrasado. Son una referencia de
 * "velocidad de respuesta" (cuanto más prioritario, menos espera); se ajustan acá.
 */
export const HORAS_MAX_SIN_CONTACTO: Record<Intent, number> = { HOT: 1, WARM: 24, "SIN CLASIFICAR": 24, COLD: 72 };

export const horasDesde = (iso: string) => (Date.now() - new Date(iso).getTime()) / 3_600_000;

export const atrasado = (l: Lead) => sinContactar(l) && horasDesde(l.createdAt) > HORAS_MAX_SIN_CONTACTO[l.intent];

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export function haceCuanto(iso: string): string {
  const h = horasDesde(iso);
  if (h < 1) return `hace ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `hace ${Math.floor(h)} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}
