import { LeadUpdatesNotice, NewLeadBadge } from "@/components/LeadSyncStatus";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Columns3,
  Inbox,
  Loader2,
  UserX,
  Zap,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { abierto, atrasado, haceCuanto, intentBadgeClass, PRIORIDAD_LABEL } from "@/lib/lead-ui";
import { useAllLeads } from "@/hooks/useAllLeads";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard · MarketFlow" },
      {
        name: "description",
        content: "Panel de administración de leads inmobiliarios MarketFlow.",
      },
    ],
  }),
  component: DashboardPage,
});

const DIAS_GRAFICO = 14;

// Paleta categórica validada (dataviz): azul = formulario web, aguamarina = WhatsApp.
const COLOR_CANAL = { web: "#2a78d6", whatsapp: "#1baf7a" } as const;

/** Fecha local "AAAA-MM-DD" (no UTC: un lead de las 22 h cuenta para ese día, no para el siguiente). */
function diaLocal(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function DashboardPage() {
  const { leads, loading } = useAllLeads();

  const datos = useMemo(() => {
    const hoy = new Date();
    const ayer = new Date(hoy);
    ayer.setDate(hoy.getDate() - 1);
    const porDia = new Map<string, { dia: string; web: number; whatsapp: number }>();
    for (let i = DIAS_GRAFICO - 1; i >= 0; i--) {
      const d = new Date(hoy);
      d.setDate(hoy.getDate() - i);
      porDia.set(diaLocal(d), {
        dia: d.toLocaleDateString("es-AR", { day: "2-digit", month: "2-digit" }),
        web: 0,
        whatsapp: 0,
      });
    }
    let hoyN = 0;
    let ayerN = 0;
    for (const l of leads) {
      const clave = diaLocal(new Date(l.createdAt));
      if (clave === diaLocal(hoy)) hoyN++;
      if (clave === diaLocal(ayer)) ayerN++;
      const fila = porDia.get(clave);
      if (fila) fila[l.channel === "whatsapp" ? "whatsapp" : "web"]++;
    }
    const serie = [...porDia.values()];
    const semana = serie.slice(-7);
    return {
      serie,
      hoy: hoyN,
      ayer: ayerN,
      semanaWeb: semana.reduce((s, d) => s + d.web, 0),
      semanaWa: semana.reduce((s, d) => s + d.whatsapp, 0),
      totalWeb: serie.reduce((s, d) => s + d.web, 0),
      totalWa: serie.reduce((s, d) => s + d.whatsapp, 0),
      atrasados: leads.filter(atrasado).length,
      sinAgente: leads.filter((l) => l.agentId == null && abierto(l)).length,
      recientes: [...leads].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    };
  }, [leads]);

  return (
    <div className="admin-page space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Resumen general</h2>
        <p className="text-sm text-muted-foreground">
          {loading
            ? "Cargando datos..."
            : `Cómo viene la entrada de consultas · ${leads.length} leads en total`}
        </p>
      </div>

      <LeadUpdatesNotice />

      {/* Números del día */}
      <div className="grid auto-rows-fr gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Entraron hoy"
          value={loading ? null : datos.hoy}
          detalle={`ayer: ${datos.ayer}`}
          icon={<Zap className="h-4 w-4" />}
        />
        <KpiCard
          title="Últimos 7 días"
          value={loading ? null : datos.semanaWeb + datos.semanaWa}
          detalle={`${datos.semanaWeb} por formulario · ${datos.semanaWa} por WhatsApp`}
          icon={<CalendarDays className="h-4 w-4" />}
        />
        <KpiCard
          title="Atrasados"
          value={loading ? null : datos.atrasados}
          detalle="sin contactar más de lo recomendado"
          icon={<AlertTriangle className="h-4 w-4" />}
          alerta
          to="/bandeja"
          search={{ cola: "atrasados" }}
        />
        <KpiCard
          title="Sin agente"
          value={loading ? null : datos.sinAgente}
          detalle="abiertos y sin responsable"
          icon={<UserX className="h-4 w-4" />}
          to="/leads"
          search={{ agente: "sin" }}
        />
      </div>

      <div className="grid items-stretch gap-4 grid-cols-1 xl:grid-cols-[minmax(0,1.7fr)_minmax(320px,1fr)]">
        {/* Entrada diaria por canal */}
        <Card className="flex h-[440px] min-w-0 flex-col sm:h-[460px]">
          <CardHeader className="min-h-24 shrink-0 border-b">
            <CardTitle className="text-base">Leads recibidos por día</CardTitle>
            <CardDescription>Últimos {DIAS_GRAFICO} días, por canal de entrada</CardDescription>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 p-4 sm:p-6">
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={datos.serie} barCategoryGap="25%">
                  <CartesianGrid vertical={false} className="stroke-border" />
                  <XAxis
                    dataKey="dia"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    fontSize={11}
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    width={28}
                  />
                  <Tooltip cursor={{ className: "fill-muted/60" }} />
                  <Legend
                    iconType="circle"
                    iconSize={8}
                    formatter={(v: string) => (
                      <span className="text-xs text-foreground">
                        {v} · {v === "Formulario web" ? datos.totalWeb : datos.totalWa}
                      </span>
                    )}
                  />
                  {/* 2 px de separación entre segmentos apilados (stroke del color de la tarjeta). */}
                  <Bar
                    dataKey="web"
                    name="Formulario web"
                    stackId="canal"
                    fill={COLOR_CANAL.web}
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                  <Bar
                    dataKey="whatsapp"
                    name="WhatsApp"
                    stackId="canal"
                    fill={COLOR_CANAL.whatsapp}
                    stroke="var(--card)"
                    strokeWidth={2}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Últimos leads */}
        <Card className="flex h-[440px] min-w-0 flex-col sm:h-[460px]">
          <CardHeader className="min-h-24 shrink-0 border-b">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">Últimos recibidos</CardTitle>
                <CardDescription>Tocá uno para ver el detalle</CardDescription>
              </div>
              <Button variant="ghost" size="sm" asChild>
                <Link to="/leads" className="flex items-center gap-1 text-sm">
                  Todos <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-y-auto p-3 sm:p-3">
            {loading ? (
              <div className="flex h-full items-center justify-center">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : datos.recientes.length === 0 ? (
              <p className="flex h-full items-center justify-center rounded-lg bg-muted/50 px-4 py-10 text-center text-sm text-muted-foreground">
                Todavía no recibiste consultas. Los nuevos leads aparecerán acá.
              </p>
            ) : (
              datos.recientes.map((l) => (
                <Link
                  key={l.id}
                  to="/leads/$id"
                  params={{ id: l.id }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-lg border-b border-border/60 px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-muted/60"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                    {l.name
                      .split(" ")
                      .map((parte) => parte[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase()}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex min-w-0 items-center gap-2">
                      <p className="truncate text-sm font-medium">{l.name}</p>
                      <NewLeadBadge id={l.id} />
                    </div>
                    <p className="truncate text-xs text-muted-foreground">
                      {l.channel === "whatsapp" ? "WhatsApp" : "Formulario"} ·{" "}
                      {haceCuanto(l.createdAt)}
                    </p>
                  </div>
                  <Badge
                    className={`${intentBadgeClass(l.intent)} shrink-0 px-1.5 py-0 text-[10px]`}
                  >
                    {PRIORIDAD_LABEL[l.intent]}
                  </Badge>
                </Link>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Accesos rápidos */}
      <div className="grid auto-rows-fr gap-4 grid-cols-1 lg:grid-cols-3">
        <QuickLink
          to="/bandeja"
          title="Mi bandeja"
          description="Lo que conviene atender primero"
          icon={<Inbox className="h-5 w-5" />}
        />
        <QuickLink
          to="/leads"
          title="Gestionar leads"
          description="Tabla o tablero por etapas, con filtros"
          icon={<Columns3 className="h-5 w-5" />}
        />
        <QuickLink
          to="/reportes"
          title="Reportes"
          description="Intención, operaciones, estados y zonas"
          icon={<BarChart3 className="h-5 w-5" />}
        />
      </div>
    </div>
  );
}

function KpiCard({
  title,
  value,
  detalle,
  icon,
  alerta,
  to,
  search,
}: {
  title: string;
  value: number | null;
  detalle: string;
  icon: React.ReactNode;
  alerta?: boolean;
  to?: "/bandeja" | "/leads";
  search?: { agente?: string; cola?: string };
}) {
  const resaltar = alerta && value != null && value > 0;
  const tarjeta = (
    <Card
      className={`grid h-full min-h-40 grid-rows-[auto_1fr_auto] gap-3 p-5 ${to ? "transition-colors hover:border-primary/40" : ""} ${resaltar ? "border-red-200 bg-red-50/60 dark:border-red-900 dark:bg-red-950/30" : ""}`}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold">{title}</p>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${resaltar ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300" : "bg-primary/10 text-primary"}`}
        >
          {icon}
        </span>
      </div>
      <div
        className={`self-end text-4xl font-bold leading-none tracking-tight tabular-nums ${resaltar ? "text-red-700 dark:text-red-400" : ""}`}
        aria-label={value == null ? "Cargando" : undefined}
      >
        {value == null ? "—" : value.toLocaleString("es-AR")}
      </div>
      <div className="flex min-h-8 items-end justify-between gap-2">
        <p className="text-xs leading-relaxed text-muted-foreground">
          {value == null ? "Cargando datos..." : detalle}
        </p>
        {to && <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground" />}
      </div>
    </Card>
  );
  return to ? (
    <Link to={to} search={search} className="block h-full rounded-xl">
      {tarjeta}
    </Link>
  ) : (
    tarjeta
  );
}

function QuickLink({
  to,
  title,
  description,
  icon,
}: {
  to: "/bandeja" | "/leads" | "/reportes";
  title: string;
  description: string;
  icon: React.ReactNode;
}) {
  return (
    <Link to={to} className="block h-full rounded-xl">
      <Card className="h-full hover:border-primary/30 hover:bg-muted/50 transition-colors cursor-pointer">
        <CardHeader className="flex h-full min-h-24 flex-row items-center gap-3 space-y-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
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
