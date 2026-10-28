import { WEBHOOKS } from "@/lib/config";
import { api } from "@/lib/auth";

export type OperacionPropiedad = "compra" | "alquiler";
export type TipoPropiedad = "departamento" | "casa" | "local" | "terreno" | "cochera" | "otro";
export type EstadoPropiedad = "disponible" | "reservada" | "vendida" | "alquilada" | "pausada";
export type Moneda = "ARS" | "USD";
export type Disposicion = "frente" | "contrafrente" | "interno" | "lateral";

/** Propiedad del catálogo (tabla `propiedades`, WF-9). Postgres devuelve los numéricos como texto. */
export interface Propiedad {
  id: number;
  titulo: string;
  descripcion_corta: string | null;
  descripcion_larga: string | null;
  /** 'compra' = en venta (la busca un lead que quiere comprar). */
  tipo_operacion: OperacionPropiedad;
  tipo_propiedad: TipoPropiedad;
  estado: EstadoPropiedad;
  zona: string | null;
  direccion: string | null;
  ciudad: string | null;
  provincia: string | null;
  ambientes: number | null;
  dormitorios: number | null;
  banos: number | null;
  /** Superficie cubierta. */
  superficie_m2: number | null;
  superficie_total: number | null;
  /** 0 = planta baja. */
  piso: number | null;
  cochera: boolean;
  /** 0 = a estrenar. */
  antiguedad_anios: number | null;
  disposicion: Disposicion | null;
  orientacion: string | null;
  /** null = sin dato. */
  apto_credito: boolean | null;
  acepta_mascotas: boolean | null;
  amenities: string[];
  latitud: number | null;
  longitud: number | null;
  precio: number | null;
  moneda: Moneda;
  expensas: number | null;
  url_ficha: string | null;
  destacada: boolean;
  agente_nombre: string | null;
  agente_telefono: string | null;
  agente_email: string | null;
  /** Ids de las fotos (tabla propiedad_fotos), la portada primero. */
  fotos: string[];
}

/** Cómo cumple una propiedad cada cosa que pidió el cliente (lo calcula WF-9). */
export interface Criterio {
  clave: "tipo" | "zona" | "dormitorios" | "precio";
  /** ok = cumple; cerca = casi (una sola diferencia se tolera); no = no cumple; sd = sin dato para comparar. */
  estado: "ok" | "cerca" | "no" | "sd";
  texto: string;
}

export interface PropiedadSugerida extends Propiedad {
  criterios: Criterio[];
  /** Comodidades que pidió el cliente y si esta propiedad las tiene. */
  extras: { etiqueta: string; tiene: boolean }[];
  distancia_km: number | null;
  /** % respecto del presupuesto del lead (negativo = más barata); null si no se puede comparar. */
  diferencia_precio_pct: number | null;
  /** Ya figura en una nota "Le envié ..." del historial. */
  ya_enviada: boolean;
}

/** Lo que el sistema entendió que busca el cliente. */
export interface PedidoCliente {
  operacion: string;
  tipo: string | null;
  zona: string | null;
  /** false = escribió una zona que no está en el listado de zonas de Mendoza. */
  zona_reconocida: boolean;
  dormitorios: number | null;
  ambientes: number | null;
  presupuesto: { monto: number; moneda: string } | null;
  extras: string[];
}

export type ClaveGrupo = "cumplen" | "parecidas" | "presupuesto" | "alternativas";

export interface ResultadoSugeridas {
  tipo_operacion: string;
  pedido: PedidoCliente;
  grupos: { clave: ClaveGrupo; total: number; items: PropiedadSugerida[] }[];
  total_candidatas: number;
  descartadas: number;
}

