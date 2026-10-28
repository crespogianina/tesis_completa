import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Check,
  CircleAlert,
  CircleHelp,
  Copy,
  ExternalLink,
  ImageOff,
  Info,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Star,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { EnviarFotos } from "@/components/propiedad/EnviarFotos";
import {
  caracteristicas,
  fotoUrl,
  linkMapa,
  precioTexto,
  type ClaveGrupo,
  type Criterio,
  type PedidoCliente,
  type PropiedadSugerida,
  type ResultadoSugeridas,
} from "@/lib/api-propiedades";
import { linkWhatsApp } from "@/lib/lead-ui";
import type { Lead } from "@/lib/leads-data";

interface Props {
  lead: Lead;
  agente: string | null;
  resultado: ResultadoSugeridas | null;
  error: boolean;
  /** Deja constancia del envío en el historial (como actividad). */
  onEnviado: (canal: "whatsapp" | "email", titulos: string[]) => Promise<boolean>;
}

// Casilla nativa: el Checkbox de Radix entra en un bucle de renderizado con React 19 en esta lista.
const CASILLA = "h-4 w-4 shrink-0 cursor-pointer rounded-sm accent-primary";

const ZONA = (z: string | null) =>
  z ? z.replace(/\b\p{L}/gu, (c) => c.toUpperCase()) : "Sin zona";

// Los grupos nunca se mezclan: el agente ve primero lo que cumple todo y, separado, lo que no.
const GRUPOS: Record<ClaveGrupo, { titulo: string; ayuda: string; clase: string }> = {
  cumplen: {
    titulo: "Cumplen lo que pidió",
    ayuda: "Zona, tipo, dormitorios y presupuesto.",
    clase: "border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200",
  },
  parecidas: {
    titulo: "Parecidas: una sola diferencia",
    ayuda: "Por ejemplo, en una zona cercana o con un dormitorio menos.",
    clase: "border-sky-300 bg-sky-50 text-sky-900 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-200",
  },
  presupuesto: {
    titulo: "Si puede estirar el presupuesto",
    ayuda: "Cumplen lo demás, pero cuestan entre 10 % y 30 % más.",
    clase: "border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200",
  },
  alternativas: {
    titulo: "No cumplen lo que pidió",
    ayuda: "Lo menos alejado del pedido, por si el cliente quiere ampliar la búsqueda.",
    clase: "border-stone-300 bg-stone-50 text-stone-800 dark:border-stone-700 dark:bg-stone-900/40 dark:text-stone-200",
  },
};

const ICONO_CRITERIO: Record<Criterio["estado"], { Icono: typeof Check; clase: string; label: string }> = {
  ok: { Icono: Check, clase: "text-emerald-600", label: "Cumple" },
  cerca: { Icono: CircleAlert, clase: "text-amber-600", label: "Casi" },
  no: { Icono: X, clase: "text-red-600", label: "No cumple" },
  sd: { Icono: CircleHelp, clase: "text-muted-foreground", label: "Sin dato" },
};

const OPERACION_TXT: Record<string, string> = {
  compra: "comprar",
  alquiler: "alquilar",
  venta: "vender",
  consulta_general: "consulta general",
};

/** "No hay departamentos para alquilar en Maipú que cumplan todo lo que pidió". */
function avisoSinCoincidencias(p: PedidoCliente): string {
  const que = p.tipo ? `${p.tipo === "local" ? "locales" : `${p.tipo}s`}` : "propiedades";
  const op = OPERACION_TXT[p.operacion] && p.operacion !== "consulta_general" ? ` para ${OPERACION_TXT[p.operacion]}` : "";
  const donde = p.zona ? ` en ${p.zona}` : "";
  return `No hay ${que}${op}${donde} que cumplan todo lo que pidió.`;
}

