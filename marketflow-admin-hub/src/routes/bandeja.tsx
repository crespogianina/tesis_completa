import { LeadUpdatesNotice } from "@/components/LeadSyncStatus";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  Inbox,
  Loader2,
  MessagesSquare,
  RefreshCw,
  Search,
  UserPlus,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LeadListItem } from "@/components/LeadListItem";
import type { Lead } from "@/lib/leads-data";
import { abierto, atrasado, enCurso, sinContactar } from "@/lib/lead-ui";
import { coincideBusqueda, ordenDeTrabajo } from "@/lib/lead-list";
import { assignLead } from "@/lib/api-leads";
import { useAllLeads } from "@/hooks/useAllLeads";
import { SesionVencidaError, useSesion } from "@/lib/auth";

export const Route = createFileRoute("/bandeja")({
  validateSearch: (search: Record<string, unknown>): { cola?: string } =>
    typeof search.cola === "string" &&
    ["disponibles", "pendientes", "atrasados", "curso"].includes(search.cola)
      ? { cola: search.cola }
      : {},
  head: () => ({ meta: [{ title: "Mi bandeja · MarketFlow" }] }),
  component: BandejaPage,
});
const PAGE_SIZE = 10;

function BandejaPage() {
  const { leads, setLeads, loading, refreshing, reload } = useAllLeads();
  const { sesion } = useSesion();
  const usuario = sesion?.usuario;
  const esAdmin = usuario?.rol === "admin";
  const { cola } = Route.useSearch();
  const [tomando, setTomando] = useState<string | null>(null);
  const [categoria, setCategoria] = useState(cola ?? (esAdmin ? "disponibles" : "pendientes"));
  const [busqueda, setBusqueda] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    setCategoria(cola ?? (esAdmin ? "disponibles" : "pendientes"));
    setPage(1);
    setBusqueda("");
  }, [cola, esAdmin]);
  const listas = useMemo(() => {
    const mios = leads.filter((l) => l.agentId != null && l.agentId === usuario?.id);
    return {
      pendientes: mios.filter(sinContactar).sort(ordenDeTrabajo),
      curso: mios.filter(enCurso).sort(ordenDeTrabajo),
      disponibles: leads.filter((l) => l.agentId == null && abierto(l)).sort(ordenDeTrabajo),
      atrasados: leads
        .filter((l) => atrasado(l) && (esAdmin || l.agentId === usuario?.id))
        .sort(ordenDeTrabajo),
    };
  }, [leads, usuario, esAdmin]);
  const categorias = [
    {
      key: "disponibles",
      titulo: esAdmin ? "Sin asignar" : "Disponibles",
      detalle: esAdmin ? "Esperan un responsable" : "Leads que podés tomar",
      icon: UserPlus,
      color: "text-violet-700 dark:text-violet-300",
      ayuda: esAdmin
        ? "Abrí una ficha para asignar el lead a un agente."
        : "Tomá un lead cuando tengas disponibilidad para atenderlo.",
      vacio: "No hay leads sin asignar.",
    },
    {
      key: "atrasados",
      titulo: esAdmin ? "Atrasados del equipo" : "Mis atrasados",
      detalle: esAdmin ? "Asignados y sin asignar" : "Necesitan tu atención",
      icon: AlertTriangle,
      color: "text-red-700 dark:text-red-400",
      ayuda: esAdmin
        ? "Todas las consultas del equipo que superaron el tiempo recomendado, incluidas las que no tienen responsable."
        : "Tus consultas pendientes que superaron el tiempo recomendado de contacto.",
      vacio: "No hay contactos atrasados en esta categoría.",
    },
    {
      key: "pendientes",
      titulo: "Mis pendientes",
      detalle: "Todavía sin contactar",
      icon: Inbox,
      color: "text-primary",
      ayuda:
        "Tus leads sin contactar: primero los atrasados, luego la prioridad y el tiempo de espera.",
      vacio: "No tenés leads pendientes de primer contacto.",
    },
    {
      key: "curso",
      titulo: "Mis conversaciones",
      detalle: "Contactados o en negociación",
      icon: MessagesSquare,
      color: "text-emerald-700 dark:text-emerald-300",
      ayuda: "Clientes asignados a vos con los que ya comenzaste la gestión comercial.",
      vacio: "Todavía no tenés conversaciones en curso.",
    },
  ];
  const ordenadas = esAdmin
    ? categorias
    : [categorias[2], categorias[1], categorias[3], categorias[0]];
  const seleccionada = categorias.find((c) => c.key === categoria) ?? ordenadas[0];
  const lista = listas[seleccionada.key as keyof typeof listas];
  const filtrados = lista.filter((l) => coincideBusqueda(l, busqueda));
  const paginas = Math.max(1, Math.ceil(filtrados.length / PAGE_SIZE));
  const pagina = Math.min(page, paginas);
  const visibles = filtrados.slice((pagina - 1) * PAGE_SIZE, pagina * PAGE_SIZE);

  function handleChanged(leadId: string, cambios: Partial<Lead>) {
    setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, ...cambios } : l)));
  }
  async function tomar(lead: Lead) {
    if (!usuario) return;
    setTomando(lead.id);
    try {
      await assignLead(lead.id, usuario.id);
      handleChanged(lead.id, { agent: usuario.nombre, agentId: usuario.id });
      toast.success(`Tomaste el lead de ${lead.name}.`);
    } catch (err) {
      if (!(err instanceof SesionVencidaError))
        toast.error(err instanceof Error ? err.message : "No se pudo tomar el lead.");
    } finally {
      setTomando(null);
    }
  }

  return (
    <div className="admin-page space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Mi bandeja</h2>
          <p className="text-sm text-muted-foreground">
            Hola{usuario ? `, ${usuario.nombre.split(" ")[0]}` : ""}.{" "}
            {esAdmin
              ? "Organizá la atención del equipo y tus consultas."
              : "Tus consultas y próximos contactos, en un solo lugar."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to="/leads">Ver todos los leads</Link>
          </Button>
          <Button variant="outline" size="sm" onClick={() => void reload()} disabled={refreshing}>
            <RefreshCw className={`mr-1.5 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Actualizar
          </Button>
        </div>
      </div>
      <LeadUpdatesNotice />
      <div
        role="group"
        aria-label="Categorías de trabajo"
        className="grid auto-rows-fr grid-cols-2 gap-3 xl:grid-cols-4"
      >
        {ordenadas.map((c) => (
          <button
            key={c.key}
            type="button"
            aria-pressed={categoria === c.key}
            onClick={() => {
              setCategoria(c.key);
              setBusqueda("");
              setPage(1);
            }}
            className={`grid min-h-36 grid-rows-[auto_1fr_auto] gap-2 rounded-xl border p-4 text-left shadow-sm transition-colors sm:p-5 ${categoria === c.key ? "border-primary bg-primary/5 ring-1 ring-primary/20" : "bg-card hover:border-primary/40"}`}
          >
            <span className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold">{c.titulo}</span>
              <c.icon className={`h-4 w-4 shrink-0 ${c.color}`} />
            </span>
            <span className={`self-end text-3xl font-bold leading-none tabular-nums ${c.color}`}>
              {loading ? "—" : listas[c.key as keyof typeof listas].length}
            </span>
            <span className="text-xs leading-relaxed text-muted-foreground">{c.detalle}</span>
          </button>
        ))}
      </div>
      <Card>
        <CardHeader className="gap-4 border-b">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <CardTitle className="text-lg">{seleccionada.titulo}</CardTitle>
              <CardDescription className="mt-1">{seleccionada.ayuda}</CardDescription>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {loading ? "Cargando..." : `${filtrados.length} consultas`}
            </span>
          </div>
          <div className="relative w-full sm:max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              aria-label="Buscar en esta categoría"
              placeholder="Buscar cliente, teléfono, email o zona"
              className="bg-card pl-9"
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </CardHeader>
        <CardContent className="p-0 sm:p-0">
          <div className="hidden grid-cols-[1.2fr_1fr_0.8fr_40px] gap-3 border-b bg-muted/30 px-5 py-3 text-xs font-semibold text-muted-foreground md:grid">
            <span>Cliente y contacto</span>
            <span>Búsqueda y responsable</span>
            <span className="text-right">Prioridad y estado</span>
            <span />
          </div>
          {loading ? (
            <div className="flex min-h-64 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              Cargando consultas...
            </div>
          ) : visibles.length === 0 ? (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 p-6 text-center">
              <seleccionada.icon className={`h-8 w-8 ${seleccionada.color}`} />
              <p className="font-semibold">
                {busqueda ? "No encontramos coincidencias" : seleccionada.vacio}
              </p>
              {busqueda && (
                <Button size="sm" variant="outline" onClick={() => setBusqueda("")}>
                  Limpiar búsqueda
                </Button>
              )}
            </div>
          ) : (
            visibles.map((l) => (
              <LeadListItem
                key={l.id}
                lead={l}
                accion={
                  !esAdmin && categoria === "disponibles" ? (
                    <Button size="sm" onClick={() => tomar(l)} disabled={tomando !== null}>
                      {tomando === l.id ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Tomar lead"
                      )}
                    </Button>
                  ) : undefined
                }
              />
            ))
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-4 sm:px-5">
            <p className="text-xs text-muted-foreground" role="status">
              {loading
                ? "Cargando..."
                : `${filtrados.length ? (pagina - 1) * PAGE_SIZE + 1 : 0}–${Math.min(pagina * PAGE_SIZE, filtrados.length)} de ${filtrados.length} consultas`}
            </p>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={pagina <= 1 || loading}
                onClick={() => setPage(pagina - 1)}
              >
                Anterior
              </Button>
              <span className="text-xs tabular-nums text-muted-foreground">
                {pagina} / {paginas}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={pagina >= paginas || loading}
                onClick={() => setPage(pagina + 1)}
              >
                Siguiente
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Contacto atrasado: más de 1 h sin contactar para prioridad alta, 24 h para media o sin
        clasificar y 72 h para baja. Las categorías pueden compartir consultas.
      </p>
    </div>
  );
}
