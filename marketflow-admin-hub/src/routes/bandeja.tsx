import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, ChevronRight, Inbox, Loader2, MessagesSquare, RefreshCw, UserPlus } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Lead } from "@/lib/leads-data";
import {
  abierto,
  atrasado,
  enCurso,
  haceCuanto,
  intentBadgeClass,
  ORDEN_PRIORIDAD,
  PRIORIDAD_LABEL,
  sinContactar,
} from "@/lib/lead-ui";
import { assignLead } from "@/lib/api-leads";
import { LeadDetailDialog } from "@/components/LeadDetailDialog";
import { useAllLeads } from "@/hooks/useAllLeads";
import { SesionVencidaError, useSesion } from "@/lib/auth";

export const Route = createFileRoute("/bandeja")({
  head: () => ({
    meta: [{ title: "Mi bandeja · MarketFlow" }],
  }),
  component: BandejaPage,
});

/** Atrasados primero, después por prioridad y, a igual prioridad, el que más espera. */
function ordenDeTrabajo(a: Lead, b: Lead) {
  return (
    Number(atrasado(b)) - Number(atrasado(a)) ||
    ORDEN_PRIORIDAD[a.intent] - ORDEN_PRIORIDAD[b.intent] ||
    a.createdAt.localeCompare(b.createdAt)
  );
}

function BandejaPage() {
  const { leads, setLeads, loading, reload } = useAllLeads();
  const { sesion } = useSesion();
  const usuario = sesion?.usuario;
  const esAdmin = usuario?.rol === "admin";
  const [selected, setSelected] = useState<Lead | null>(null);
  const [open, setOpen] = useState(false);
  const [tomando, setTomando] = useState<string | null>(null);

  const listas = useMemo(() => {
    const mios = leads.filter((l) => l.agentId != null && l.agentId === usuario?.id);
    return {
      paraAtender: mios.filter(sinContactar).sort(ordenDeTrabajo),
      enCurso: mios.filter(enCurso).sort(ordenDeTrabajo),
      sinAsignar: leads.filter((l) => l.agentId == null && abierto(l)).sort(ordenDeTrabajo),
      // Solo el admin: leads de otros agentes que esperan contacto más de lo recomendado.
      atrasadosEquipo: leads.filter((l) => l.agentId != null && l.agentId !== usuario?.id && atrasado(l)).sort(ordenDeTrabajo),
    };
  }, [leads, usuario]);

  function abrir(lead: Lead) {
    setSelected(lead);
    setOpen(true);
  }

  function handleChanged(leadId: string, cambios: Partial<Lead>) {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...cambios } : l)));
    setSelected((s) => (s && s.id === leadId ? { ...s, ...cambios } : s));
  }

  async function tomar(lead: Lead) {
    if (!usuario) return;
    setTomando(lead.id);
    try {
      await assignLead(lead.id, usuario.id);
      handleChanged(lead.id, { agent: usuario.nombre, agentId: usuario.id });
      toast.success(`Tomaste el lead de ${lead.name}.`);
    } catch (err) {
      if (!(err instanceof SesionVencidaError)) toast.error(err instanceof Error ? err.message : "No se pudo tomar el lead.");
    } finally {
      setTomando(null);
    }
  }

  const atrasadosMios = listas.paraAtender.filter(atrasado).length;

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Hola{usuario ? `, ${usuario.nombre.split(" ")[0]}` : ""}</h2>
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Cargando..."
              : esAdmin
                ? "Lo que necesita atención en el equipo y tus propios leads."
                : "Tus leads ordenados por lo que conviene atender primero."}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => reload()} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1" /> Actualizar
        </Button>
      </div>

      {/* Resumen en números */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Indicador titulo="Para atender" valor={listas.paraAtender.length} detalle="tuyos, sin contactar" />
        <Indicador
          titulo="Atrasados"
          valor={esAdmin ? leads.filter(atrasado).length : atrasadosMios}
          detalle={esAdmin ? "en total, asignados o no" : "superaron el tiempo recomendado"}
          alerta
        />
        <Indicador titulo="En curso" valor={listas.enCurso.length} detalle="contactados o en negociación" />
        <Indicador titulo="Sin asignar" valor={listas.sinAsignar.length} detalle={esAdmin ? "esperan un agente" : "disponibles para tomar"} />
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Cargando leads...
        </div>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {esAdmin && (
            <Lista
              icon={<UserPlus className="h-4 w-4" />}
              titulo="Sin asignar"
              descripcion="Abrí el lead para asignarlo a un agente."
              vacio="Todos los leads tienen responsable."
              leads={listas.sinAsignar}
              onAbrir={abrir}
            />
          )}
          {esAdmin && (
            <Lista
              icon={<AlertTriangle className="h-4 w-4" />}
              titulo="Atrasados del equipo"
              descripcion="Leads de otros agentes que esperan contacto más de lo recomendado."
              vacio="Nadie del equipo tiene leads atrasados."
              leads={listas.atrasadosEquipo}
              mostrarAgente
              onAbrir={abrir}
            />
          )}
          <Lista
            icon={<Inbox className="h-4 w-4" />}
            titulo="Para atender ahora"
            descripcion="Asignados a vos y todavía sin contactar. Los atrasados aparecen arriba."
            vacio={esAdmin ? "No tenés leads asignados a vos." : "No tenés leads pendientes de contacto. ¡Bien!"}
            leads={listas.paraAtender}
            onAbrir={abrir}
          />
          <Lista
            icon={<MessagesSquare className="h-4 w-4" />}
            titulo="Conversaciones en curso"
            descripcion="Clientes que ya contactaste o con los que estás negociando."
            vacio="Todavía no hay conversaciones en curso."
            leads={listas.enCurso}
            onAbrir={abrir}
          />
          {!esAdmin && (
            <Lista
              icon={<UserPlus className="h-4 w-4" />}
              titulo="Disponibles para tomar"
              descripcion="Leads sin responsable. Tomá los que puedas atender."
              vacio="No hay leads libres en este momento."
              leads={listas.sinAsignar}
              onAbrir={abrir}
              accion={(l) => (
                <Button size="sm" onClick={() => tomar(l)} disabled={tomando !== null}>
                  {tomando === l.id ? <Loader2 className="h-4 w-4 animate-spin" /> : "Tomar"}
                </Button>
              )}
            />
          )}
        </div>
      )}

      <p className="text-xs text-muted-foreground">
        Se considera atrasado un lead sin contactar después de 1 h (prioridad alta), 24 h (media o sin clasificar) o 72 h
        (baja). Para ver todos los leads con filtros, andá a{" "}
        <Link to="/leads" className="underline underline-offset-2">
          Leads
        </Link>
        .
      </p>

      <LeadDetailDialog lead={selected} open={open} onOpenChange={setOpen} onChanged={handleChanged} />
    </div>
  );
}

