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
export const ORDEN_PRIORIDAD: Record<Intent, number> = {
  HOT: 0,
  WARM: 1,
  "SIN CLASIFICAR": 2,
  COLD: 3,
};

/** El agente todavía no habló con el cliente. */
export const ESTADOS_SIN_CONTACTAR: LeadStatus[] = [
  "Pendiente",
  "En seguimiento",
  "Revisión manual",
];
/** Hay conversación abierta con el cliente. */
export const ESTADOS_EN_CURSO: LeadStatus[] = ["Contactado", "En negociación"];

export const sinContactar = (l: Lead) => ESTADOS_SIN_CONTACTAR.includes(l.status);
export const enCurso = (l: Lead) => ESTADOS_EN_CURSO.includes(l.status);
export const abierto = (l: Lead) => sinContactar(l) || enCurso(l);

/**
 * Horas máximas sin contactar antes de marcar el lead como atrasado. Son una referencia de
 * "velocidad de respuesta" (cuanto más prioritario, menos espera); se ajustan acá.
 */
export const HORAS_MAX_SIN_CONTACTO: Record<Intent, number> = {
  HOT: 1,
  WARM: 24,
  "SIN CLASIFICAR": 24,
  COLD: 72,
};

/** Horas transcurridas; 0 si la fecha falta o no se puede leer (así no aparece "NaN" ni cuenta como atrasado). */
export const horasDesde = (iso: string) => {
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? (Date.now() - t) / 3_600_000 : 0;
};

export const atrasado = (l: Lead) =>
  sinContactar(l) && horasDesde(l.createdAt) > HORAS_MAX_SIN_CONTACTO[l.intent];

