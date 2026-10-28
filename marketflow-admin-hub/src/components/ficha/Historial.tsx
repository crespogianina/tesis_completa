import { useMemo, useState } from "react";
import {
  CalendarClock,
  Cog,
  Mail,
  MapPinned,
  MessageCircle,
  MessageSquareQuote,
  Phone,
  StickyNote,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { LeadEvento } from "@/lib/api-leads";
import type { EmailSeguimiento, MensajeCliente } from "@/lib/api-propiedades";
import {
  haceCuanto,
  leerActividad,
  RESPUESTAS_CLIENTE,
  TIPOS_ACTIVIDAD,
  type Actividad,
  type TipoActividad,
} from "@/lib/lead-ui";

const EVENTOS: Record<string, string> = {
  lead_recibido: "Lead recibido",
  duplicado_detectado: "El cliente volvió a escribir (duplicado)",
  ia_procesado: "Clasificado por la IA",
  revision_manual_requerida: "Enviado a revisión manual (la IA no pudo clasificarlo)",
  score_discrepancia: "Score recalculado en la auditoría",
  seguimiento_programado: "Seguimiento programado",
  seguimiento_cancelado: "Seguimiento cancelado",
  seguimiento_omitido: "Seguimiento omitido",
  reintento_programado: "Reintento programado",
  ciclo_seguimiento_cerrado: "Ciclo de seguimiento cerrado",
  notificacion_agente_enviada: "Aviso enviado al equipo",
  agente_asignado: "Agente asignado",
  estado_cambiado: "Cambio de etapa",
};

// Eventos que ya se muestran de otra forma (el mensaje del cliente, el email enviado, la actividad).
const OCULTOS = new Set(["seguimiento_enviado", "nota_agente", "duplicado_detectado"]);

const ICONO_ACTIVIDAD: Record<TipoActividad, LucideIcon> = {
  llamada: Phone,
  whatsapp: MessageCircle,
  email: Mail,
  visita: MapPinned,
  nota: StickyNote,
};

type Clase = "cliente" | "email" | "actividad" | "sistema";

interface Item {
  key: string;
  fecha: string;
  clase: Clase;
  titulo: string;
  detalle?: string | null;
  actividad?: Actividad;
}

const ESTILO: Record<Clase, { punto: string; caja: string; icono: LucideIcon }> = {
  cliente: {
    punto: "bg-emerald-500",
    caja: "border-emerald-200 bg-emerald-50/60 dark:border-emerald-900 dark:bg-emerald-950/30",
    icono: MessageSquareQuote,
  },
  email: {
    punto: "bg-sky-500",
    caja: "border-sky-200 bg-sky-50/60 dark:border-sky-900 dark:bg-sky-950/30",
    icono: Mail,
  },
  actividad: {
    punto: "bg-amber-500",
    caja: "border-amber-200 bg-amber-50/60 dark:border-amber-900 dark:bg-amber-950/30",
    icono: StickyNote,
  },
  sistema: { punto: "bg-muted-foreground/40", caja: "", icono: Cog },
};

const FILTROS: { value: Clase | "todo"; label: string }[] = [
  { value: "todo", label: "Todo" },
  { value: "cliente", label: "Cliente" },
  { value: "actividad", label: "Actividades" },
  { value: "email", label: "Emails" },
  { value: "sistema", label: "Sistema" },
];

const fecha = (s: string) =>
  new Date(s).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const canalTexto = (c: string) =>
  c === "whatsapp" ? "WhatsApp" : c === "web" ? "el formulario web" : c;

export function armarHistorial(
  eventos: LeadEvento[],
  mensajes: MensajeCliente[],
  emails: EmailSeguimiento[],
  canal: string,
): Item[] {
  const items: Item[] = [];
  mensajes.forEach((m, i) =>
    items.push({
      key: `m${m.id}`,
      fecha: m.created_at,
      clase: "cliente",
      titulo:
        i === 0 ? `Consulta del cliente por ${canalTexto(canal)}` : "El cliente volvió a escribir",
      detalle: m.texto,
    }),
  );
  for (const e of emails) {
    if (!e.enviado_at) continue; // los programados se ven en "En qué quedó"
    items.push({
      key: `s${e.id}`,
      fecha: e.enviado_at,
      clase: "email",
      titulo: `Email de seguimiento ${e.intento_actual} de ${e.intentos_max} enviado`,
      detalle: [e.asunto_email, e.cuerpo_email].filter(Boolean).join("\n\n"),
    });
  }
  for (const e of eventos) {
    if (e.tipo_evento === "nota_agente") {
      const a = leerActividad(e.descripcion ?? "");
      const tipo = TIPOS_ACTIVIDAD.find((t) => t.value === a.tipo)?.label ?? "Nota";
      items.push({
        key: `e${e.id}`,
        fecha: e.created_at,
        clase: "actividad",
        titulo: a.autor ? `${tipo} · ${a.autor}` : tipo,
        detalle: a.texto,
        actividad: a,
      });
    } else if (!OCULTOS.has(e.tipo_evento)) {
      items.push({
        key: `e${e.id}`,
        fecha: e.created_at,
        clase: "sistema",
        titulo: EVENTOS[e.tipo_evento] ?? e.tipo_evento.replace(/_/g, " "),
        detalle: e.descripcion,
      });
    }
  }
  return items.sort((a, b) => b.fecha.localeCompare(a.fecha));
}

/** Línea de tiempo: lo más reciente arriba, con filtro por tipo. */
export function LineaDeTiempo({ items, cargando }: { items: Item[]; cargando: boolean }) {
  const [filtro, setFiltro] = useState<Clase | "todo">("todo");
  const visibles = useMemo(
    () => (filtro === "todo" ? items : items.filter((i) => i.clase === filtro)),
    [items, filtro],
  );
  const cuenta = (c: Clase | "todo") =>
    c === "todo" ? items.length : items.filter((i) => i.clase === c).length;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar historial">
        {FILTROS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFiltro(f.value)}
            aria-pressed={filtro === f.value}
            className={`flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors ${
              filtro === f.value
                ? "border-foreground bg-foreground text-background"
                : "hover:bg-muted"
            }`}
          >
            {f.value !== "todo" && (
              <span className={`h-2 w-2 rounded-full ${ESTILO[f.value].punto}`} />
            )}
            {f.label} <span className="tabular-nums opacity-70">{cuenta(f.value)}</span>
          </button>
        ))}
      </div>

      {cargando && items.length === 0 && (
        <p className="text-sm text-muted-foreground">Cargando historial…</p>
      )}
      {!cargando && visibles.length === 0 && (
        <p className="text-sm text-muted-foreground">No hay nada para mostrar.</p>
      )}

      <ol className="relative ml-2 space-y-3 border-l pl-6">
        {visibles.map((i) => {
          const est = ESTILO[i.clase];
          const Icono = i.actividad?.tipo ? ICONO_ACTIVIDAD[i.actividad.tipo] : est.icono;
          const resp = RESPUESTAS_CLIENTE.find((r) => r.value === i.actividad?.respuesta);
          return (
            <li key={i.key} className="relative">
              <span
                className={`absolute -left-[35px] top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-background text-white ${est.punto}`}
              >
                <Icono className="h-3 w-3" />
              </span>
              <div className={i.clase === "sistema" ? "" : `rounded-lg border p-3 ${est.caja}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span
                    className={`text-sm ${i.clase === "sistema" ? "text-muted-foreground" : "font-medium"}`}
                  >
                    {i.titulo}
                    {resp && (
                      <Badge
                        className={`ml-2 border-transparent px-1.5 py-0 text-[10px] ${resp.clase}`}
                      >
                        {resp.label}
                      </Badge>
                    )}
                  </span>
                  <span
                    className="text-xs text-muted-foreground tabular-nums"
                    title={fecha(i.fecha)}
                  >
                    {fecha(i.fecha)} · {haceCuanto(i.fecha)}
                  </span>
                </div>
                {i.detalle && (
                  <p
                    className={`mt-1 whitespace-pre-wrap text-sm ${
                      i.clase === "sistema" ? "text-xs text-muted-foreground" : ""
                    } ${i.clase === "email" ? "line-clamp-4" : ""}`}
                  >
                    {i.detalle}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

const CONTACTO: TipoActividad[] = ["llamada", "whatsapp", "email", "visita"];

/** Resumen para retomar el lead: último movimiento, último contacto, opinión del cliente y próximo seguimiento. */
export function EnQueQuedo({
  items,
  emails,
  creado,
}: {
  items: Item[];
  emails: EmailSeguimiento[];
  creado: string;
}) {
  const ultimoMovimiento =
    items.find((i) => i.clase === "actividad" || i.titulo === "Cambio de etapa") ?? items[0];
  const ultimoContacto = items.find(
    (i) =>
      (i.clase === "actividad" && i.actividad?.tipo && CONTACTO.includes(i.actividad.tipo)) ||
      i.clase === "email",
  );
  const opinion = items.find((i) => i.actividad?.respuesta);
  const resp = RESPUESTAS_CLIENTE.find((r) => r.value === opinion?.actividad?.respuesta);
  const proximo = emails
    .filter((e) => e.estado === "pendiente")
    .sort((a, b) => a.programado_para.localeCompare(b.programado_para))[0];

  return (
    <div className="grid grid-cols-1 gap-0 divide-y rounded-lg border bg-muted/20 sm:grid-cols-2 sm:divide-y-0 2xl:grid-cols-4">
      <Dato titulo="Último movimiento">
        {ultimoMovimiento ? (
          <>
            <p className="line-clamp-2 text-sm font-medium">{ultimoMovimiento.titulo}</p>
            {ultimoMovimiento.clase === "actividad" && ultimoMovimiento.detalle && (
              <p className="line-clamp-2 text-xs text-muted-foreground">
                «{ultimoMovimiento.detalle}»
              </p>
            )}
            <p className="text-xs text-muted-foreground">{haceCuanto(ultimoMovimiento.fecha)}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Sin movimientos</p>
        )}
      </Dato>
      <Dato titulo="Último contacto con el cliente">
        {ultimoContacto ? (
          <>
            <p className="text-sm font-medium">{haceCuanto(ultimoContacto.fecha)}</p>
            <p className="line-clamp-1 text-xs text-muted-foreground">{ultimoContacto.titulo}</p>
          </>
        ) : (
          <>
            <p className="text-sm font-medium text-red-600 dark:text-red-400">Nunca</p>
            <p className="text-xs text-muted-foreground">Entró {haceCuanto(creado)}</p>
          </>
        )}
      </Dato>
      <Dato titulo="Opinión del cliente">
        {resp ? (
          <>
            <Badge className={`border-transparent ${resp.clase}`}>{resp.label}</Badge>
            <p className="mt-1 text-xs text-muted-foreground">
              según la actividad de {haceCuanto(opinion!.fecha)}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Todavía no registrada</p>
        )}
      </Dato>
      <Dato titulo="Próximo seguimiento automático">
        {proximo ? (
          <>
            <p className="flex items-center gap-1.5 text-sm font-medium">
              <CalendarClock className="h-3.5 w-3.5" /> {fecha(proximo.programado_para)}
            </p>
            <p className="text-xs text-muted-foreground">
              Email {proximo.intento_actual} de {proximo.intentos_max}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">Ninguno programado</p>
        )}
      </Dato>
    </div>
  );
}

function Dato({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0 p-3 sm:border-r sm:even:border-r-0 2xl:even:border-r 2xl:last:border-r-0">
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {titulo}
      </p>
      {children}
    </div>
  );
}