export function PropiedadesSugeridas({ lead, agente, resultado, error, onEnviado }: Props) {
  const [elegidas, setElegidas] = useState<number[]>([]);
  const [abierto, setAbierto] = useState(false);

  if (error)
    return <p className="text-sm text-muted-foreground">No se pudieron cargar las sugerencias.</p>;
  if (resultado == null)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Buscando propiedades…
      </p>
    );
  if (resultado.tipo_operacion === "venta")
    return (
      <p className="text-sm text-muted-foreground">
        El cliente quiere <b>vender</b>: no hay propiedades para ofrecerle. Conviene coordinar una
        tasación.
      </p>
    );

  const grupos = resultado.grupos.filter((g) => g.items.length > 0);
  const todas = grupos.flatMap((g) => g.items);
  const seleccion = todas.filter((p) => elegidas.includes(p.id));
  const alternar = (id: number) =>
    setElegidas((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));
  const hayCumplen = resultado.grupos.some((g) => g.clave === "cumplen" && g.items.length > 0);

  return (
    <div className="space-y-4">
      <QueBusca pedido={resultado.pedido} />

      {!hayCumplen && (
        <div className="flex gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">{avisoSinCoincidencias(resultado.pedido)}</p>
            <p className="text-xs opacity-90">
              {todas.length
                ? "Abajo están las opciones más cercanas, con lo que cumplen y lo que no. Conviene contárselo al cliente antes de mandarlas."
                : "No hay nada parecido en el catálogo. Avisale al cliente y, si aparece algo, volvé a mirar acá."}{" "}
              <Link to="/propiedades" className="underline underline-offset-2">
                Ver catálogo
              </Link>
            </p>
          </div>
        </div>
      )}

      <div className="max-h-[min(65vh,42rem)] space-y-5 overflow-y-auto overscroll-contain p-1">
        {grupos.map((g) => (
          <section key={g.clave} className="space-y-2">
            <div className={`rounded-md border px-3 py-1.5 ${GRUPOS[g.clave].clase}`}>
              <p className="text-sm font-semibold">
                {GRUPOS[g.clave].titulo}{" "}
                <span className="font-normal opacity-80">
                  ({g.total > g.items.length ? `${g.items.length} de ${g.total}` : g.total})
                </span>
              </p>
              <p className="text-xs opacity-80">{GRUPOS[g.clave].ayuda}</p>
            </div>
            <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
              {g.items.map((p) => (
                <TarjetaSugerida
                  key={p.id}
                  p={p}
                  elegida={elegidas.includes(p.id)}
                  onAlternar={() => alternar(p.id)}
                />
              ))}
            </div>
          </section>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
        <p className="text-xs text-muted-foreground" role="status">
          {seleccion.length} seleccionadas
          {resultado.descartadas > 0 &&
            ` · ${resultado.descartadas} ${resultado.descartadas === 1 ? "descartada" : "descartadas"} por no parecerse a lo que pidió`}
        </p>
        <Button
          className="h-auto min-h-9 w-full whitespace-normal sm:w-auto"
          variant={seleccion.length ? "default" : "outline"}
          disabled={!seleccion.length}
          onClick={() => setAbierto(true)}
        >
          <Send className="mr-1.5 h-4 w-4" />
          {seleccion.length
            ? `Armar mensaje con ${seleccion.length}`
            : "Marcá propiedades para armar el mensaje"}
        </Button>
      </div>

      <MensajeDialog
        open={abierto}
        onOpenChange={setAbierto}
        lead={lead}
        agente={agente}
        propiedades={seleccion}
        onEnviado={async (canal) => {
          const guardado = await onEnviado(
            canal,
            seleccion.map((p) => p.titulo),
          );
          if (guardado) setElegidas([]);
          return guardado;
        }}
      />
    </div>
  );
}

/** Lo que el sistema entendió del pedido: el agente puede ver si interpretó bien antes de ofrecer. */
function QueBusca({ pedido }: { pedido: PedidoCliente }) {
  const dorm =
    pedido.dormitorios == null
      ? null
      : pedido.dormitorios === 0
        ? "Monoambiente"
        : `${pedido.dormitorios} ${pedido.dormitorios === 1 ? "dormitorio" : "dormitorios"} o más`;
  const datos = [
    OPERACION_TXT[pedido.operacion] && pedido.operacion !== "consulta_general"
      ? `Para ${OPERACION_TXT[pedido.operacion]}`
      : null,
    pedido.tipo ? pedido.tipo.replace(/^./, (c) => c.toUpperCase()) : null,
    pedido.zona ? `En ${pedido.zona}` : null,
    dorm,
    pedido.presupuesto
      ? `Hasta ${pedido.presupuesto.moneda} ${pedido.presupuesto.monto.toLocaleString("es-AR")}`
      : null,
    ...pedido.extras,
  ].filter(Boolean) as string[];
  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">Lo que busca, según su consulta</p>
      <div className="flex flex-wrap gap-1.5">
        {datos.length ? (
          datos.map((d) => (
            <Badge key={d} variant="secondary" className="font-normal">
              {d}
            </Badge>
          ))
        ) : (
          <span className="text-sm text-muted-foreground">No dio detalles de lo que busca.</span>
        )}
      </div>
      {pedido.zona && !pedido.zona_reconocida && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          No reconozco la zona «{pedido.zona}»: las propiedades no se pueden ordenar por cercanía.
        </p>
      )}
    </div>
  );
}

