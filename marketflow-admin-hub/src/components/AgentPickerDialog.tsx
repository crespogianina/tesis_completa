import { usePanelSync } from "@/hooks/useLeadSync";
import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, AlertCircle } from "lucide-react";
import { type Agent, fetchAgents } from "@/lib/api-agents";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  leadName: string;
  agenteActualId?: number | null;
  onSelect: (agent: Agent) => Promise<void>;
}

export function AgentPickerDialog({
  open,
  onOpenChange,
  leadName,
  agenteActualId,
  onSelect,
}: Props) {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<number | null>(null);
  usePanelSync(
    async () => {
      if (open) {
        setAgents((await fetchAgents()).filter((a) => a.activo));
        setError(null);
      }
    },
    { resources: ["agentes"] },
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setLoading(true);
    fetchAgents()
      .then((a) => setAgents(a.filter((x) => x.activo)))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "No se pudieron cargar los agentes."),
      )
      .finally(() => setLoading(false));
  }, [open]);

  async function handleSelect(agent: Agent) {
    setAssigning(agent.id);
    try {
      await onSelect(agent);
      onOpenChange(false);
    } catch {
      // El error ya se informó; el diálogo queda abierto para reintentar.
    } finally {
      setAssigning(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Asignar agente</DialogTitle>
          <DialogDescription>
            Lead: <span className="font-medium text-foreground">{leadName}</span>. Los agentes con
            menos leads activos aparecen primero.
          </DialogDescription>
        </DialogHeader>

        {loading && (
          <div className="flex flex-col items-center justify-center gap-2 py-12 text-muted-foreground">
            <Loader2 className="h-6 w-6 animate-spin" />
            <span className="text-sm">Cargando agentes...</span>
          </div>
        )}

        {error && (
          <div className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {!loading && !error && (
          <div className="rounded-md border overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Agente</TableHead>
                  <TableHead>Contacto</TableHead>
                  <TableHead className="text-center">Leads activos</TableHead>
                  <TableHead className="text-right">Acción</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {agents.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                      No hay agentes activos. Crealos en la sección Agentes.
                    </TableCell>
                  </TableRow>
                ) : (
                  [...agents]
                    .sort(
                      (a, b) =>
                        a.leads_activos - b.leads_activos || a.nombre.localeCompare(b.nombre),
                    )
                    .map((agent) => (
                      <TableRow key={agent.id}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-semibold">
                              {agent.nombre
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .slice(0, 2)
                                .toUpperCase()}
                            </div>
                            <span className="font-medium">{agent.nombre}</span>
                            {agent.rol === "admin" && <Badge variant="outline">admin</Badge>}
                          </div>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          <div>{agent.email}</div>
                          <div>{agent.telefono ?? "—"}</div>
                        </TableCell>
                        <TableCell className="text-center">
                          <WorkloadBadge count={agent.leads_activos} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            disabled={!!assigning || agent.id === agenteActualId}
                            onClick={() => handleSelect(agent)}
                          >
                            {assigning === agent.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : agent.id === agenteActualId ? (
                              "Asignado"
                            ) : (
                              "Asignar"
                            )}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function WorkloadBadge({ count }: { count: number }) {
  if (count === 0) return <span className="text-sm text-muted-foreground">0</span>;
  if (count <= 5)
    return (
      <Badge className="bg-green-100 text-green-800 border-transparent hover:bg-green-100">
        {count}
      </Badge>
    );
  if (count <= 10)
    return (
      <Badge className="bg-yellow-100 text-yellow-800 border-transparent hover:bg-yellow-100">
        {count}
      </Badge>
    );
  return (
    <Badge className="bg-red-100 text-red-800 border-transparent hover:bg-red-100">{count}</Badge>
  );
}
