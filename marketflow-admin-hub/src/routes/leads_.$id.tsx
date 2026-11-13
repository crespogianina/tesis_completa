import { useLeadSync, usePanelSync } from "@/hooks/useLeadSync";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Briefcase,
  DollarSign,
  Home,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  RefreshCw,
  Sparkles,
  UserCheck,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import type { Lead } from "@/lib/leads-data";
import {
  atrasado,
  estadoBadgeClass,
  formatearActividad,
  formatPresupuesto,
  formatTelefono,
  intentBadgeClass,
  linkWhatsApp,
  PRIORIDAD_LABEL,
  type EtapaInfo,
  type RespuestaCliente,
  type TipoActividad,
} from "@/lib/lead-ui";
import {
  assignLead,
  fetchLeadDetail,
  mapApiLeadToLead,
  updateLead,
  type LeadDetalle,
} from "@/lib/api-leads";
import {
  fetchConversacion,
  fetchSugeridas,
  type EmailSeguimiento,
  type MensajeCliente,
  type OtraConsulta,
  type ResultadoSugeridas,
} from "@/lib/api-propiedades";
import type { Agent } from "@/lib/api-agents";
import { SesionVencidaError, useSesion } from "@/lib/auth";
import { AgentPickerDialog } from "@/components/AgentPickerDialog";
import { EtapasBar } from "@/components/ficha/EtapasBar";
import { OtrasConsultas } from "@/components/ficha/OtrasConsultas";
import { armarHistorial, EnQueQuedo, LineaDeTiempo } from "@/components/ficha/Historial";
import { RegistrarActividad } from "@/components/ficha/RegistrarActividad";
import { PropiedadesSugeridas } from "@/components/ficha/PropiedadesSugeridas";
import { DesgloseScore } from "@/components/ficha/DesgloseScore";

export const Route = createFileRoute("/leads_/$id")({
  head: () => ({
    meta: [{ title: "Ficha del lead · MarketFlow" }],
  }),
  component: FichaLead,
});

const CANAL: Record<string, string> = { whatsapp: "WhatsApp", web: "formulario web" };

const fecha = (s: string) =>
  new Date(s).toLocaleString("es-AR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const avisarError = (err: unknown, porDefecto: string) => {
  if (!(err instanceof SesionVencidaError))
    toast.error(err instanceof Error ? err.message : porDefecto);
};