function Indicador({ titulo, valor, detalle, alerta }: { titulo: string; valor: number; detalle: string; alerta?: boolean }) {
  const resaltar = alerta && valor > 0;
  return (
    <Card className={resaltar ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30" : undefined}>
      <CardContent className="p-4">
        <p className="text-xs text-muted-foreground">{titulo}</p>
        <p className={`text-2xl font-bold tabular-nums ${resaltar ? "text-red-600 dark:text-red-400" : ""}`}>{valor}</p>
        <p className="text-xs text-muted-foreground">{detalle}</p>
      </CardContent>
    </Card>
  );
}

const MAX_VISIBLES = 8;

function Lista({
  icon,
  titulo,
  descripcion,
  vacio,
  leads,
  mostrarAgente,
  onAbrir,
  accion,
}: {
  icon: React.ReactNode;
  titulo: string;
  descripcion: string;
  vacio: string;
  leads: Lead[];
  mostrarAgente?: boolean;
  onAbrir: (lead: Lead) => void;
  accion?: (lead: Lead) => React.ReactNode;
}) {
  const [verTodos, setVerTodos] = useState(false);
  const visibles = verTodos ? leads : leads.slice(0, MAX_VISIBLES);
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="text-muted-foreground">{icon}</span> {titulo}
          <Badge variant="secondary" className="ml-auto tabular-nums">
            {leads.length}
          </Badge>
        </CardTitle>
        <CardDescription>{descripcion}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {leads.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{vacio}</p>}
        {visibles.map((l) => (
          <div key={l.id} className="flex items-center gap-2 rounded-lg border p-3 transition-colors hover:bg-muted/50">
            <button type="button" onClick={() => onAbrir(l)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="truncate font-medium">{l.name}</span>
                  <Badge className={`${intentBadgeClass(l.intent)} text-[10px] px-1.5 py-0`}>{PRIORIDAD_LABEL[l.intent]}</Badge>
                  {atrasado(l) && (
                    <Badge variant="outline" className="border-red-300 px-1.5 py-0 text-[10px] text-red-600">
                      Atrasado
                    </Badge>
                  )}
                </div>
                <p className="truncate text-xs text-muted-foreground">
                  {l.operationType} · {l.location}
                  {mostrarAgente && l.agent ? ` · ${l.agent}` : ""} · {l.status} · entró {haceCuanto(l.createdAt)}
                </p>
              </div>
              {!accion && <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
            </button>
            {accion?.(l)}
          </div>
        ))}
        {leads.length > MAX_VISIBLES && (
          <Button variant="ghost" size="sm" className="w-full" onClick={() => setVerTodos((v) => !v)}>
            {verTodos ? "Ver menos" : `Ver los ${leads.length}`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