export const OPERACION_PROPIEDAD: Record<OperacionPropiedad, string> = {
  compra: "En venta",
  alquiler: "En alquiler",
};
export const TIPOS_PROPIEDAD: TipoPropiedad[] = [
  "departamento",
  "casa",
  "local",
  "terreno",
  "cochera",
  "otro",
];
export const ESTADOS_PROPIEDAD: { value: EstadoPropiedad; label: string; clase: string }[] = [
  {
    value: "disponible",
    label: "Disponible",
    clase: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  },
  {
    value: "reservada",
    label: "Reservada",
    clase: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  },
  {
    value: "vendida",
    label: "Vendida",
    clase: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  {
    value: "alquilada",
    label: "Alquilada",
    clase: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
  },
  {
    value: "pausada",
    label: "Pausada",
    clase: "bg-slate-100 text-slate-500 dark:bg-slate-900 dark:text-slate-400",
  },
];

export const DISPOSICIONES: Disposicion[] = ["frente", "contrafrente", "interno", "lateral"];
export const ORIENTACIONES = [
  "norte",
  "noreste",
  "este",
  "sureste",
  "sur",
  "suroeste",
  "oeste",
  "noroeste",
];

const num = (v: unknown) =>
  v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null;

function normalizar<T extends Propiedad>(p: T): T {
  return {
    ...p,
    id: Number(p.id),
    ambientes: num(p.ambientes),
    dormitorios: num(p.dormitorios),
    banos: num(p.banos),
    superficie_m2: num(p.superficie_m2),
    superficie_total: num(p.superficie_total),
    piso: num(p.piso),
    antiguedad_anios: num(p.antiguedad_anios),
    latitud: num(p.latitud),
    longitud: num(p.longitud),
    precio: num(p.precio),
    expensas: num(p.expensas),
    cochera: p.cochera === true,
    amenities: p.amenities ?? [],
    fotos: p.fotos ?? [],
  };
}

/** "USD 85.000" / "ARS 280.000/mes". */
export function precioTexto(p: Pick<Propiedad, "precio" | "moneda" | "tipo_operacion">): string {
  if (p.precio == null) return "Consultar";
  return `${p.moneda} ${p.precio.toLocaleString("es-AR")}${p.tipo_operacion === "alquiler" ? "/mes" : ""}`;
}

/** "2 dorm. · 1 baño · 58 m²" con lo que haya cargado. */
export function caracteristicas(p: Propiedad): string {
  return [
    p.ambientes != null && `${p.ambientes} amb.`,
    p.dormitorios != null && `${p.dormitorios} dorm.`,
    p.banos != null && `${p.banos} ${p.banos === 1 ? "baño" : "baños"}`,
    p.superficie_m2 != null && `${p.superficie_m2} m²`,
  ]
    .filter(Boolean)
    .join(" · ");
}

export async function fetchPropiedades(): Promise<Propiedad[]> {
  const data = await api<{ propiedades: Propiedad[] }>(WEBHOOKS.propiedades);
  return (data.propiedades ?? []).map(normalizar);
}

export async function fetchPropiedad(id: number): Promise<Propiedad | null> {
  const data = await api<{ propiedades: Propiedad[] }>(`${WEBHOOKS.propiedades}?id=${id}`);
  const p = data.propiedades?.[0];
  return p ? normalizar(p) : null;
}

export type PropiedadInput = Omit<Propiedad, "id" | "fotos"> & { id?: number };

export async function savePropiedad(input: PropiedadInput): Promise<Propiedad> {
  const data = await api<{ propiedad: Propiedad }>(WEBHOOKS.guardarPropiedad, {
    method: "POST",
    body: JSON.stringify(input),
  });
  // El guardado no devuelve las fotos: las conserva quien llama.
  return normalizar({ ...data.propiedad, fotos: [] });
}

/** URL pública de una foto (sirve para <img> y para mandársela al cliente). */
export const fotoUrl = (id: string) => `${WEBHOOKS.verFoto}?id=${id}`;

/** Sube una foto ya achicada (data URL). Devuelve la lista de fotos de la propiedad. */
export async function subirFoto(propiedadId: number, imagen: string): Promise<string[]> {
  const data = await api<{ fotos: string[] }>(WEBHOOKS.subirFoto, {
    method: "POST",
    body: JSON.stringify({ propiedad_id: propiedadId, imagen }),
  });
  return data.fotos ?? [];
}

export async function editarFoto(id: string, accion: "borrar" | "portada"): Promise<string[]> {
  const data = await api<{ fotos: string[] }>(WEBHOOKS.editarFoto, {
    method: "POST",
    body: JSON.stringify({ id, accion }),
  });
  return data.fotos ?? [];
}

/** "Planta baja" / "Piso 8". */
export const pisoTexto = (piso: number) => (piso === 0 ? "Planta baja" : `Piso ${piso}`);
export const antiguedadTexto = (a: number) =>
  a === 0 ? "A estrenar" : `${a} ${a === 1 ? "año" : "años"}`;

export async function fetchSugeridas(leadId: string): Promise<ResultadoSugeridas> {
  const data = await api<ResultadoSugeridas>(
    `${WEBHOOKS.propiedadesSugeridas}?lead_id=${encodeURIComponent(leadId)}`,
  );
  return {
    ...data,
    grupos: (data.grupos ?? []).map((g) => ({
      ...g,
      items: g.items.map((s) => ({
        ...normalizar(s),
        distancia_km: num(s.distancia_km),
        diferencia_precio_pct: num(s.diferencia_precio_pct),
        extras: s.extras ?? [],
        criterios: s.criterios ?? [],
      })),
    })),
  };
}

export interface MensajeCliente {
  id: number;
  texto: string;
  created_at: string;
}

export interface EmailSeguimiento {
  id: number;
  asunto_email: string | null;
  cuerpo_email: string | null;
  estado: string;
  accion_agente: string;
  intento_actual: number;
  intentos_max: number;
  programado_para: string;
  enviado_at: string | null;
}

/** Otra consulta de la misma persona (mismo cliente, teléfono o email). */
export interface OtraConsulta {
  id: number;
  fecha_creacion: string;
  estado: string;
  canal: string;
  prioridad: string | null;
  mensaje: string;
  agente_nombre: string | null;
}

/** Lo que dijo el cliente, los emails de seguimiento y sus otras consultas (WF-9). */
export async function fetchConversacion(leadId: string): Promise<{
  mensajes: MensajeCliente[];
  emails: EmailSeguimiento[];
  otros_leads: OtraConsulta[];
}> {
  const data = await api<{
    mensajes: MensajeCliente[];
    emails: EmailSeguimiento[];
    otros_leads: OtraConsulta[];
  }>(`${WEBHOOKS.conversacionLead}?lead_id=${encodeURIComponent(leadId)}`);
  return { mensajes: data.mensajes ?? [], emails: data.emails ?? [], otros_leads: data.otros_leads ?? [] };
}

/** Link de Google Maps para mandarle al cliente (se abre en la app del celular). */
export const linkMapa = (p: Pick<Propiedad, "latitud" | "longitud">) =>
  p.latitud != null && p.longitud != null
    ? `https://www.google.com/maps/search/?api=1&query=${p.latitud},${p.longitud}`
    : null;

export const zonaTexto = (z: string | null) =>
  z ? z.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : "Sin zona";

/** Resumen de una propiedad para pegar en un mensaje al cliente. */
export function textoPropiedad(p: Propiedad): string {
  const expensas = p.expensas ? ` + expensas ${p.moneda} ${p.expensas.toLocaleString("es-AR")}` : "";
  const extras = [
    p.cochera && "con cochera",
    p.apto_credito && "apto crédito",
    p.acepta_mascotas && "acepta mascotas",
    p.antiguedad_anios === 0 && "a estrenar",
  ].filter(Boolean);
  const mapa = linkMapa(p);
  return [
    p.titulo,
    [zonaTexto(p.zona), p.direccion].filter(Boolean).join(" · "),
    caracteristicas(p),
    extras.length ? extras.join(", ").replace(/^./, (c) => c.toUpperCase()) : null,
    `${precioTexto(p)}${expensas}`,
    mapa ? `Ubicación: ${mapa}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}
