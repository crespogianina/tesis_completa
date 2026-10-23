import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Mail,
  Phone,
  MapPin,
  Briefcase,
  DollarSign,
  Home,
  UserCheck,
  MessageSquare,
  MessageCircle,
  Loader2,
  CalendarClock,
  Sparkles,
  Quote,
  Flag,
  StickyNote,
} from "lucide-react";
import { ESTADOS_EDITABLES, type Lead } from "@/lib/leads-data";
import type { Agent } from "@/lib/api-agents";
import { intentBadgeClass, PRIORIDAD_LABEL } from "@/lib/lead-ui";
import { AgentPickerDialog } from "@/components/AgentPickerDialog";
import { assignLead, fetchLeadDetail, updateLead, ESTADO_TO_STATUS, type LeadDetalle } from "@/lib/api-leads";
import { SesionVencidaError, useSesion } from "@/lib/auth";

interface Props {
  lead: Lead | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Se llama después de cada cambio guardado, con los campos que cambiaron. */
  onChanged: (leadId: string, cambios: Partial<Lead>) => void;
}

const EVENTOS: Record<string, string> = {
  lead_recibido: "Lead recibido",
  duplicado_detectado: "El cliente volvió a escribir (duplicado)",
  ia_procesado: "Clasificado por la IA",
  revision_manual_requerida: "Enviado a revisión manual (la IA no pudo clasificarlo)",
  score_discrepancia: "Score recalculado en la auditoría",
  seguimiento_programado: "Seguimiento programado",
  seguimiento_enviado: "Seguimiento enviado al cliente",
  seguimiento_cancelado: "Seguimiento cancelado",
  seguimiento_omitido: "Seguimiento omitido",
  reintento_programado: "Reintento programado",
  ciclo_seguimiento_cerrado: "Ciclo de seguimiento cerrado",
  notificacion_agente_enviada: "Aviso enviado al equipo",
  agente_asignado: "Agente asignado",
  estado_cambiado: "Cambio de estado",
  nota_agente: "Nota",
};

const CANAL: Record<string, string> = { whatsapp: "WhatsApp", web: "el formulario web" };

const fecha = (s: string) =>
  new Date(s).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/**
 * Número para wa.me (formato internacional, sin "+"). Los teléfonos locales argentinos
 * ("2615548135", "0261 15 554-8135") se llevan a 549 + área + número, como pide WhatsApp para celulares.
 */
function linkWhatsApp(telefono: string): string {
  let d = telefono.replace(/\D/g, "");
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("54")) return d;
  d = d.replace(/^0/, "");
  // El "15" de celular va después del código de área (2 a 4 dígitos): se quita si sobra.
  if (d.length === 12) d = d.replace(/^(\d{2,4}?)15(\d{6,8})$/, "$1$2");
  return d.length === 10 ? `549${d}` : d;
}

const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "?";

