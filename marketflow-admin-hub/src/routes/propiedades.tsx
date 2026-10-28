import { usePanelSync } from "@/hooks/useLeadSync";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  Building2,
  Camera,
  Car,
  Home,
  Loader2,
  LandPlot,
  Store,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Star,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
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
import { PropiedadForm } from "@/components/PropiedadForm";
import {
  caracteristicas,
  ESTADOS_PROPIEDAD,
  fetchPropiedades,
  fotoUrl,
  OPERACION_PROPIEDAD,
  precioTexto,
  TIPOS_PROPIEDAD,
  zonaTexto,
  type Propiedad,
} from "@/lib/api-propiedades";
import { SesionVencidaError, useSesion } from "@/lib/auth";

export const Route = createFileRoute("/propiedades")({
  head: () => ({
    meta: [{ title: "Propiedades · MarketFlow" }],
  }),
  component: PropiedadesPage,
});

const sinTildes = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

function PropiedadesPage() {
  const { sesion } = useSesion();
  const esAdmin = sesion?.usuario.rol === "admin";
  const [propiedades, setPropiedades] = useState<Propiedad[]>([]);
  const [cargando, setCargando] = useState(true);
  const [busqueda, setBusqueda] = useState("");
  const [operacion, setOperacion] = useState("all");
  const [tipo, setTipo] = useState("all");
  const [estado, setEstado] = useState("disponible");
  const [editando, setEditando] = useState<Propiedad | null>(null);
  const [formAbierto, setFormAbierto] = useState(false);

  async function cargar() {
    setCargando(true);
    try {
      setPropiedades(await fetchPropiedades());
    } catch (err) {
      if (!(err instanceof SesionVencidaError))
        toast.error(err instanceof Error ? err.message : "No se pudo cargar el catálogo.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    cargar();
  }, []);

  usePanelSync(
    async () => {
      setPropiedades(await fetchPropiedades());
    },
    { resources: ["propiedades"] },
  );

  const filtradas = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return propiedades.filter(
      (p) =>
        (!q ||
          sinTildes(
            `${p.titulo} ${p.zona ?? ""} ${p.direccion ?? ""} ${p.descripcion_corta ?? ""}`,
          ).includes(q)) &&
        (operacion === "all" || p.tipo_operacion === operacion) &&
        (tipo === "all" || p.tipo_propiedad === tipo) &&
        (estado === "all" || p.estado === estado),
    );
  }, [propiedades, busqueda, operacion, tipo, estado]);

  function abrirForm(p: Propiedad | null) {
    setEditando(p);
    setFormAbierto(true);
  }

  return (
    <div className="admin-page space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Propiedades</h2>
          <p className="text-sm text-muted-foreground">
            {cargando
              ? "Cargando..."
              : `${propiedades.filter((p) => p.estado === "disponible").length} disponibles de ${propiedades.length} en el catálogo`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={cargar} disabled={cargando}>
            <RefreshCw className="h-3.5 w-3.5 mr-1" /> Actualizar
          </Button>
          {esAdmin && (
            <Button size="sm" onClick={() => abrirForm(null)}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Nueva propiedad
            </Button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-3 rounded-xl border bg-card p-4">
        <div className="relative min-w-0 w-full sm:w-auto sm:flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            placeholder="Buscar título, zona o dirección"
            aria-label="Buscar propiedades"
            className="w-full pl-8"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
        </div>
        <Select value={operacion} onValueChange={setOperacion}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Venta y alquiler</SelectItem>
            <SelectItem value="compra">En venta</SelectItem>
            <SelectItem value="alquiler">En alquiler</SelectItem>
          </SelectContent>
        </Select>
        <Select value={tipo} onValueChange={setTipo}>
          <SelectTrigger className="w-[160px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todo tipo</SelectItem>
            {TIPOS_PROPIEDAD.map((t) => (
              <SelectItem key={t} value={t} className="capitalize">
                {t}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={estado} onValueChange={setEstado}>
          <SelectTrigger className="w-[150px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todo estado</SelectItem>
            {ESTADOS_PROPIEDAD.map((e) => (
              <SelectItem key={e.value} value={e.value}>
                {e.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {cargando ? (
        <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" /> Cargando catálogo...
        </div>
      ) : filtradas.length === 0 ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          No hay propiedades con estos filtros.
        </p>
      ) : (
        <div className="grid items-stretch gap-5 md:grid-cols-2 2xl:grid-cols-3">
          {filtradas.map((p) => {
            const est = ESTADOS_PROPIEDAD.find((e) => e.value === p.estado);
            return (
              <Card
                key={p.id}
                className={`relative flex flex-col overflow-hidden transition-shadow hover:shadow-md ${
                  p.estado === "disponible" ? "" : "opacity-75"
                }`}
              >
                <div className="relative aspect-[16/10] bg-muted">
                  {p.fotos[0] ? (
                    <img
                      src={fotoUrl(p.fotos[0])}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <SinFoto p={p} />
                  )}
                  {p.fotos.length > 1 && (
                    <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded bg-black/60 px-1.5 py-0.5 text-xs text-white">
                      <Camera className="h-3 w-3" /> {p.fotos.length}
                    </span>
                  )}
                </div>
                <CardContent className="flex flex-1 flex-col gap-2 p-4 sm:p-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge className={`border-transparent ${est?.clase ?? ""}`}>
                      {est?.label ?? p.estado}
                    </Badge>
                    <Badge variant="outline">{OPERACION_PROPIEDAD[p.tipo_operacion]}</Badge>
                    <Badge variant="outline" className="capitalize">
                      {p.tipo_propiedad}
                    </Badge>
                    {p.destacada && (
                      <span className="ml-auto flex items-center gap-1 text-xs text-amber-600">
                        <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> Destacada
                      </span>
                    )}
                  </div>
                  {/* El link cubre toda la tarjeta (after:inset-0): un clic en cualquier parte abre el detalle. */}
                  <Link
                    to="/propiedades/$id"
                    params={{ id: String(p.id) }}
                    className="font-semibold leading-tight after:absolute after:inset-0 hover:underline"
                  >
                    {p.titulo}
                  </Link>
                  <p className="flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {zonaTexto(p.zona)}
                    {p.direccion && ` · ${p.direccion}`}
                  </p>
                  {caracteristicas(p) && <p className="text-sm">{caracteristicas(p)}</p>}
                  {p.descripcion_corta && (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {p.descripcion_corta}
                    </p>
                  )}
                  <div className="mt-auto flex flex-wrap items-end justify-between gap-3 border-t pt-4">
                    <div>
                      <p className="text-lg font-bold tabular-nums">{precioTexto(p)}</p>
                      {p.expensas != null && (
                        <p className="text-xs text-muted-foreground">
                          + expensas {p.moneda} {p.expensas.toLocaleString("es-AR")}
                        </p>
                      )}
                    </div>
                    {esAdmin && (
                      // relative z-10: por encima del link que cubre la tarjeta.
                      <Button
                        size="sm"
                        variant="outline"
                        className="relative z-10"
                        onClick={() => abrirForm(p)}
                      >
                        <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {esAdmin && (
        <PropiedadForm
          open={formAbierto}
          onOpenChange={setFormAbierto}
          propiedad={editando}
          onGuardada={(p) => {
            setPropiedades((prev) =>
              prev.some((x) => x.id === p.id)
                ? prev.map((x) => (x.id === p.id ? p : x))
                : [p, ...prev],
            );
            setEditando(p);
          }}
          onFotos={(id, fotos) => {
            setPropiedades((prev) => prev.map((p) => (p.id === id ? { ...p, fotos } : p)));
            setEditando((prev) => (prev?.id === id ? { ...prev, fotos } : prev));
          }}
        />
      )}
    </div>
  );
}

const ICONO_TIPO = {
  departamento: Building2,
  casa: Home,
  local: Store,
  terreno: LandPlot,
  cochera: Car,
  otro: Building2,
} as const;

/** Mientras no tenga fotos: color según la operación e ícono del tipo, en vez de un recuadro vacío. */
function SinFoto({ p }: { p: Propiedad }) {
  const Icono = ICONO_TIPO[p.tipo_propiedad] ?? Building2;
  const fondo =
    p.tipo_operacion === "alquiler"
      ? "from-sky-50 to-sky-100 text-sky-700/70 dark:from-sky-950/40 dark:to-sky-900/30 dark:text-sky-300/60"
      : "from-emerald-50 to-emerald-100 text-emerald-700/70 dark:from-emerald-950/40 dark:to-emerald-900/30 dark:text-emerald-300/60";
  return (
    <div
      className={`flex h-full flex-col items-center justify-center gap-2 bg-gradient-to-br ${fondo}`}
    >
      <Icono className="h-12 w-12" strokeWidth={1.25} />
      <span className="text-xs">Sin fotos todavía</span>
    </div>
  );
}
