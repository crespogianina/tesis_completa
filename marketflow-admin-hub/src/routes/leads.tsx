import { LeadUpdatesNotice, NewLeadBadge } from "@/components/LeadSyncStatus";
import { usePanelSync } from "@/hooks/useLeadSync";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Columns3, Eye, List, Loader2, RefreshCw, Search } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LEAD_STATUSES, type Lead } from "@/lib/leads-data";
import {
  atrasado,
  estadoBadgeClass,
  haceCuanto,
  formatPresupuesto,
  formatTelefono,
  intentBadgeClass,
  PRIORIDAD_LABEL,
} from "@/lib/lead-ui";
import { coincideBusqueda, ordenDeTrabajo } from "@/lib/lead-list";
import { LeadListItem } from "@/components/LeadListItem";
import { LeadsBoard } from "@/components/LeadsBoard";
import { useAllLeads } from "@/hooks/useAllLeads";
import { useSesion } from "@/lib/auth";
import { fetchAgents, type Agent } from "@/lib/api-agents";

export const Route = createFileRoute("/leads")({
  // ?agente=<id> | mios | sin: llega desde la vista Equipo con el filtro ya puesto.
  validateSearch: (search: Record<string, unknown>): { agente?: string } =>
    typeof search.agente === "string" || typeof search.agente === "number"
      ? { agente: String(search.agente) }
      : {},
  head: () => ({
    meta: [{ title: "Leads · MarketFlow" }],
  }),
  component: LeadsPage,
});

const PAGE_SIZE = 20;
const CLAVE_VISTA = "marketflow.leads.vista";

type Vista = "tabla" | "tablero";

function vistaGuardada(): Vista {
  try {
    return localStorage.getItem(CLAVE_VISTA) === "tablero" ? "tablero" : "tabla";
  } catch {
    return "tabla";
  }
}