export function LeadDetailDialog({ lead, open, onOpenChange, onChanged }: Props) {
  const { sesion } = useSesion();
  const usuario = sesion?.usuario;
  const esAdmin = usuario?.rol === "admin";
  const [pickerOpen, setPickerOpen] = useState(false);
  const [detalle, setDetalle] = useState<LeadDetalle | null>(null);
  const [cargando, setCargando] = useState(false);
  const [estado, setEstado] = useState("");
  const [nota, setNota] = useState("");
  const [guardando, setGuardando] = useState<"estado" | "nota" | "tomar" | null>(null);
  const [pestana, setPestana] = useState("resumen");

  const leadId = lead?.id;
  useEffect(() => {
    if (!open || !leadId) return;
    setNota("");
    setPestana("resumen");
    setDetalle(null);
    setCargando(true);
    fetchLeadDetail(leadId)
      .then((d) => {
        setDetalle(d);
        setEstado(d.lead.estado);
      })
      .catch((err) => {
        if (!(err instanceof SesionVencidaError)) toast.error(err instanceof Error ? err.message : "No se pudo cargar el detalle.");
      })
      .finally(() => setCargando(false));
  }, [open, leadId]);

  if (!lead) return null;

  async function recargar() {
    try {
      const d = await fetchLeadDetail(lead!.id);
      setDetalle(d);
      setEstado(d.lead.estado);
    } catch {
      // El cambio ya se guardó; si falla la recarga del historial no hace falta avisar.
    }
  }

  async function guardarEstado() {
    setGuardando("estado");
    try {
      const r = await updateLead(lead!.id, { estado });
      onChanged(lead!.id, { estado: r.estado, status: ESTADO_TO_STATUS[r.estado] ?? lead!.status });
      toast.success(
        r.seguimientos_cancelados > 0
          ? `Estado actualizado. Se frenaron ${r.seguimientos_cancelados} seguimiento(s) automático(s).`
          : "Estado actualizado.",
      );
      await recargar();
    } catch (err) {
      if (!(err instanceof SesionVencidaError)) toast.error(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setGuardando(null);
    }
  }

  async function agregarNota() {
    if (!nota.trim()) return;
    setGuardando("nota");
    try {
      await updateLead(lead!.id, { nota: nota.trim() });
      setNota("");
      toast.success("Nota guardada.");
      await recargar();
    } catch (err) {
      if (!(err instanceof SesionVencidaError)) toast.error(err instanceof Error ? err.message : "No se pudo guardar la nota.");
    } finally {
      setGuardando(null);
    }
  }

  async function asignar(agenteId: number, agenteNombre: string) {
    await assignLead(lead!.id, agenteId);
    onChanged(lead!.id, { agent: agenteNombre, agentId: agenteId });
    toast.success(agenteId === usuario?.id ? "Tomaste el lead." : `Lead asignado a ${agenteNombre}.`);
    await recargar();
  }

  async function tomar() {
    if (!usuario) return;
    setGuardando("tomar");
    try {
      await asignar(usuario.id, usuario.nombre);
    } catch (err) {
      if (!(err instanceof SesionVencidaError)) toast.error(err instanceof Error ? err.message : "No se pudo tomar el lead.");
    } finally {
      setGuardando(null);
    }
  }

  async function handleAgentSelected(agent: Agent) {
    try {
      await asignar(agent.id, agent.nombre);
    } catch (err) {
      if (!(err instanceof SesionVencidaError)) toast.error(err instanceof Error ? err.message : "No se pudo asignar el lead.");
      throw err;
    }
  }

  const agente = detalle?.lead.agente_nombre ?? lead.agent;
  const agenteId = detalle?.lead.agente_id != null ? Number(detalle.lead.agente_id) : lead.agentId;
  const estadoActual = detalle?.lead.estado ?? lead.estado;
  const esEditable = ESTADOS_EDITABLES.some((e) => e.value === estado);
  // Mismo criterio que el back (WF-7): un agente solo modifica los leads asignados a él; el admin, cualquiera.
  const puedeModificar = esAdmin || (agenteId != null && agenteId === usuario?.id);
  const seguimientos = detalle?.seguimientos ?? [];
  const seguimientosPendientes = seguimientos.filter((s) => s.estado === "pendiente");
  const proximoSeguimiento = seguimientosPendientes[0];
  const eventos = detalle?.eventos ?? [];

  const resumenIa = detalle?.lead.resumen_ia ?? lead.notes;
  const mensaje = detalle?.lead.mensaje;
  const tipoPropiedad = detalle?.lead.tipo_propiedad;
  const presupuesto =
    lead.budgetText || (lead.budget != null ? `$${lead.budget.toLocaleString("es-AR")}` : "Sin especificar");
  const telefonoWa = linkWhatsApp(lead.phone);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {/* Encabezado: quién es, qué tan prioritario y en qué estado está */}
          <DialogHeader className="space-y-3">
            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-base font-semibold text-primary">
                {iniciales(lead.name)}
              </div>
              <div className="min-w-0 space-y-1.5">
                <DialogTitle className="text-xl leading-tight">{lead.name}</DialogTitle>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge className={intentBadgeClass(lead.intent)}>{PRIORIDAD_LABEL[lead.intent]}</Badge>
                  <Badge variant="outline">{ESTADO_TO_STATUS[estadoActual] ?? lead.status}</Badge>
                  {lead.score != null && (
                    <span className="text-xs text-muted-foreground tabular-nums">score {lead.score.toFixed(2)}</span>
                  )}
                </div>
                <DialogDescription>
                  Entró por {CANAL[lead.channel] ?? lead.channel} el {fecha(lead.createdAt)} · Lead #{lead.id}
                </DialogDescription>
              </div>
            </div>

            {(lead.phone || lead.email) && (
              <div className="flex flex-wrap gap-2">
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
              </div>
            )}
          </DialogHeader>

          <Tabs value={pestana} onValueChange={setPestana}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="resumen">Resumen</TabsTrigger>
              <TabsTrigger value="gestionar">Gestionar</TabsTrigger>
              <TabsTrigger value="historial">
                Historial{eventos.length > 0 && <span className="ml-1 text-xs text-muted-foreground">({eventos.length})</span>}
              </TabsTrigger>
            </TabsList>

            {/* ── Resumen: qué busca el cliente y qué dijo ── */}
            <TabsContent value="resumen" className="space-y-5 pt-2">
              <Seccion titulo="Qué busca">
                <div className="grid grid-cols-2 gap-2">
                  <Dato icon={<Briefcase className="h-4 w-4" />} label="Operación" value={lead.operationType} />
                  <Dato icon={<Home className="h-4 w-4" />} label="Propiedad" value={tipoPropiedad || "Sin especificar"} />
                  <Dato icon={<MapPin className="h-4 w-4" />} label="Zona" value={lead.location} />
                  <Dato icon={<DollarSign className="h-4 w-4" />} label="Presupuesto" value={presupuesto} />
                </div>
              </Seccion>

              {(resumenIa || mensaje) && (
                <Seccion titulo="Qué dijo el cliente">
                  {resumenIa && (
                    <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-primary">
                        <Sparkles className="h-3.5 w-3.5" /> Resumen de la IA
                      </p>
                      <p>{resumenIa}</p>
                    </div>
                  )}
                  {mensaje && mensaje !== resumenIa && (
                    <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                      <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <Quote className="h-3.5 w-3.5" /> Mensaje original
                      </p>
                      <p className="whitespace-pre-wrap text-muted-foreground">{mensaje}</p>
                    </div>
                  )}
                </Seccion>
              )}

              <Seccion titulo="Contacto">
                <div className="grid gap-2 sm:grid-cols-2">
                  <Dato icon={<Mail className="h-4 w-4" />} label="Email" value={lead.email || "—"} />
                  <Dato icon={<Phone className="h-4 w-4" />} label="Teléfono" value={lead.phone || "—"} />
                </div>
              </Seccion>

              {/* Próximo paso: lo que conviene hacer ahora con este lead */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/40 p-3 text-sm">
                <div className="space-y-0.5">
                  <p>
                    <span className="text-muted-foreground">Responsable: </span>
                    <span className="font-medium">{agente ?? "sin asignar"}</span>
                  </p>
                  {proximoSeguimiento && (
                    <p className="text-xs text-muted-foreground">
                      Próximo seguimiento automático: {fecha(proximoSeguimiento.programado_para)}
                    </p>
                  )}
                </div>
                <Button size="sm" onClick={() => setPestana("gestionar")}>
                  {agenteId == null ? "Asignar / tomar" : "Actualizar estado"}
                </Button>
              </div>
            </TabsContent>

            {/* ── Gestionar: responsable, estado y notas ── */}
            <TabsContent value="gestionar" className="space-y-4 pt-2">
              <Paso icon={<UserCheck className="h-4 w-4" />} titulo="Responsable">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm">
                    {agente ? (
                      <>
                        Lo atiende <span className="font-medium">{agente}</span>
                      </>
                    ) : (
                      <span className="text-muted-foreground">Todavía nadie tomó este lead.</span>
                    )}
                  </p>
                  {!esAdmin && agenteId == null && (
                    <Button size="sm" onClick={tomar} disabled={guardando !== null}>
                      {guardando === "tomar" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tomar este lead"}
                    </Button>
                  )}
                  {esAdmin && (
                    <Button size="sm" variant={agenteId == null ? "default" : "outline"} onClick={() => setPickerOpen(true)}>
                      {agenteId == null ? "Asignar agente" : "Reasignar"}
                    </Button>
                  )}
                </div>
              </Paso>

              {!puedeModificar && (
                <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
                  {agenteId == null
                    ? "Tomá este lead para cambiarle el estado o agregar notas."
                    : `Este lead lo atiende ${agente ?? "otro agente"}: solo esa persona o un administrador pueden cambiar su estado o agregar notas.`}
                </p>
              )}

              {puedeModificar && (
                <Paso
                  icon={<Flag className="h-4 w-4" />}
                  titulo="Estado comercial"
                  ayuda="¿En qué punto de la venta está este cliente?"
                >
                  <div className="flex flex-wrap gap-2">
                    <Select value={esEditable ? estado : ""} onValueChange={setEstado}>
                      <SelectTrigger className="w-[220px]">
                        <SelectValue placeholder={ESTADO_TO_STATUS[estadoActual] ?? estadoActual} />
                      </SelectTrigger>
                      <SelectContent>
                        {ESTADOS_EDITABLES.map((e) => (
                          <SelectItem key={e.value} value={e.value}>
                            {e.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <Button
                      onClick={guardarEstado}
                      disabled={!esEditable || estado === estadoActual || guardando !== null}
                    >
                      {guardando === "estado" ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar estado"}
                    </Button>
                  </div>
                  {seguimientosPendientes.length > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Hay {seguimientosPendientes.length} email(s) de seguimiento programado(s). Al marcar Contactado, En
                      negociación, Cerrado o Perdido se cancelan.
                    </p>
                  )}
                </Paso>
              )}

              {puedeModificar && (
                <Paso
                  icon={<StickyNote className="h-4 w-4" />}
                  titulo="Agregar nota"
                  ayuda="Queda en el historial para que todo el equipo la vea."
                >
                  <Textarea
                    rows={3}
                    maxLength={2000}
                    placeholder="Ej.: Llamé al cliente, coordinamos visita el sábado."
                    value={nota}
                    onChange={(e) => setNota(e.target.value)}
                  />
                  <div className="flex justify-end">
                    <Button size="sm" variant="outline" onClick={agregarNota} disabled={!nota.trim() || guardando !== null}>
                      {guardando === "nota" ? <Loader2 className="h-4 w-4 animate-spin" /> : <><MessageSquare className="mr-1 h-3.5 w-3.5" /> Guardar nota</>}
                    </Button>
                  </div>
                </Paso>
              )}
            </TabsContent>

            {/* ── Historial: seguimientos automáticos y línea de tiempo ── */}
            <TabsContent value="historial" className="space-y-5 pt-2">
              {cargando && (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
                </div>
              )}

              {seguimientos.length > 0 && (
                <Seccion titulo="Seguimientos automáticos">
                  <div className="space-y-1.5">
                    {seguimientos.map((s) => (
                      <div key={s.id} className="flex items-center gap-2 rounded-md border px-3 py-2 text-sm">
                        <CalendarClock className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <span className="flex-1">
                          Email {s.intento_actual} de {s.intentos_max}
                          <span className="text-muted-foreground"> · {s.accion_agente.replace(/_/g, " ")}</span>
                        </span>
                        <span className="shrink-0 text-xs text-muted-foreground">
                          {s.estado === "pendiente"
                            ? `programado ${fecha(s.programado_para)}`
                            : s.enviado_at
                              ? `enviado ${fecha(s.enviado_at)}`
                              : s.estado.replace(/_/g, " ")}
                        </span>
                      </div>
                    ))}
                  </div>
                </Seccion>
              )}

              {detalle && (
                <Seccion titulo="Línea de tiempo (lo más reciente arriba)">
                  {eventos.length === 0 ? (
                    <p className="text-sm text-muted-foreground">Sin eventos.</p>
                  ) : (
                    <ol className="relative ml-1.5 space-y-3 border-l pl-5">
                      {eventos.map((e) => {
                        const esNota = e.tipo_evento === "nota_agente";
                        return (
                          <li key={e.id} className="relative text-sm">
                            <span
                              className={`absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-background ${esNota ? "bg-primary" : "bg-muted-foreground/40"}`}
                            />
                            <div className="flex items-baseline justify-between gap-3">
                              <span className={esNota ? "font-medium" : ""}>
                                {EVENTOS[e.tipo_evento] ?? e.tipo_evento.replace(/_/g, " ")}
                              </span>
                              <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{fecha(e.created_at)}</span>
                            </div>
                            {e.descripcion && (
                              <p
                                className={`mt-0.5 whitespace-pre-wrap text-xs ${esNota ? "rounded-md bg-muted/60 p-2 text-foreground" : "text-muted-foreground"}`}
                              >
                                {e.descripcion}
                              </p>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  )}
                </Seccion>
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>

      {esAdmin && (
        <AgentPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          leadName={lead.name}
          agenteActualId={agenteId}
          onSelect={handleAgentSelected}
        />
      )}
    </>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{titulo}</h3>
      {children}
    </section>
  );
}

function Dato({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-lg border p-2.5">
      <div className="mt-0.5 text-muted-foreground">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate text-sm font-medium" title={value}>
          {value}
        </p>
      </div>
    </div>
  );
}

function Paso({
  icon,
  titulo,
  ayuda,
  children,
}: {
  icon: React.ReactNode;
  titulo: string;
  ayuda?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 rounded-lg border p-4">
      <div>
        <p className="flex items-center gap-2 text-sm font-medium">
          <span className="text-muted-foreground">{icon}</span> {titulo}
        </p>
        {ayuda && <p className="mt-0.5 text-xs text-muted-foreground">{ayuda}</p>}
      </div>
      {children}
    </section>
  );
}