function TarjetaSugerida({
  p,
  elegida,
  onAlternar,
}: {
  p: PropiedadSugerida;
  elegida: boolean;
  onAlternar: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50 ${
        elegida ? "border-primary bg-primary/5" : ""
      }`}
    >
      <input type="checkbox" checked={elegida} onChange={onAlternar} className={`${CASILLA} mt-0.5`} />
      <div className="h-16 w-20 shrink-0 overflow-hidden rounded-md bg-muted">
        {p.fotos[0] ? (
          <img src={fotoUrl(p.fotos[0])} alt="" loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <ImageOff className="m-auto mt-5 h-5 w-5 text-muted-foreground" />
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex flex-col items-start gap-1">
          <span className="text-sm font-medium leading-tight">
            {p.destacada && <Star className="mr-1 inline h-3 w-3 fill-amber-400 text-amber-400" />}
            {p.titulo}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-base font-semibold tabular-nums">{precioTexto(p)}</span>
            {p.ya_enviada && (
              <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                Ya se la enviaste
              </Badge>
            )}
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          {ZONA(p.zona)} · {p.tipo_propiedad}
          {caracteristicas(p) && ` · ${caracteristicas(p)}`}
        </p>
        <ul className="space-y-0.5">
          {p.criterios.map((c) => {
            const { Icono, clase, label } = ICONO_CRITERIO[c.estado];
            return (
              <li key={c.clave} className="flex items-start gap-1.5 text-xs">
                <Icono className={`mt-px h-3.5 w-3.5 shrink-0 ${clase}`} aria-label={label} />
                <span>{c.texto}</span>
              </li>
            );
          })}
          {p.extras.map((e) => (
            <li key={e.etiqueta} className="flex items-start gap-1.5 text-xs">
              {e.tiene ? (
                <Check className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Tiene" />
              ) : (
                <X className="mt-px h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-label="No tiene" />
              )}
              <span className={e.tiene ? "" : "text-muted-foreground"}>{e.etiqueta}</span>
            </li>
          ))}
        </ul>
        <Link
          to="/propiedades/$id"
          params={{ id: String(p.id) }}
          className="inline-block text-xs text-primary underline-offset-2 hover:underline"
        >
          Ver detalle
        </Link>
      </div>
    </label>
  );
}

function armarMensaje(lead: Lead, agente: string | null, props: PropiedadSugerida[]): string {
  const nombre = lead.name && lead.name !== "Sin nombre" ? ` ${lead.name.split(" ")[0]}` : "";
  const busca = [
    lead.operationType !== "Consulta" ? lead.operationType.toLowerCase() : null,
    lead.location !== "Sin especificar" ? `en ${lead.location}` : null,
  ]
    .filter(Boolean)
    .join(" ");
  const lineas = props.map((p, i) => {
    const datos = [ZONA(p.zona), caracteristicas(p)].filter(Boolean).join(" · ");
    const expensas = p.expensas
      ? ` + expensas ${p.moneda} ${p.expensas.toLocaleString("es-AR")}`
      : "";
    const mapa = linkMapa(p);
    return [
      `${i + 1}. ${p.titulo}`,
      `   ${datos}`,
      `   ${precioTexto(p)}${expensas}`,
      mapa ? `   Ubicación: ${mapa}` : null,
    ]
      .filter(Boolean)
      .join("\n");
  });
  return [
    `¡Hola${nombre}! ${agente ? `Soy ${agente}, de` : "Te escribimos de"} MarketFlow.`,
    `Según lo que nos contaste${busca ? ` (${busca})` : ""}, te comparto ${props.length === 1 ? "esta opción disponible" : "estas opciones disponibles"}:`,
    "",
    lineas.join("\n\n"),
    "",
    "¿Te gustaría coordinar una visita o que te cuente más de alguna?",
  ].join("\n");
}

function MensajeDialog({
  open,
  onOpenChange,
  lead,
  agente,
  propiedades,
  onEnviado,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lead: Lead;
  agente: string | null;
  propiedades: PropiedadSugerida[];
  onEnviado: (canal: "whatsapp" | "email") => Promise<boolean>;
}) {
  const [texto, setTexto] = useState("");
  const [canalPendiente, setCanalPendiente] = useState<"whatsapp" | "email" | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorRegistro, setErrorRegistro] = useState(false);
  const registroEnCurso = useRef(false);

  // Cada vez que se abre, el texto se arma de nuevo con la selección actual.
  useEffect(() => {
    if (open) {
      setTexto(armarMensaje(lead, agente, propiedades));
      setCanalPendiente(null);
      setErrorRegistro(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const telefono = linkWhatsApp(lead.phone);
  // Hasta 3 fotos por propiedad (la portada primero) y 10 en total: más satura el chat del cliente.
  const fotos = propiedades.flatMap((p) => p.fotos.slice(0, 3)).slice(0, 10);

  async function confirmarEnvio() {
    if (!canalPendiente || registroEnCurso.current) return;
    registroEnCurso.current = true;
    setGuardando(true);
    setErrorRegistro(false);
    try {
      if (await onEnviado(canalPendiente)) {
        onOpenChange(false);
      } else {
        setErrorRegistro(true);
      }
    } catch {
      setErrorRegistro(true);
    } finally {
      registroEnCurso.current = false;
      setGuardando(false);
    }
  }

  if (canalPendiente) {
    const medio = canalPendiente === "whatsapp" ? "WhatsApp" : "email";
    return (
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!registroEnCurso.current) onOpenChange(next);
        }}
      >
        <DialogContent className="max-w-lg" onInteractOutside={(event) => event.preventDefault()}>
          <DialogHeader>
            <DialogTitle>¿Enviaste el mensaje por {medio}?</DialogTitle>
            <DialogDescription>
              Confirmá si realmente le enviaste a {lead.name} la información de las propiedades.
              Abrir {medio} no confirma el envío.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Solo al confirmar se guardará el contacto en el historial del lead.
          </p>
          {errorRegistro && (
            <p role="alert" className="text-sm text-destructive">
              No se pudo registrar el contacto. Podés volver a intentar sin reenviar el mensaje.
            </p>
          )}
          <DialogFooter className="flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={guardando}
              onClick={() => {
                setCanalPendiente(null);
                setErrorRegistro(false);
              }}
            >
              No, volver al mensaje
            </Button>
            <Button disabled={guardando} onClick={confirmarEnvio}>
              {guardando ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Registrando...
                </>
              ) : (
                "Sí, lo envié"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Mensaje para {lead.name}</DialogTitle>
          <DialogDescription>Revisalo y cambiá lo que quieras antes de enviarlo.</DialogDescription>
        </DialogHeader>
        <Textarea
          rows={14}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="font-mono text-xs"
        />
        <div className="space-y-2 rounded-lg border p-3">
          <p className="text-sm font-medium">Fotos</p>
          <EnviarFotos
            fotos={fotos}
            nombre={propiedades.length === 1 ? propiedades[0].titulo : "propiedades"}
            texto={texto}
          />
        </div>
        <p className="text-xs text-muted-foreground">
          Después de abrir WhatsApp o email te preguntaremos si enviaste el mensaje antes de
          registrarlo.
        </p>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(texto);
                toast.success("Mensaje copiado.");
              } catch {
                toast.error("No se pudo copiar: seleccioná el texto y copialo a mano.");
              }
            }}
          >
            <Copy className="mr-1.5 h-4 w-4" /> Copiar
          </Button>
          <div className="flex gap-2">
            {lead.email && (
              <Button variant="outline" asChild>
                <a
                  href={`mailto:${lead.email}?subject=${encodeURIComponent("Propiedades que te pueden interesar")}&body=${encodeURIComponent(texto)}`}
                  onClick={() => setCanalPendiente("email")}
                >
                  <Mail className="mr-1.5 h-4 w-4" /> Email
                </a>
              </Button>
            )}
            {telefono && (
              <Button asChild>
                <a
                  href={`https://wa.me/${telefono}?text=${encodeURIComponent(texto)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setCanalPendiente("whatsapp")}
                >
                  <MessageCircle className="mr-1.5 h-4 w-4" /> WhatsApp{" "}
                  <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
