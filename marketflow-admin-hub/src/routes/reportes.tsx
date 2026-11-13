import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Legend,
} from "recharts";
import { Users, Clock, Flame, MapPin, Loader2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { type Intent, type OperationType } from "@/lib/leads-data";

const PRIORIDAD_CORTA: Record<Intent, string> = {
  HOT: "Alta",
  WARM: "Media",
  COLD: "Baja",
  "SIN CLASIFICAR": "Sin clasificar",
};
import { useAllLeads } from "@/hooks/useAllLeads";

export const Route = createFileRoute("/reportes")({
  head: () => ({
    meta: [{ title: "Reportes · MarketFlow" }],
  }),
  component: ReportesPage,
});

const INTENT_COLORS: Record<Intent, string> = {
  HOT: "#ef4444",
  WARM: "#facc15",
  COLD: "#22c55e",
  "SIN CLASIFICAR": "#94a3b8",
};

const STATUS_COLORS: Record<string, string> = {
  Pendiente: "#f97316",
  "En seguimiento": "#0ea5e9",
  "Revisión manual": "#ef4444",
  Contactado: "#3b82f6",
  "En negociación": "#8b5cf6",
  Cerrado: "#22c55e",
  Perdido: "#6b7280",
};

function ReportesPage() {
  const { leads, loading } = useAllLeads();

  const intentData = useMemo(() => {
    const counts: Record<Intent, number> = { HOT: 0, WARM: 0, COLD: 0, "SIN CLASIFICAR": 0 };
    leads.forEach((l) => counts[l.intent]++);
    return (Object.keys(counts) as Intent[])
      .map((k) => ({ key: k, name: PRIORIDAD_CORTA[k], value: counts[k] }))
      .filter((d) => d.key !== "SIN CLASIFICAR" || d.value > 0);
  }, [leads]);

  const opData = useMemo(() => {
    const counts: Record<OperationType, number> = { Compra: 0, Alquiler: 0, Venta: 0, Consulta: 0 };
    leads.forEach((l) => counts[l.operationType]++);
    return (Object.keys(counts) as OperationType[]).map((k) => ({ name: k, total: counts[k] }));
  }, [leads]);

  const statusData = useMemo(() => {
    const counts: Record<string, number> = {};
    leads.forEach((l) => (counts[l.status] = (counts[l.status] || 0) + 1));
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [leads]);

  const topLocations = useMemo(() => {
    const counts: Record<string, number> = {};
    leads.forEach((l) => (counts[l.location] = (counts[l.location] || 0) + 1));
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8);
  }, [leads]);

  const pendingCount = useMemo(() => leads.filter((l) => l.status === "Pendiente").length, [leads]);
  const hotCount = useMemo(() => leads.filter((l) => l.intent === "HOT").length, [leads]);
  const unassigned = useMemo(() => leads.filter((l) => !l.agent).length, [leads]);

  const Spinner = () => (
    <div className="flex h-full items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );

  return (
    <div className="admin-page space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Reportes y Analíticas</h2>
        <p className="text-sm text-muted-foreground">
          {loading ? "Cargando datos..." : `Análisis sobre ${leads.length} leads totales`}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total de Leads" value={leads.length} icon={<Users className="h-4 w-4" />} />
        <KpiCard
          title="Leads Pendientes"
          value={pendingCount}
          icon={<Clock className="h-4 w-4" />}
          accent="text-amber-600"
        />
        <KpiCard
          title="Prioridad alta"
          value={hotCount}
          icon={<Flame className="h-4 w-4" />}
          accent="text-red-600"
        />
        <KpiCard
          title="Sin Agente"
          value={unassigned}
          icon={<MapPin className="h-4 w-4" />}
          accent="text-blue-600"
        />
      </div>

      {/* Fila 1: prioridad + operación */}
      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribución por prioridad</CardTitle>
            <CardDescription>Alta · Media · Baja (según el score)</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {loading ? (
              <Spinner />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={intentData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label
                  >
                    {intentData.map((e) => (
                      <Cell key={e.key} fill={INTENT_COLORS[e.key]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Tipo de Operación</CardTitle>
            <CardDescription>Compra · Alquiler · Venta · Consulta general</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {loading ? (
              <Spinner />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={opData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis dataKey="name" fontSize={12} />
                  <YAxis fontSize={12} />
                  <Tooltip />
                  <Bar dataKey="total" fill="hsl(220 90% 56%)" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Fila 2: estado + ubicaciones */}
      <div className="grid items-start gap-4 grid-cols-1 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Estado de Leads</CardTitle>
            <CardDescription>Distribución por estado actual</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {loading ? (
              <Spinner />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={90}
                    label
                  >
                    {statusData.map((e) => (
                      <Cell key={e.name} fill={STATUS_COLORS[e.name] ?? "#94a3b8"} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Top Ubicaciones</CardTitle>
            <CardDescription>Zonas con mayor demanda</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-56 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ul className="space-y-2 mt-1">
                {topLocations.map(([loc, count], i) => {
                  const max = topLocations[0]?.[1] || 1;
                  return (
                    <li key={loc} className="space-y-1">
                      <div className="flex justify-between text-sm">
                        <span className="font-medium flex items-center gap-2">
                          <span className="text-xs text-muted-foreground tabular-nums w-5">
                            {i + 1}.
                          </span>
                          {loc}
                        </span>
                        <span className="text-muted-foreground tabular-nums">{count}</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full"
                          style={{ width: `${(count / max) * 100}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  icon,
  accent,
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  accent?: string;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium text-muted-foreground">{title}</CardTitle>
        <span className={accent ?? "text-muted-foreground"}>{icon}</span>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-bold tabular-nums">{value}</div>
      </CardContent>
    </Card>
  );
}
