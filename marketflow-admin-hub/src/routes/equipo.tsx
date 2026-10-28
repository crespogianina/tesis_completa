import { usePanelSync } from "@/hooks/useLeadSync";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Loader2, RefreshCw } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Lead } from "@/lib/leads-data";
import { atrasado, enCurso, sinContactar } from "@/lib/lead-ui";
import { fetchAgents, type Agent } from "@/lib/api-agents";
import { useAllLeads } from "@/hooks/useAllLeads";
import { SesionVencidaError, useSesion } from "@/lib/auth";

export const Route = createFileRoute("/equipo")({
  head: () => ({
    meta: [{ title: "Equipo · MarketFlow" }],
  }),
  component: EquipoPage,
});

interface Fila {
  /** Id del agente, o "sin" para los leads sin responsable. */
  clave: string;
  nombre: string;
  detalle: string;
  inactivo: boolean;
  sinContactar: number;
  atrasados: number;
  enCurso: number;
  cerrados: number;
  perdidos: number;
}

function contar(
  clave: string,
  nombre: string,
  detalle: string,
  inactivo: boolean,
  leads: Lead[],
): Fila {
  return {
    clave,
    nombre,
    detalle,
    inactivo,
    sinContactar: leads.filter(sinContactar).length,
    atrasados: leads.filter(atrasado).length,
    enCurso: leads.filter(enCurso).length,
    cerrados: leads.filter((l) => l.status === "Cerrado").length,
    perdidos: leads.filter((l) => l.status === "Perdido").length,
  };
}

function EquipoPage() {
  const { leads, loading, refreshing, reload } = useAllLeads();
  const { sesion } = useSesion();
  const esAdmin = sesion?.usuario.rol === "admin";
  const [agentes, setAgentes] = useState<Agent[] | null>(null);
  usePanelSync(
    async () => {
      setAgentes(await fetchAgents());
    },
    { resources: ["agentes"] },
  );

  useEffect(() => {
    fetchAgents()
      .then(setAgentes)
      .catch((err) => {
        if (!(err instanceof SesionVencidaError))
          toast.error(err instanceof Error ? err.message : "No se pudo cargar el equipo.");
        setAgentes([]);
      });
  }, []);

  const filas = useMemo(() => {
    if (!agentes) return [];
    const porAgente = agentes
      .map((a) =>
        contar(
          String(a.id),
          a.nombre,
          a.rol === "admin" ? "Administrador" : "Agente",
          !a.activo,
          leads.filter((l) => l.agentId === a.id),
        ),
      )
      // Los inactivos sin leads no aportan nada a la vista.
      .filter((f) => !f.inactivo || f.sinContactar + f.enCurso + f.cerrados + f.perdidos > 0)
      .sort((a, b) => b.sinContactar + b.enCurso - (a.sinContactar + a.enCurso));
    const sinAsignar = contar(
      "sin",
      "Sin asignar",
      "Leads sin responsable",
      false,
      leads.filter((l) => l.agentId == null),
    );
    return [sinAsignar, ...porAgente];
  }, [agentes, leads]);

  if (!esAdmin) {
    return (
      <div className="p-6">
        <p className="text-sm text-muted-foreground">Esta vista es solo para administradores.</p>
      </div>
    );
  }

  const cargando = loading || agentes == null;
  const maxAbiertos = Math.max(1, ...filas.map((f) => f.sinContactar + f.enCurso));

  return (
    <div className="admin-page space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Equipo</h2>
          <p className="text-sm text-muted-foreground">
            Carga de trabajo y resultados de cada agente, para repartir los leads de forma pareja.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void reload()} disabled={refreshing}>
          <RefreshCw className="h-3.5 w-3.5 mr-1" /> Actualizar
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Leads por agente</CardTitle>
          <CardDescription>
            Ordenado por cantidad de leads abiertos. Hacé clic en un agente para ver sus leads en la
            lista.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cargando ? (
            <div className="flex items-center justify-center gap-2 py-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" /> Cargando...
            </div>
          ) : (
            <div className="table-scroll">
              <Table className="min-w-[850px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Agente</TableHead>
                    <TableHead className="w-[30%]">Carga abierta</TableHead>
                    <TableHead className="text-right">Sin contactar</TableHead>
                    <TableHead className="text-right">Atrasados</TableHead>
                    <TableHead className="text-right">En curso</TableHead>
                    <TableHead className="text-right">Cerrados</TableHead>
                    <TableHead className="text-right">Perdidos</TableHead>
                    <TableHead className="text-right">Tasa de cierre</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filas.map((f) => {
                    const abiertos = f.sinContactar + f.enCurso;
                    const terminados = f.cerrados + f.perdidos;
                    return (
                      <TableRow key={f.clave} className={f.inactivo ? "opacity-60" : undefined}>
                        <TableCell>
                          <Link
                            to="/leads"
                            search={{ agente: f.clave }}
                            className="font-medium underline-offset-2 hover:underline"
                          >
                            {f.nombre}
                          </Link>
                          <div className="text-xs text-muted-foreground">
                            {f.detalle}
                            {f.inactivo && " · inactivo"}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                              <div
                                className={`h-full rounded-full ${f.clave === "sin" ? "bg-muted-foreground/50" : "bg-primary"}`}
                                style={{ width: `${(abiertos / maxAbiertos) * 100}%` }}
                              />
                            </div>
                            <span className="w-6 text-right text-sm tabular-nums">{abiertos}</span>
                          </div>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{f.sinContactar}</TableCell>
                        <TableCell className="text-right">
                          {f.atrasados > 0 ? (
                            <Badge
                              variant="outline"
                              className="border-red-300 text-red-600 tabular-nums"
                            >
                              {f.atrasados}
                            </Badge>
                          ) : (
                            <span className="tabular-nums text-muted-foreground">0</span>
                          )}
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{f.enCurso}</TableCell>
                        <TableCell className="text-right tabular-nums">{f.cerrados}</TableCell>
                        <TableCell className="text-right tabular-nums">{f.perdidos}</TableCell>
                        <TableCell className="text-right tabular-nums">
                          {f.clave === "sin" || terminados === 0 ? (
                            <span className="text-muted-foreground">—</span>
                          ) : (
                            `${Math.round((f.cerrados / terminados) * 100)} %`
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Tasa de cierre = cerrados ÷ (cerrados + perdidos). Atrasado: sin contactar después de 1
            h (prioridad alta), 24 h (media) o 72 h (baja).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