function FichaLead() {
  const { id } = Route.useParams();
  const { markSeen, newLeadIds, invalidateLeads } = useLeadSync();
  useEffect(() => {
    if (newLeadIds.has(id)) markSeen(id);
  }, [id, newLeadIds, markSeen]);
  const router = useRouter();
  const { sesion } = useSesion();
  const usuario = sesion?.usuario;
  const esAdmin = usuario?.rol === "admin";

  const [detalle, setDetalle] = useState<LeadDetalle | null>(null);
  const [noExiste, setNoExiste] = useState(false);
  const [conversacion, setConversacion] = useState<{
    mensajes: MensajeCliente[];
    emails: EmailSeguimiento[];
    otros_leads: OtraConsulta[];
  } | null>(null);
  const [sugeridas, setSugeridas] = useState<ResultadoSugeridas | null>(null);
  const [errorSugeridas, setErrorSugeridas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pestana, setPestana] = useState("consulta");
  const [tomando, setTomando] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    // Las tres consultas van en paralelo; si falla una, el resto de la ficha se muestra igual.
    const [d, c, s] = await Promise.allSettled([
      fetchLeadDetail(id),
      fetchConversacion(id),
      fetchSugeridas(id),
    ]);
    if (d.status === "fulfilled") setDetalle(d.value);
    else if (d.reason instanceof Error && /no encontrado|404/i.test(d.reason.message))
      setNoExiste(true);
    else avisarError(d.reason, "No se pudo cargar el lead.");
    if (c.status === "fulfilled") setConversacion(c.value);
    if (s.status === "fulfilled") {
      setSugeridas(s.value);
      setErrorSugeridas(false);
    } else setErrorSugeridas(true);
    setCargando(false);
    return d.status === "fulfilled" && c.status === "fulfilled" && s.status === "fulfilled";
  }, [id]);

  usePanelSync(cargar, { resources: ["leads", "lead-detail", "propiedades"], leadId: id });

  useEffect(() => {
    setDetalle(null);
    setConversacion(null);
    setSugeridas(null);
    setErrorSugeridas(false);
    setNoExiste(false);
    cargar();
  }, [cargar]);

  const lead: Lead | null = useMemo(
    () => (detalle ? mapApiLeadToLead(detalle.lead) : null),
    [detalle],
  );
  const items = useMemo(
    () =>
      detalle
        ? armarHistorial(
            detalle.eventos,
            conversacion?.mensajes ?? [],
            conversacion?.emails ?? [],
            detalle.lead.canal,
          )
        : [],
    [detalle, conversacion],
  );

  if (noExiste) {
    return (
      <div className="p-6 space-y-4">
        <p className="text-muted-foreground">No existe el lead #{id}.</p>
        <Button variant="outline" asChild>
          <Link to="/leads">Volver a Leads</Link>
        </Button>
      </div>
    );
  }

  if (!lead || !detalle) {
    return (
      <div className="flex items-center justify-center gap-2 p-16 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Cargando ficha…
      </div>
    );
  }

  const agenteId = lead.agentId;
  // Mismo criterio que el back (WF-7): un agente solo modifica los leads asignados a él; el admin, cualquiera.
  const puedeModificar = esAdmin || (agenteId != null && agenteId === usuario?.id);
  const motivoBloqueo =
    agenteId == null
      ? "Tomá este lead para moverlo de etapa o registrar actividades."
      : `Lo atiende ${lead.agent ?? "otro agente"}: solo esa persona o un administrador pueden modificarlo.`;
  const pendientes = (conversacion?.emails ?? detalle.seguimientos).filter(
    (s) => s.estado === "pendiente",
  ).length;
  const telefonoWa = linkWhatsApp(lead.phone);
  const resumenIa = detalle.lead.resumen_ia;
  const presupuesto =
    formatPresupuesto(lead.budgetText) ||
    (lead.budget != null ? `$${lead.budget.toLocaleString("es-AR")}` : "Sin especificar");

  async function cambiarEtapa(destino: string, etapa: EtapaInfo) {
    try {
      const r = await updateLead(id, { estado: destino });
      void invalidateLeads();
      toast.success(
        r.seguimientos_cancelados > 0
          ? `Pasó a ${etapa.label}. Se frenaron ${r.seguimientos_cancelados} seguimiento(s) automático(s).`
          : `Pasó a ${etapa.label}.`,
      );
      await cargar();
    } catch (err) {
      avisarError(err, "No se pudo cambiar la etapa.");
    }
  }

  async function registrar(tipo: TipoActividad, respuesta: RespuestaCliente | null, texto: string) {
    try {
      await updateLead(id, { nota: formatearActividad(tipo, respuesta, texto) });
      void invalidateLeads();
      toast.success("Actividad registrada.");
      await cargar();
      return true;
    } catch (err) {
      avisarError(err, "No se pudo registrar la actividad.");
      return false;
    }
  }

  async function asignar(agente: { id: number; nombre: string }) {
    await assignLead(id, agente.id);
    void invalidateLeads();
    toast.success(
      agente.id === usuario?.id ? "Tomaste el lead." : `Lead asignado a ${agente.nombre}.`,
    );
    await cargar();
  }

  async function tomar() {
    if (!usuario) return;
    setTomando(true);
    try {
      await asignar(usuario);
    } catch (err) {
      avisarError(err, "No se pudo tomar el lead.");
    } finally {
      setTomando(false);
    }
  }

  return (
    <div className="admin-page space-y-5">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="mt-1 shrink-0"
            aria-label="Volver"
            onClick={() =>
              window.history.length > 1 ? router.history.back() : router.navigate({ to: "/leads" })
            }
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0 space-y-1.5">
            <h2 className="truncate text-2xl font-bold tracking-tight">{lead.name}</h2>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge className={intentBadgeClass(lead.intent)}>
                {PRIORIDAD_LABEL[lead.intent]}
              </Badge>
              <Badge className={estadoBadgeClass(lead.status)}>{lead.status}</Badge>
              {atrasado(lead) && (
                <Badge variant="outline" className="border-red-300 text-red-600">
                  Atrasado
                </Badge>
              )}
              {lead.score != null && (
                <span className="text-xs text-muted-foreground tabular-nums">
                  score {lead.score.toFixed(2)}
                </span>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Lead #{lead.id} · entró por {CANAL[lead.channel] ?? lead.channel} el{" "}
              {fecha(lead.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => setPestana("actividad")}>
            Registrar actividad
          </Button>
          {lead.phone && (
            <Button size="sm" variant="outline" asChild>
              <a href={`tel:${lead.phone}`}>
                <Phone className="mr-1.5 h-3.5 w-3.5" /> Llamar
              </a>
            </Button>
          )}
          {telefonoWa && (
            <Button size="sm" variant="outline" asChild>
              <a href={`https://wa.me/${telefonoWa}`} target="_blank" rel="noreferrer">
                <MessageCircle className="mr-1.5 h-3.5 w-3.5" /> WhatsApp
              </a>
            </Button>
          )}
          {lead.email && (
            <Button size="sm" variant="outline" asChild>
              <a href={`mailto:${lead.email}`}>
                <Mail className="mr-1.5 h-3.5 w-3.5" /> Email
              </a>
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => cargar()}
            disabled={cargando}
            aria-label="Actualizar"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${cargando ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Etapa */}
      <EtapasBar
        status={lead.status}
        puedeModificar={puedeModificar}
        motivoBloqueo={motivoBloqueo}
        seguimientosPendientes={pendientes}
        onCambiar={cambiarEtapa}
      />

      <OtrasConsultas consultas={conversacion?.otros_leads ?? []} />

      <div className="grid items-stretch gap-5 xl:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card className="h-full">
          <CardHeader className="border-b pb-4">
            <CardTitle className="text-base">Ficha del cliente</CardTitle>
            <CardDescription>Datos de contacto y preferencias</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 pt-5 sm:pt-5 md:grid-cols-3 xl:block xl:space-y-5">
            <section className="space-y-3" aria-label="Responsable">
              <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                <UserCheck className="h-4 w-4" /> Responsable
              </h3>
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span>
                  {lead.agent ? (
                    <b>{lead.agent}</b>
                  ) : (
                    <span className="text-muted-foreground">Nadie lo tomó todavía</span>
                  )}
                </span>
                {!esAdmin && agenteId == null && (
                  <Button size="sm" onClick={tomar} disabled={tomando}>
                    {tomando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tomar este lead"}
                  </Button>
                )}
                {esAdmin && (
                  <Button
                    size="sm"
                    variant={agenteId == null ? "default" : "outline"}
                    onClick={() => setPickerOpen(true)}
                  >
                    {agenteId == null ? "Asignar agente" : "Reasignar"}
                  </Button>
                )}
              </div>
            </section>
            <section
              className="space-y-3 border-t pt-5 md:border-t-0 md:pt-0 xl:border-t xl:pt-5"
              aria-label="Contacto"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Contacto
              </h3>

              <Dato
                icon={<Phone className="h-4 w-4" />}
                label="Teléfono"
                value={formatTelefono(lead.phone) || "—"}
              />
              <Dato icon={<Mail className="h-4 w-4" />} label="Email" value={lead.email || "—"} />
            </section>
            <section
              className="space-y-3 border-t pt-5 md:border-t-0 md:pt-0 xl:border-t xl:pt-5"
              aria-label="Preferencias de búsqueda"
            >
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Qué busca
              </h3>

              <Dato
                icon={<Briefcase className="h-4 w-4" />}
                label="Operación"
                value={lead.operationType}
              />
              <Dato
                icon={<Home className="h-4 w-4" />}
                label="Propiedad"
                value={detalle.lead.tipo_propiedad || "Sin especificar"}
              />
              <Dato icon={<MapPin className="h-4 w-4" />} label="Zona" value={lead.location} />
              <Dato
                icon={<DollarSign className="h-4 w-4" />}
                label="Presupuesto"
                value={presupuesto}
              />
            </section>
          </CardContent>
        </Card>

        <Card className="flex min-w-0 flex-col">
          <Tabs value={pestana} onValueChange={setPestana} className="flex min-w-0 flex-1 flex-col">
            <div className="border-b px-4 pt-4 sm:px-6">
              <TabsList
                aria-label="Secciones del lead"
                className="grid h-auto w-full grid-cols-2 gap-1 bg-muted/60 sm:grid-cols-4 p-1"
              >
                <TabsTrigger value="consulta" className="min-h-10 min-w-0 whitespace-normal px-2">
                  Consulta original
                </TabsTrigger>
                <TabsTrigger
                  value="propiedades"
                  className="min-h-10 min-w-0 whitespace-normal px-2"
                >
                  Propiedades
                </TabsTrigger>
                <TabsTrigger value="historial" className="min-h-10 min-w-0 whitespace-normal px-2">
                  Historial
                </TabsTrigger>
                <TabsTrigger value="actividad" className="min-h-10 min-w-0 whitespace-normal px-2">
                  Registrar actividad
                </TabsTrigger>
              </TabsList>
              <div className="py-4">
                <EnQueQuedo
                  items={items}
                  emails={conversacion?.emails ?? []}
                  creado={lead.createdAt}
                />
              </div>
            </div>
            <TabsContent
              value="consulta"
              forceMount
              hidden={pestana !== "consulta"}
              className="m-0 flex-1 p-4 data-[state=inactive]:hidden sm:p-6"
            >
              <div className="mb-5 space-y-1">
                <h3 className="text-lg font-bold">La consulta del cliente</h3>
                <p className="text-sm text-muted-foreground">
                  El mensaje que recibimos y su análisis, en un mismo lugar.
                </p>
              </div>
              <div className="grid items-stretch gap-4 2xl:grid-cols-2">
                <section
                  className="min-w-0 rounded-xl border border-sky-200 bg-sky-50/60 p-4 dark:border-sky-900 dark:bg-sky-950/20 sm:p-5"
                  aria-labelledby="mensaje-original-titulo"
                >
                  <h4
                    id="mensaje-original-titulo"
                    className="mb-1 flex items-center gap-2 text-base font-bold text-sky-800 dark:text-sky-300"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0" /> Mensaje original
                  </h4>
                  <p className="mb-4 text-xs font-medium text-muted-foreground">
                    Recibido por {CANAL[lead.channel] ?? lead.channel}
                  </p>
                  {detalle.lead.mensaje?.trim() ? (
                    <blockquote className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-sky-300 pl-4 text-sm leading-7">
                      {detalle.lead.mensaje}
                    </blockquote>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      No hay un mensaje original guardado para este lead.
                    </p>
                  )}
                </section>
                <section
                  className="min-w-0 rounded-xl border border-violet-200 bg-violet-50/60 p-4 dark:border-violet-900 dark:bg-violet-950/20 sm:p-5"
                  aria-labelledby="resumen-ia-titulo"
                >
                  <h4
                    id="resumen-ia-titulo"
                    className="mb-1 flex items-center gap-2 text-base font-bold text-violet-800 dark:text-violet-300"
                  >
                    <Sparkles className="h-4 w-4 shrink-0" /> Resumen con IA
                  </h4>
                  <p className="mb-4 text-xs font-medium text-muted-foreground">
                    Interpretación de la consulta
                  </p>
                  <p className="max-h-[50vh] overflow-y-auto whitespace-pre-wrap break-words text-sm leading-7">
                    {resumenIa?.trim() || "El resumen de IA todavía no está disponible."}
                  </p>
                </section>
              </div>
              <DesgloseScore lead={detalle.lead} />
            </TabsContent>
            <TabsContent
              value="propiedades"
              forceMount
              hidden={pestana !== "propiedades"}
              className="m-0 flex-1 p-4 data-[state=inactive]:hidden sm:p-6"
            >
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <h3 className="text-base font-semibold">Propiedades sugeridas</h3>
                  <p className="text-sm text-muted-foreground">
                    Compará las opciones y seleccioná las que quieras compartir.
                  </p>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link to="/propiedades">Ver catálogo</Link>
                </Button>
              </div>
              <PropiedadesSugeridas
                lead={lead}
                agente={usuario?.nombre ?? null}
                resultado={sugeridas}
                error={errorSugeridas}
                onEnviado={async (canal, titulos) => {
                  if (!puedeModificar) return false;
                  return registrar(
                    canal,
                    null,
                    `Le envié ${titulos.length === 1 ? "una propiedad" : `${titulos.length} propiedades`}: ${titulos.join("; ")}.`,
                  );
                }}
              />
            </TabsContent>
            <TabsContent
              value="historial"
              forceMount
              hidden={pestana !== "historial"}
              className="m-0 flex-1 p-4 data-[state=inactive]:hidden sm:p-6"
            >
              <div className="mb-4 space-y-1">
                <h3 className="text-base font-semibold">Historial y conversación</h3>
                <p className="text-sm text-muted-foreground">
                  Los movimientos más recientes aparecen primero.
                </p>
              </div>
              <div className="max-h-[65vh] overflow-y-auto overscroll-contain pr-2">
                <LineaDeTiempo items={items} cargando={cargando} />
              </div>
            </TabsContent>
            <TabsContent
              value="actividad"
              forceMount
              hidden={pestana !== "actividad"}
              className="m-0 flex-1 p-4 data-[state=inactive]:hidden sm:p-6"
            >
              <div className="mb-5 space-y-1">
                <h3 className="text-base font-semibold">Registrar actividad</h3>
                <p className="text-sm text-muted-foreground">
                  Dejá el resultado del contacto para que el equipo pueda continuar.
                </p>
              </div>
              {puedeModificar ? (
                <RegistrarActividad onGuardar={registrar} />
              ) : (
                <p className="text-sm text-muted-foreground">{motivoBloqueo}</p>
              )}
            </TabsContent>
          </Tabs>
        </Card>
      </div>

      {esAdmin && (
        <AgentPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          leadName={lead.name}
          agenteActualId={agenteId}
          onSelect={async (a: Agent) => {
            try {
              await asignar(a);
            } catch (err) {
              avisarError(err, "No se pudo asignar el lead.");
              throw err;
            }
          }}
        />
      )}
    </div>
  );
}

function Dato({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <span className="mt-0.5 text-muted-foreground">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="break-words font-medium">{value}</p>
      </div>
    </div>
  );
}