function LeadsPage() {
  const { leads, loading, refreshing, reload, newLeadIds } = useAllLeads();
  const { sesion } = useSesion();
  const { agente } = Route.useSearch();
  const [agentFilter, setAgentFilter] = useState(agente ?? "all");
  const [busqueda, setBusqueda] = useState("");
  const [agentes, setAgentes] = useState<Agent[]>([]);
  usePanelSync(
    async () => {
      setAgentes(await fetchAgents());
    },
    { resources: ["agentes"] },
  );
  const [intentFilter, setIntentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [opFilter, setOpFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [orden, setOrden] = useState("recientes");
  const [soloNuevos, setSoloNuevos] = useState(false);
  const navigate = useNavigate();
  const [vista, setVista] = useState<Vista>("tabla");

  useEffect(() => setVista(vistaGuardada()), []);

  function cambiarVista(v: Vista) {
    setVista(v);
    try {
      localStorage.setItem(CLAVE_VISTA, v);
    } catch {
      // Sin almacenamiento (modo privado): la vista vale solo para esta visita.
    }
  }

  function abrir(lead: Lead) {
    navigate({ to: "/leads/$id", params: { id: lead.id } });
  }

  useEffect(() => {
    setAgentFilter(agente ?? "all");
    setPage(1);
  }, [agente]);

  useEffect(() => {
    // Solo para completar el filtro por agente; si falla, quedan "Mis leads" y "Sin asignar".
    fetchAgents()
      .then(setAgentes)
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    return leads
      .filter(
        (l) =>
          (!soloNuevos || newLeadIds.has(l.id)) &&
          coincideBusqueda(l, busqueda) &&
          (intentFilter === "all" || l.intent === intentFilter) &&
          (statusFilter === "all" || l.status === statusFilter) &&
          (opFilter === "all" || l.operationType === opFilter) &&
          (agentFilter === "all" ||
            (agentFilter === "mios" && l.agentId === sesion?.usuario.id) ||
            (agentFilter === "sin" && l.agentId == null) ||
            String(l.agentId) === agentFilter),
      )
      .sort(
        orden === "prioridad"
          ? ordenDeTrabajo
          : orden === "antiguos"
            ? (a, b) => a.createdAt.localeCompare(b.createdAt)
            : (a, b) => b.createdAt.localeCompare(a.createdAt),
      );
  }, [
    leads,
    busqueda,
    intentFilter,
    statusFilter,
    opFilter,
    agentFilter,
    sesion,
    orden,
    soloNuevos,
    newLeadIds,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function resetFilter(setter: (v: string) => void, v: string) {
    setter(v);
    setPage(1);
  }

  return (
    <div className="admin-page space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gestión de Leads</h2>
          <p className="text-sm text-muted-foreground">
            {loading
              ? "Cargando..."
              : `${leads.length} leads en total · las novedades aparecen automáticamente`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <div
            className="inline-flex rounded-md border p-0.5"
            role="group"
            aria-label="Forma de ver los leads"
          >
            <Button
              size="sm"
              variant={vista === "tabla" ? "secondary" : "ghost"}
              className="h-7"
              aria-pressed={vista === "tabla"}
              onClick={() => cambiarVista("tabla")}
            >
              <List className="h-3.5 w-3.5 mr-1" /> Tabla
            </Button>
            <Button
              size="sm"
              variant={vista === "tablero" ? "secondary" : "ghost"}
              className="h-7"
              aria-pressed={vista === "tablero"}
              onClick={() => cambiarVista("tablero")}
            >
              <Columns3 className="h-3.5 w-3.5 mr-1" /> Tablero
            </Button>
          </div>
          <Button variant="outline" size="sm" onClick={() => void reload()} disabled={refreshing}>
            <RefreshCw className={`h-3.5 w-3.5 mr-1 ${refreshing ? "animate-spin" : ""}`} />{" "}
            Sincronizar
          </Button>
        </div>
      </div>

      <LeadUpdatesNotice
        onViewNew={() => {
          setSoloNuevos(true);
          setBusqueda("");
          setIntentFilter("all");
          setStatusFilter("all");
          setOpFilter("all");
          setAgentFilter("all");
          setPage(1);
          setOrden("recientes");
        }}
      />
      {soloNuevos && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="font-semibold text-sky-800 dark:text-sky-300">
            Mostrando solo consultas nuevas
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSoloNuevos(false);
              setPage(1);
            }}
          >
            Volver a todos
          </Button>
        </div>
      )}
      <Card>
        <CardHeader className="border-b">
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg">Registro de consultas</CardTitle>
                <CardDescription className="mt-1">
                  {loading
                    ? "Cargando..."
                    : `${filtered.length} resultados${vista === "tabla" ? ` · Página ${currentPage} de ${totalPages}` : ""}`}
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-muted-foreground">Ordenar por</span>
                <Select
                  value={orden}
                  onValueChange={(v) => {
                    setOrden(v);
                    setPage(1);
                  }}
                >
                  <SelectTrigger aria-label="Orden de las consultas" className="w-44 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="recientes">Más recientes</SelectItem>
                    <SelectItem value="antiguos">Más antiguos</SelectItem>
                    <SelectItem value="prioridad">Atención prioritaria</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="filter-grid">
              <div className="relative self-end">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Buscar nombre, teléfono, email o zona"
                  aria-label="Buscar leads"
                  className="w-full pl-8"
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Prioridad</p>
                <Select value={intentFilter} onValueChange={(v) => resetFilter(setIntentFilter, v)}>
                  <SelectTrigger aria-label="Filtrar por prioridad" className="w-full">
                    <SelectValue placeholder="Prioridad" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toda prioridad</SelectItem>
                    <SelectItem value="HOT">Alta</SelectItem>
                    <SelectItem value="WARM">Media</SelectItem>
                    <SelectItem value="COLD">Baja</SelectItem>
                    <SelectItem value="SIN CLASIFICAR">Sin clasificar</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Estado</p>
                <Select value={statusFilter} onValueChange={(v) => resetFilter(setStatusFilter, v)}>
                  <SelectTrigger aria-label="Filtrar por estado" className="w-full">
                    <SelectValue placeholder="Estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todo estado</SelectItem>
                    {LEAD_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Responsable</p>
                <Select value={agentFilter} onValueChange={(v) => resetFilter(setAgentFilter, v)}>
                  <SelectTrigger aria-label="Filtrar por agente" className="w-full">
                    <SelectValue placeholder="Responsable" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los agentes</SelectItem>
                    <SelectItem value="mios">Mis leads</SelectItem>
                    <SelectItem value="sin">Sin asignar</SelectItem>
                    {agentes
                      .filter((a) => a.id !== sesion?.usuario.id)
                      .map((a) => (
                        <SelectItem key={a.id} value={String(a.id)}>
                          {a.nombre}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-0 space-y-1.5">
                <p className="text-xs font-semibold text-muted-foreground">Operación</p>
                <Select value={opFilter} onValueChange={(v) => resetFilter(setOpFilter, v)}>
                  <SelectTrigger aria-label="Filtrar por operación" className="w-full">
                    <SelectValue placeholder="Operación" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Toda operación</SelectItem>
                    <SelectItem value="Compra">Compra</SelectItem>
                    <SelectItem value="Alquiler">Alquiler</SelectItem>
                    <SelectItem value="Venta">Venta</SelectItem>
                    <SelectItem value="Consulta">Consulta general</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            {(busqueda ||
              [intentFilter, statusFilter, opFilter, agentFilter].some((v) => v !== "all")) && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
                <p className="text-sm text-muted-foreground" role="status">
                  {filtered.length} de {leads.length} leads coinciden con los filtros
                </p>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setBusqueda("");
                    setIntentFilter("all");
                    setStatusFilter("all");
                    setOpFilter("all");
                    setAgentFilter("all");
                    setPage(1);
                    navigate({ to: "/leads", search: {} });
                  }}
                >
                  Limpiar filtros
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="pt-4 sm:pt-5">
          {vista === "tablero" ? (
            loading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin" /> Cargando leads...
              </div>
            ) : (
              <LeadsBoard leads={filtered} onOpen={abrir} />
            )
          ) : (
            <>
              <div className="overflow-hidden rounded-xl border xl:hidden">
                {loading ? (
                  <p className="flex min-h-48 items-center justify-center gap-2 text-sm text-muted-foreground">
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Cargando consultas...
                  </p>
                ) : !paginated.length ? (
                  <p className="py-16 text-center text-sm text-muted-foreground">
                    Sin resultados con estos filtros.
                  </p>
                ) : (
                  paginated.map((lead) => <LeadListItem key={lead.id} lead={lead} />)
                )}
              </div>
              <div className="table-scroll hidden xl:block">
                <Table className="min-w-[900px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente y contacto</TableHead>
                      <TableHead>Búsqueda</TableHead>
                      <TableHead>Prioridad</TableHead>
                      <TableHead>Estado</TableHead>
                      <TableHead>Responsable</TableHead>
                      <TableHead>Ingreso</TableHead>
                      <TableHead className="text-right">Ficha</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-16 text-center">
                          <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted-foreground" />
                        </TableCell>
                      </TableRow>
                    ) : !paginated.length ? (
                      <TableRow>
                        <TableCell colSpan={7} className="py-16 text-center text-muted-foreground">
                          Sin resultados con estos filtros.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginated.map((lead) => (
                        <TableRow key={lead.id}>
                          <TableCell className="min-w-48">
                            <button
                              type="button"
                              onClick={() => abrir(lead)}
                              className="text-left font-semibold text-primary underline-offset-4 hover:underline"
                            >
                              {lead.name}
                            </button>
                            <span className="ml-2">
                              <NewLeadBadge id={lead.id} />
                            </span>
                            <div className="mt-1 break-all text-xs text-muted-foreground">
                              {formatTelefono(lead.phone) || "Sin teléfono"}
                            </div>
                            {lead.email && (
                              <div className="mt-0.5 break-all text-xs text-muted-foreground">
                                {lead.email}
                              </div>
                            )}
                          </TableCell>
                          <TableCell className="min-w-36">
                            <p className="font-medium">{lead.operationType}</p>
                            <p className="mt-1 text-xs text-muted-foreground">{lead.location}</p>
                            {lead.budgetText && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                {formatPresupuesto(lead.budgetText)}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={intentBadgeClass(lead.intent)}>
                              {PRIORIDAD_LABEL[lead.intent]}
                            </Badge>
                            {atrasado(lead) && (
                              <p className="mt-1.5 text-xs font-semibold text-red-700 dark:text-red-400">
                                Contacto atrasado
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge className={estadoBadgeClass(lead.status)}>{lead.status}</Badge>
                          </TableCell>
                          <TableCell className="text-sm">
                            {lead.agent ?? (
                              <span className="text-muted-foreground">Sin asignar</span>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">
                            <p className="whitespace-nowrap text-muted-foreground">
                              {haceCuanto(lead.createdAt)}
                            </p>
                            <p className="mt-1 text-muted-foreground">
                              {lead.channel === "whatsapp" ? "WhatsApp" : "Web"}
                            </p>
                          </TableCell>
                          <TableCell className="text-right">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => abrir(lead)}
                              aria-label={`Ver ficha de ${lead.name}`}
                            >
                              <Eye className="mr-1 h-3.5 w-3.5" />
                              Ver
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
                <p className="text-xs text-muted-foreground">
                  Mostrando {filtered.length > 0 ? (currentPage - 1) * PAGE_SIZE + 1 : 0}–
                  {Math.min(currentPage * PAGE_SIZE, filtered.length)} de {filtered.length} leads
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === 1 || loading}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Anterior
                  </Button>
                  <span className="text-sm text-muted-foreground tabular-nums">
                    {currentPage} / {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentPage === totalPages || loading}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Siguiente
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
