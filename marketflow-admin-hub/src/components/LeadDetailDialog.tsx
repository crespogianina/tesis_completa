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
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Mail,
  Phone,
  MapPin,
  Briefcase,
  DollarSign,
  UserCheck,
  MessageSquare,
  Loader2,
  History,
  CalendarClock,
} from "lucide-react";
import { ESTADOS_EDITABLES, type Lead } from "@/lib/leads-data";
import type { Agent } from "@/lib/api-agents";
import { intentBadgeClass } from "@/lib/lead-ui";
import { AgentPickerDialog } from "@/components/AgentPickerDialog";
import { assignLead, fetchLeadDetail, updateLead, ESTADO_TO_STATUS, type ApiLead, type LeadDetalle } from "@/lib/api-leads";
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

const fecha = (s: string) =>
  new Date(s).toLocaleString("es-AR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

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

  const leadId = lead?.id;
  useEffect(() => {
    if (!open || !leadId) return;
    setNota("");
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
  const seguimientosPendientes = (detalle?.seguimientos ?? []).filter((s) => s.estado === "pendiente");

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between gap-3 pr-6">
              <DialogTitle className="text-xl">{lead.name}</DialogTitle>
              <div className="flex items-center gap-2">
                {lead.score != null && (
                  <span className="text-xs text-muted-foreground tabular-nums">score {lead.score.toFixed(2)}</span>
                )}
                <Badge className={intentBadgeClass(lead.intent)}>{lead.intent}</Badge>
              </div>
            </div>
            <DialogDescription>
              Lead #{lead.id} · entró por {lead.channel === "whatsapp" ? "WhatsApp" : lead.channel === "web" ? "formulario web" : lead.channel} ·{" "}
              {fecha(lead.createdAt)}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
            <Row icon={<Mail className="h-4 w-4" />} label="Email" value={lead.email || "—"} />
            <Row icon={<Phone className="h-4 w-4" />} label="Teléfono" value={lead.phone || "—"} />
            <Row icon={<MapPin className="h-4 w-4" />} label="Zona" value={lead.location} />
            <Row icon={<Briefcase className="h-4 w-4" />} label="Operación" value={lead.operationType} />
            <Row
              icon={<DollarSign className="h-4 w-4" />}
              label="Presupuesto"
              value={lead.budgetText || (lead.budget != null ? `$${lead.budget.toLocaleString("es-AR")}` : "Sin especificar")}
            />
            <Row icon={<UserCheck className="h-4 w-4" />} label="Agente" value={agente ?? "Sin asignar"} />
          </div>

          {(detalle?.lead.resumen_ia || lead.notes) && (
            <div className="rounded-md border bg-muted/40 p-3 text-sm">
              <p className="mb-1 text-xs font-medium text-muted-foreground">Resumen de la IA</p>
              <p>{detalle?.lead.resumen_ia ?? lead.notes}</p>
              {detalle?.lead.mensaje && detalle.lead.mensaje !== detalle.lead.resumen_ia && (
                <>
                  <p className="mb-1 mt-3 text-xs font-medium text-muted-foreground">Mensaje del cliente</p>
                  <p className="whitespace-pre-wrap text-muted-foreground">{detalle.lead.mensaje}</p>
                </>
              )}
            </div>
          )}

          {detalle && <ComponentesScore lead={detalle.lead} />}

          <Separator />

          {/* Asignación */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm">
              <span className="text-muted-foreground">Asignado a: </span>
              <span className="font-medium">{agente ?? "nadie todavía"}</span>
            </div>
            <div className="flex gap-2">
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
          </div>

          {!puedeModificar && (
            <p className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
              {agenteId == null
                ? "Tomá este lead para cambiarle el estado o agregar notas."
                : `Este lead lo atiende ${agente ?? "otro agente"}: solo esa persona o un administrador pueden cambiar su estado o agregar notas.`}
            </p>
          )}

          {/* Estado */}
          {puedeModificar && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Estado comercial</p>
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
                  variant="outline"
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
            </div>
          )}

          {/* Nota */}
          {puedeModificar && (
            <div className="space-y-2">
              <p className="text-sm font-medium">Agregar nota</p>
              <Textarea
                rows={2}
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
            </div>
          )}

          <Separator />

          {/* Historial */}
          <div className="space-y-3">
            <p className="flex items-center gap-2 text-sm font-medium">
              <History className="h-4 w-4" /> Historial
            </p>
            {cargando && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Cargando...
              </div>
            )}
            {detalle && detalle.seguimientos.length > 0 && (
              <div className="space-y-1">
                {detalle.seguimientos.map((s) => (
                  <div key={s.id} className="flex items-center gap-2 text-xs text-muted-foreground">
                    <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      Seguimiento {s.intento_actual}/{s.intentos_max} ({s.accion_agente.replace(/_/g, " ")}) ·{" "}
                      {s.estado === "pendiente" ? `programado para ${fecha(s.programado_para)}` : s.estado.replace(/_/g, " ")}
                      {s.enviado_at ? ` · enviado ${fecha(s.enviado_at)}` : ""}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {detalle && (
              <ol className="space-y-2 border-l pl-4">
                {detalle.eventos.map((e) => (
                  <li key={e.id} className="text-sm">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className={e.tipo_evento === "nota_agente" ? "font-medium" : ""}>
                        {EVENTOS[e.tipo_evento] ?? e.tipo_evento.replace(/_/g, " ")}
                      </span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">{fecha(e.created_at)}</span>
                    </div>
                    {e.descripcion && <p className="text-xs text-muted-foreground whitespace-pre-wrap">{e.descripcion}</p>}
                  </li>
                ))}
                {detalle.eventos.length === 0 && <li className="text-sm text-muted-foreground">Sin eventos.</li>}
              </ol>
            )}
          </div>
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

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="text-muted-foreground">{icon}</div>
      <div className="flex flex-1 justify-between gap-2 min-w-0">
        <span className="text-muted-foreground">{label}</span>
        <span className="truncate text-right font-medium">{value}</span>
      </div>
    </div>
  );
}

// Pesos y umbrales del modelo de scoring (WF-2; tesis, sección 2.7). Si cambian allá, cambiarlos acá.
const PESOS = { intencion: 0.4, urgencia: 0.3, completitud: 0.3 } as const;
const dec = (n: number) =>
  n.toLocaleString("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const numero = (v: string | null | undefined) => {
  const n = v == null || v === "" ? NaN : Number(v);
  return Number.isFinite(n) ? n : null;
};

/** Desglose del score: muestra por qué el lead quedó en su prioridad, con los valores que usó WF-2. */
function ComponentesScore({ lead }: { lead: ApiLead }) {
  const filas = [
    {
      nombre: "Intención",
      ayuda: "interés comercial explícito",
      valor: numero(lead.intencion),
      peso: PESOS.intencion,
    },
    {
      nombre: "Urgencia",
      ayuda: "cuándo necesita la operación",
      valor: numero(lead.urgencia),
      peso: PESOS.urgencia,
    },
    {
      nombre: "Completitud",
      ayuda: "datos de contacto e interés presentes",
      valor: numero(lead.completitud),
      peso: PESOS.completitud,
    },
  ];
  // Leads sin procesar por la IA (revisión manual) o anteriores a la columna completitud: no hay desglose.
  if (filas.some((f) => f.valor == null)) return null;
  const score = numero(lead.score);
  return (
    <div className="rounded-md border p-3 text-sm">
      <p className="mb-2 text-xs font-medium text-muted-foreground">Por qué esta prioridad</p>
      <table className="w-full tabular-nums">
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="text-left font-normal">Componente</th>
            <th className="text-right font-normal">Valor</th>
            <th className="text-right font-normal">Peso</th>
            <th className="text-right font-normal">Aporte</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.nombre}>
              <td>
                {f.nombre} <span className="text-xs text-muted-foreground">({f.ayuda})</span>
              </td>
              <td className="text-right">{dec(f.valor!)}</td>
              <td className="text-right">× {dec(f.peso)}</td>
              <td className="text-right">{dec(f.valor! * f.peso)}</td>
            </tr>
          ))}
          <tr className="border-t font-medium">
            <td colSpan={3}>Score</td>
            <td className="text-right">{score != null ? dec(score) : "—"}</td>
          </tr>
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted-foreground">
        Prioridad alta con score ≥ 0,70; media entre 0,40 y 0,69; baja por debajo de 0,40.
      </p>
    </div>
  );
}
