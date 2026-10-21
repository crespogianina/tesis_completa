import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { Users, Clock, Flame, MapPin, ArrowRight, Loader2 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { type Intent } from "@/lib/leads-data";
import { intentBadgeClass } from "@/lib/lead-ui";
import { useAllLeads } from "@/hooks/useAllLeads";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard · MarketFlow" },
      { name: "description", content: "Panel de administración de leads inmobiliarios MarketFlow." },
    ],
  }),
  component: DashboardPage,
});

const INTENT_COLORS: Record<Intent, string> = {
  HOT: "#ef4444",
  WARM: "#facc15",
  COLD: "#22c55e",
  "SIN CLASIFICAR": "#94a3b8",
};

function DashboardPage() {
  const { leads, loading } = useAllLeads();

  const intentData = useMemo(() => {
    const counts: Record<Intent, number> = { HOT: 0, WARM: 0, COLD: 0, "SIN CLASIFICAR": 0 };
    leads.forEach((l) => counts[l.intent]++);
    return (Object.keys(counts) as Intent[])
      .map((k) => ({ name: k, value: counts[k] }))
      .filter((d) => d.name !== "SIN CLASIFICAR" || d.value > 0);
  }, [leads]);

  const pendingCount = useMemo(() => leads.filter((l) => l.status === "Pendiente").length, [leads]);
  const hotCount = useMemo(() => leads.filter((l) => l.intent === "HOT").length, [leads]);
  const unassigned = useMemo(() => leads.filter((l) => !l.agent).length, [leads]);

  const recentLeads = useMemo(
    () =>
      [...leads]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [leads],
  );

  return (
    <div className="p-6 space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Resumen general</h2>
        <p className="text-sm text-muted-foreground">
          {loading ? "Cargando datos..." : `Vista rápida · ${leads.length} leads en total`}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard title="Total de Leads" value={leads.length} icon={<Users className="h-4 w-4" />} />
        <KpiCard title="Pendientes" value={pendingCount} icon={<Clock className="h-4 w-4" />} accent="text-amber-600" />
        <KpiCard title="Leads HOT" value={hotCount} icon={<Flame className="h-4 w-4" />} accent="text-red-600" />
        <KpiCard title="Sin Agente" value={unassigned} icon={<MapPin className="h-4 w-4" />} accent="text-blue-600" />
      </div>

      {/* Chart + últimos leads */}
      <div className="grid gap-4 grid-cols-1 lg:grid-cols-3">
        {/* Pie chart intención */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Distribución de Intención</CardTitle>
            <CardDescription>HOT · WARM · COLD</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={intentData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                    {intentData.map((e) => (
                      <Cell key={e.name} fill={INTENT_COLORS[e.name as Intent]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Últimos 5 leads */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Últimos Leads Recibidos</CardTitle>
                <CardDescription>Los 5 más recientes</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/leads" className="flex items-center gap-1 text-sm">
                  Ver todos <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="flex h-48 items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>Intención</TableHead>
                    <TableHead>Ubicación</TableHead>
                    <TableHead>Estado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentLeads.map((lead) => (
                    <TableRow key={lead.id}>
                      <TableCell className="font-medium">{lead.name}</TableCell>
                      <TableCell>
                        <Badge className={intentBadgeClass(lead.intent)}>{lead.intent}</Badge>
                      </TableCell>
                      <TableCell>{lead.location}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{lead.status}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Accesos rápidos */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2">
        <QuickLink
          to="/leads"
          title="Gestionar Leads"
          description="Ver tabla completa, filtrar y asignar agentes"
          icon={<Users className="h-5 w-5" />}
        />
        <QuickLink
          to="/reportes"
          title="Ver Reportes"
          description="Análisis detallado de intención, operaciones y ubicaciones"
          icon={<Flame className="h-5 w-5" />}
        />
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

function QuickLink({
  to,
  title,
  description,
  icon,
}: {
  to: string;
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    <Link to={to as any}>
      <Card className="hover:bg-muted/50 transition-colors cursor-pointer">
        <CardHeader className="flex flex-row items-center gap-3 space-y-0">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-primary/10 text-primary">
            {icon}
          </div>
          <div>
            <CardTitle className="text-sm font-semibold">{title}</CardTitle>
            <CardDescription className="text-xs">{description}</CardDescription>
          </div>
          <ArrowRight className="h-4 w-4 ml-auto text-muted-foreground" />
        </CardHeader>
      </Card>
    </Link>
  );
}
