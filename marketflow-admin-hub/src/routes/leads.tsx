import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Eye, Loader2, RefreshCw, Search } from "lucide-react";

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
import { intentBadgeClass } from "@/lib/lead-ui";
import { LeadDetailDialog } from "@/components/LeadDetailDialog";
import { useAllLeads } from "@/hooks/useAllLeads";
import { useSesion } from "@/lib/auth";
import { fetchAgents, type Agent } from "@/lib/api-agents";

export const Route = createFileRoute("/leads")({
  // ?agente=<id> | mios | sin: llega desde la vista Equipo con el filtro ya puesto.
  validateSearch: (search: Record<string, unknown>): { agente?: string } =>
    typeof search.agente === "string" || typeof search.agente === "number" ? { agente: String(search.agente) } : {},
  head: () => ({
    meta: [{ title: "Leads · MarketFlow" }],
  }),
  component: LeadsPage,
});

const PAGE_SIZE = 20;

function LeadsPage() {
  const { leads, setLeads, loading, reload } = useAllLeads();
  const { sesion } = useSesion();
  const { agente } = Route.useSearch();
  const [agentFilter, setAgentFilter] = useState(agente ?? "all");
  const [busqueda, setBusqueda] = useState("");
  const [agentes, setAgentes] = useState<Agent[]>([]);
  const [intentFilter, setIntentFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [opFilter, setOpFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<(typeof leads)[0] | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (agente) setAgentFilter(agente);
  }, [agente]);

  useEffect(() => {
    // Solo para completar el filtro por agente; si falla, quedan "Mis leads" y "Sin asignar".
    fetchAgents().then(setAgentes).catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    // Sin tildes ni mayúsculas, y el teléfono comparado solo por dígitos.
    const normalizar = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
    const q = normalizar(busqueda.trim());
    const qDigitos = q.replace(/\D/g, "");
    return leads.filter(
        (l) =>
          (!q ||
            normalizar(`${l.name} ${l.email} ${l.location}`).includes(q) ||
            (qDigitos.length >= 3 && l.phone.replace(/\D/g, "").includes(qDigitos))) &&
          (intentFilter === "all" || l.intent === intentFilter) &&
          (statusFilter === "all" || l.status === statusFilter) &&
          (opFilter === "all" || l.operationType === opFilter) &&
          (agentFilter === "all" ||
            (agentFilter === "mios" && l.agentId === sesion?.usuario.id) ||
            (agentFilter === "sin" && l.agentId == null) ||
            String(l.agentId) === agentFilter),
    );
  }, [leads, busqueda, intentFilter, statusFilter, opFilter, agentFilter, sesion]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  function resetFilter(setter: (v: string) => void, v: string) {
    setter(v);
    setPage(1);
  }

  function handleChanged(leadId: string, cambios: Partial<Lead>) {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...cambios } : l)));
    setSelected((s) => (s && s.id === leadId ? { ...s, ...cambios } : s));
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Gestión de Leads</h2>
          <p className="text-sm text-muted-foreground">
            {loading ? "Cargando..." : `${leads.length} leads en total · se actualiza solo cada 30 s`}
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => reload()} disabled={loading}>
          <RefreshCw className="h-3.5 w-3.5 mr-1" /> Actualizar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <CardTitle className="text-base">Todos los Leads</CardTitle>
              <CardDescription>
                {filtered.length} resultados · página {currentPage} de {totalPages}
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  placeholder="Buscar nombre, teléfono, email o zona"
                  aria-label="Buscar leads"
                  className="w-[260px] pl-8"
                  value={busqueda}
                  onChange={(e) => {
                    setBusqueda(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <Select value={intentFilter} onValueChange={(v) => resetFilter(setIntentFilter, v)}>
                <SelectTrigger className="w-[150px]">
                  <SelectValue placeholder="Intención" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toda intención</SelectItem>
                  <SelectItem value="HOT">HOT</SelectItem>
                  <SelectItem value="WARM">WARM</SelectItem>
                  <SelectItem value="COLD">COLD</SelectItem>
                  <SelectItem value="SIN CLASIFICAR">Sin clasificar</SelectItem>
                </SelectContent>
              </Select>
              <Select value={statusFilter} onValueChange={(v) => resetFilter(setStatusFilter, v)}>
                <SelectTrigger className="w-[170px]">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todo estado</SelectItem>
                  {LEAD_STATUSES.map(
                    (s) => (
                      <SelectItem key={s} value={s}>
                        {s}
                      </SelectItem>
                    ),
                  )}
                </SelectContent>
              </Select>
              <Select value={agentFilter} onValueChange={(v) => resetFilter(setAgentFilter, v)}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Agente" />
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
              <Select value={opFilter} onValueChange={(v) => resetFilter(setOpFilter, v)}>
                <SelectTrigger className="w-[150px]">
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
        </CardHeader>
        <CardContent>
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead>Intención</TableHead>
                  <TableHead>Operación</TableHead>
                  <TableHead>Ubicación</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead>Agente</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center py-10">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Loader2 className="h-6 w-6 animate-spin" />
                        <span>Cargando leads...</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : paginated.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground py-10">
                      Sin resultados con estos filtros.
                    </TableCell>
                  </TableRow>
                ) : (
                  paginated.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">
                        {lead.name}
                        {lead.channel === "whatsapp" && (
                          <span className="ml-2 rounded bg-green-100 px-1.5 py-0.5 text-[10px] font-semibold text-green-800">WhatsApp</span>
                        )}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-xs">
                        <div>{lead.email}</div>
                        <div>{lead.phone}</div>
                      </TableCell>
                      <TableCell>
                        <Badge className={intentBadgeClass(lead.intent)}>{lead.intent}</Badge>
                      </TableCell>
                      <TableCell>{lead.operationType}</TableCell>
                      <TableCell>{lead.location}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{lead.status}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {lead.agent ?? <span className="italic">Sin asignar</span>}
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelected(lead);
                            setOpen(true);
                          }}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" /> Ver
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
        </CardContent>
      </Card>

      <LeadDetailDialog lead={selected} open={open} onOpenChange={setOpen} onChanged={handleChanged} />
    </div>
  );
}