/** "hace 5 min", "hace 3 h", "hace 2 días". */
export function haceCuanto(iso: string): string {
  if (!Number.isFinite(new Date(iso).getTime())) return "fecha desconocida";
  const h = horasDesde(iso);
  if (h < 1) return `hace ${Math.max(1, Math.round(h * 60))} min`;
  if (h < 24) return `hace ${Math.floor(h)} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

// ── Etapas del embudo ─────────────────────────────────────────────────────
// Colores propios (gris, celeste, violeta, esmeralda, piedra) para no confundirse con los de prioridad
// (rojo, amarillo, verde). Se usan iguales en la tabla, el tablero, la bandeja y la ficha.

export type Etapa = "sin_contactar" | "contactado" | "en_negociacion" | "cerrado" | "perdido";

export interface EtapaInfo {
  key: Etapa;
  label: string;
  ayuda: string;
  /** Estados del panel que caen en esta etapa. */
  estados: LeadStatus[];
  /** Estado que se guarda al pasar el lead a esta etapa (valor de la base, ver ESTADOS_EDITABLES). */
  destino: string;
  /** Punto o barra de color. */
  color: string;
  /** Badge: fondo suave + texto. */
  badge: string;
  /** Anillo de la etapa actual en la barra (clase literal para que Tailwind la genere). */
  ring: string;
}

export const ETAPAS: EtapaInfo[] = [
  {
    key: "sin_contactar",
    label: "Sin contactar",
    ayuda: "Todavía nadie habló con el cliente",
    estados: ["Pendiente", "En seguimiento", "Revisión manual"],
    destino: "en_seguimiento",
    color: "bg-slate-400",
    ring: "ring-slate-400",
    badge: "border-transparent bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200",
  },
  {
    key: "contactado",
    label: "Contactado",
    ayuda: "Primer contacto hecho",
    estados: ["Contactado"],
    destino: "contactado",
    color: "bg-sky-500",
    ring: "ring-sky-500",
    badge: "border-transparent bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  },
  {
    key: "en_negociacion",
    label: "En negociación",
    ayuda: "Visitas, ofertas, condiciones",
    estados: ["En negociación"],
    destino: "en_negociacion",
    color: "bg-violet-500",
    ring: "ring-violet-500",
    badge:
      "border-transparent bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  },
  {
    key: "cerrado",
    label: "Cerrado",
    ayuda: "Operación concretada",
    estados: ["Cerrado"],
    destino: "cerrado",
    color: "bg-emerald-600",
    ring: "ring-emerald-600",
    badge:
      "border-transparent bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  },
  {
    key: "perdido",
    label: "Perdido",
    ayuda: "El cliente no siguió",
    estados: ["Perdido"],
    destino: "perdido",
    color: "bg-stone-500",
    ring: "ring-stone-500",
    badge: "border-transparent bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  },
];

export const etapaDe = (status: LeadStatus): EtapaInfo =>
  ETAPAS.find((e) => e.estados.includes(status)) ?? ETAPAS[0];

/** Clases del badge de estado: el color de su etapa. */
export const estadoBadgeClass = (status: LeadStatus) => etapaDe(status).badge;

// ── Actividades del agente ────────────────────────────────────────────────
// Se guardan como nota (WF-7) con un prefijo: "[llamada · interesado] texto". WF-7 antepone el autor
// ("Ana López: [llamada · interesado] texto"), así que el historial queda legible aun sin el panel.

export const TIPOS_ACTIVIDAD = [
  { value: "llamada", label: "Llamada" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "email", label: "Email" },
  { value: "visita", label: "Visita" },
  { value: "nota", label: "Nota interna" },
] as const;

export const RESPUESTAS_CLIENTE = [
  {
    value: "interesado",
    label: "Interesado",
    clase: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  },
  {
    value: "dudoso",
    label: "Dudoso",
    clase: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
  {
    value: "no_interesado",
    label: "No interesado",
    clase: "bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300",
  },
  {
    value: "sin_respuesta",
    label: "No respondió",
    clase: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
] as const;

export type TipoActividad = (typeof TIPOS_ACTIVIDAD)[number]["value"];
export type RespuestaCliente = (typeof RESPUESTAS_CLIENTE)[number]["value"];

export function formatearActividad(
  tipo: TipoActividad,
  respuesta: RespuestaCliente | null,
  texto: string,
): string {
  return `[${tipo}${respuesta ? ` · ${respuesta}` : ""}] ${texto.trim()}`;
}

export interface Actividad {
  autor: string | null;
  tipo: TipoActividad | null;
  respuesta: RespuestaCliente | null;
  texto: string;
}

/** Lee una nota del historial. Las notas viejas (sin prefijo) quedan como texto libre. */
export function leerActividad(descripcion: string): Actividad {
  const m = descripcion.match(/^(.{1,120}?): \[(\w+)(?: · (\w+))?\] ([\s\S]*)$/);
  const tipoOk = (t: string): t is TipoActividad => TIPOS_ACTIVIDAD.some((x) => x.value === t);
  const respOk = (r: string): r is RespuestaCliente =>
    RESPUESTAS_CLIENTE.some((x) => x.value === r);
  if (m && tipoOk(m[2])) {
    return { autor: m[1], tipo: m[2], respuesta: m[3] && respOk(m[3]) ? m[3] : null, texto: m[4] };
  }
  const sinPrefijo = descripcion.match(/^(.{1,120}?): ([\s\S]*)$/);
  return sinPrefijo
    ? { autor: sinPrefijo[1], tipo: null, respuesta: null, texto: sinPrefijo[2] }
    : { autor: null, tipo: null, respuesta: null, texto: descripcion };
}

/**
 * Número para wa.me (formato internacional, sin "+"). Los teléfonos locales argentinos
 * ("2615548135", "0261 15 554-8135") se llevan a 549 + área + número, como pide WhatsApp para celulares.
 */
export function linkWhatsApp(telefono: string): string {
  let d = telefono.replace(/\D/g, "");
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("54")) return d;
  d = d.replace(/^0/, "");
  // El "15" de celular va después del código de área (2 a 4 dígitos): se quita si sobra.
  if (d.length === 12) d = d.replace(/^(\d{2,4}?)15(\d{6,8})$/, "$1$2");
  return d.length === 10 ? `549${d}` : d;
}

/**
 * Teléfono legible para la ficha y la lista. "5492615557788" → "+54 9 261 555-7788";
 * "2615557788" → "261 555-7788". Si el número no tiene un formato argentino reconocible
 * se muestra tal cual llegó.
 */
export function formatTelefono(telefono: string | null | undefined): string {
  if (!telefono) return "";
  let d = telefono.replace(/\D/g, "");
  let prefijo = "";
  if (d.startsWith("549") && d.length === 13) {
    prefijo = "+54 9 ";
    d = d.slice(3);
  } else if (d.startsWith("54") && d.length === 12) {
    prefijo = "+54 ";
    d = d.slice(2);
  } else if (d.startsWith("0") && d.length === 11) {
    d = d.slice(1);
  }
  if (d.length !== 10) return telefono.trim();
  // Buenos Aires usa código de área de 2 dígitos; el resto del país (Mendoza: 261), de 3.
  const local = d.startsWith("11")
    ? `11 ${d.slice(2, 6)}-${d.slice(6)}`
    : `${d.slice(0, 3)} ${d.slice(3, 6)}-${d.slice(6)}`;
  return prefijo + local;
}

/**
 * Presupuesto con separador de miles argentino, sin cambiar el texto que extrajo Gemini:
 * "ARS 450000" → "ARS 450.000"; "USD 120.000" queda igual.
 */
export function formatPresupuesto(texto: string | null | undefined): string {
  if (!texto) return "";
  return texto.replace(/(?<![\d.,])\d{4,}(?![\d.,]*\d)/g, (n) =>
    Number(n).toLocaleString("es-AR", { maximumFractionDigits: 0 }),
  );
}
