import { usePanelSync } from "@/hooks/useLeadSync";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Building2,
  CalendarClock,
  Car,
  Check,
  Copy,
  DoorOpen,
  ExternalLink,
  Loader2,
  Mail,
  MapPin,
  Maximize,
  MessageCircle,
  Pencil,
  Phone,
  Ruler,
  Star,
} from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PropiedadForm } from "@/components/PropiedadForm";
import { EnviarFotos } from "@/components/propiedad/EnviarFotos";
import { Galeria } from "@/components/propiedad/Galeria";
import { Mapa } from "@/components/propiedad/Mapa";
import {
  antiguedadTexto,
  ESTADOS_PROPIEDAD,
  fetchPropiedad,
  linkMapa,
  OPERACION_PROPIEDAD,
  pisoTexto,
  precioTexto,
  textoPropiedad,
  zonaTexto,
  type Propiedad,
} from "@/lib/api-propiedades";
import { linkWhatsApp } from "@/lib/lead-ui";
import { SesionVencidaError, useSesion } from "@/lib/auth";

export const Route = createFileRoute("/propiedades_/$id")({
  head: () => ({
    meta: [{ title: "Propiedad · MarketFlow" }],
  }),
  component: DetallePropiedad,
});

function DetallePropiedad() {
  const { id } = Route.useParams();
  const { sesion } = useSesion();
  const esAdmin = sesion?.usuario.rol === "admin";
  const [p, setP] = useState<Propiedad | null>(null);
  const [estado, setEstado] = useState<"cargando" | "ok" | "no_existe" | "error">("cargando");
  const [editar, setEditar] = useState(false);

  usePanelSync(
    async () => {
      const propiedad = await fetchPropiedad(Number(id));
      setP(propiedad);
      setEstado(propiedad ? "ok" : "no_existe");
    },
    { resources: ["propiedades"], propertyId: id },
  );

  const cargar = useCallback(async () => {
    try {
      const r = await fetchPropiedad(Number(id));
      setP(r);
      setEstado(r ? "ok" : "no_existe");
    } catch (err) {
      if (!(err instanceof SesionVencidaError)) setEstado("error");
    }
  }, [id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (estado === "cargando")
    return (
      <div className="admin-page flex items-center justify-center gap-2 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" /> Cargando propiedad...
      </div>
    );
  if (!p)
    return (
      <div className="admin-page space-y-3">
        <Volver />
        <p className="text-muted-foreground">
          {estado === "no_existe"
            ? "Esta propiedad no existe (puede que la hayan borrado)."
            : "No se pudo cargar la propiedad. Probá de nuevo en un momento."}
        </p>
      </div>
    );

  const est = ESTADOS_PROPIEDAD.find((e) => e.value === p.estado);
  const mapa = linkMapa(p);

  return (
    <div className="admin-page space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1.5">
          <Volver />
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge className={`border-transparent ${est?.clase ?? ""}`}>
              {est?.label ?? p.estado}
            </Badge>
            <Badge variant="outline">{OPERACION_PROPIEDAD[p.tipo_operacion]}</Badge>
            <Badge variant="outline" className="capitalize">
              {p.tipo_propiedad}
            </Badge>
            {p.destacada && (
              <span className="flex items-center gap-1 text-xs text-amber-600">
                <Star className="h-3 w-3 fill-amber-400 text-amber-400" /> Destacada
              </span>
            )}
          </div>
          <h2 className="text-2xl font-bold tracking-tight">{p.titulo}</h2>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="h-4 w-4 shrink-0" />
            {[p.direccion, zonaTexto(p.zona), p.ciudad, p.provincia].filter(Boolean).join(", ")}
          </p>
        </div>
        {esAdmin && (
          <Button variant="outline" onClick={() => setEditar(true)}>
            <Pencil className="mr-1.5 h-4 w-4" /> Editar
          </Button>
        )}
      </div>

      <div className="grid items-start gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4">
          <Galeria fotos={p.fotos} titulo={p.titulo} />
          <DatosClave p={p} />
          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
              <CardTitle className="text-base">Ubicación</CardTitle>
              {mapa && (
                <Button variant="ghost" size="sm" asChild>
                  <a href={mapa} target="_blank" rel="noreferrer">
                    Abrir en Google Maps <ExternalLink className="ml-1 h-3 w-3" />
                  </a>
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {p.latitud != null && p.longitud != null ? (
                <Mapa lat={p.latitud} lng={p.longitud} className="h-52" />
              ) : (
                <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                  Todavía no se marcó en el mapa.
                  {esAdmin && " Editá la propiedad para ubicarla."}
                </p>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base text-primary">Descripción</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm leading-7">
              {p.descripcion_corta && <p className="font-medium">{p.descripcion_corta}</p>}
              {p.descripcion_larga ? (
                <p className="whitespace-pre-line text-muted-foreground">{p.descripcion_larga}</p>
              ) : (
                !p.descripcion_corta && (
                  <p className="text-muted-foreground">Sin descripción cargada.</p>
                )
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Características</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid gap-x-6 gap-y-2 text-sm">
                <Dato k="Operación" v={OPERACION_PROPIEDAD[p.tipo_operacion]} />
                <Dato k="Tipo" v={p.tipo_propiedad} capitalizar />
                <Dato k="Disposición" v={p.disposicion} capitalizar />
                <Dato k="Orientación" v={p.orientacion} capitalizar />
                <Dato k="Apto crédito" v={siNo(p.apto_credito)} />
                <Dato k="Acepta mascotas" v={siNo(p.acepta_mascotas)} />
                <Dato k="Cochera" v={p.cochera ? "Sí" : "No"} />
              </dl>
              {p.amenities.length > 0 && (
                <div>
                  <p className="mb-1.5 text-xs font-medium text-muted-foreground">Comodidades</p>
                  <div className="flex flex-wrap gap-1.5">
                    {p.amenities.map((a) => (
                      <Badge key={a} variant="secondary" className="gap-1 font-normal capitalize">
                        <Check className="h-3 w-3 text-emerald-600" /> {a}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <div className="min-w-0 space-y-4">
          <Card className="border-primary/25 bg-primary/5">
            <CardContent className="space-y-1 p-5 sm:p-5">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">
                {p.tipo_operacion === "alquiler" ? "Alquiler mensual" : "Precio de venta"}
              </p>
              <p className="break-words text-3xl font-bold tracking-tight text-primary tabular-nums">
                {precioTexto(p)}
              </p>
              {p.expensas != null && (
                <p className="text-sm text-muted-foreground">
                  + expensas {p.moneda} {p.expensas.toLocaleString("es-AR")}
                </p>
              )}
              {p.tipo_operacion === "alquiler" && p.precio != null && p.expensas != null && (
                <p className="pt-1 text-sm">
                  Total por mes:{" "}
                  <b className="tabular-nums">
                    {p.moneda} {(p.precio + p.expensas).toLocaleString("es-AR")}
                  </b>
                </p>
              )}
              {p.superficie_m2 && p.precio && p.tipo_operacion === "compra" ? (
                <p className="text-xs text-muted-foreground">
                  {p.moneda} {Math.round(p.precio / p.superficie_m2).toLocaleString("es-AR")} por m²
                  cubierto
                </p>
              ) : null}
            </CardContent>
          </Card>
          {(p.agente_nombre || p.agente_telefono || p.agente_email) && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Agente de la propiedad</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                {p.agente_nombre && <p className="font-medium">{p.agente_nombre}</p>}
                <div className="flex flex-wrap gap-2">
                  {p.agente_telefono && (
                    <>
                      <Button size="sm" variant="outline" asChild>
                        <a href={`tel:${p.agente_telefono}`}>
                          <Phone className="mr-1 h-3.5 w-3.5" /> {p.agente_telefono}
                        </a>
                      </Button>
                      <Button size="sm" variant="outline" asChild>
                        <a
                          href={`https://wa.me/${linkWhatsApp(p.agente_telefono)}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <MessageCircle className="mr-1 h-3.5 w-3.5" /> WhatsApp
                        </a>
                      </Button>
                    </>
                  )}
                  {p.agente_email && (
                    <Button size="sm" variant="outline" asChild>
                      <a href={`mailto:${p.agente_email}`}>
                        <Mail className="mr-1 h-3.5 w-3.5" /> Email
                      </a>
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
          <ParaElCliente p={p} />
          {p.url_ficha && (
            <p className="text-xs text-muted-foreground">
              Publicación externa:{" "}
              <a
                href={p.url_ficha}
                target="_blank"
                rel="noreferrer"
                className="break-all underline underline-offset-2"
              >
                {p.url_ficha}
              </a>
            </p>
          )}
        </div>
      </div>

      {esAdmin && (
        <PropiedadForm
          open={editar}
          onOpenChange={setEditar}
          propiedad={p}
          onGuardada={(n) => setP((prev) => ({ ...n, fotos: prev?.fotos ?? [] }))}
          onFotos={(_, fotos) => setP((prev) => (prev ? { ...prev, fotos } : prev))}
        />
      )}
    </div>
  );
}

function Volver() {
  return (
    <Link
      to="/propiedades"
      className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
    >
      <ArrowLeft className="h-4 w-4" /> Propiedades
    </Link>
  );
}

const siNo = (v: boolean | null) => (v == null ? null : v ? "Sí" : "No");

function Dato({ k, v, capitalizar }: { k: string; v: string | null; capitalizar?: boolean }) {
  if (!v) return null;
  return (
    <div className="flex justify-between gap-3 border-b border-dashed pb-1.5">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className={`font-medium ${capitalizar ? "capitalize" : ""}`}>{v}</dd>
    </div>
  );
}

/** Los números que el cliente mira primero, como en los portales: superficie, ambientes, baños... */
function DatosClave({ p }: { p: Propiedad }) {
  const datos = [
    p.superficie_total != null && {
      icono: Maximize,
      valor: `${p.superficie_total} m²`,
      label: "Totales",
    },
    p.superficie_m2 != null && { icono: Ruler, valor: `${p.superficie_m2} m²`, label: "Cubiertos" },
    p.ambientes != null && { icono: DoorOpen, valor: p.ambientes, label: "Ambientes" },
    p.dormitorios != null && { icono: BedDouble, valor: p.dormitorios, label: "Dormitorios" },
    p.banos != null && { icono: Bath, valor: p.banos, label: p.banos === 1 ? "Baño" : "Baños" },
    p.cochera && { icono: Car, valor: "Sí", label: "Cochera" },
    p.antiguedad_anios != null && {
      icono: CalendarClock,
      valor: antiguedadTexto(p.antiguedad_anios),
      label: "Antigüedad",
    },
    p.piso != null &&
      p.tipo_propiedad === "departamento" && {
        icono: Building2,
        valor: pisoTexto(p.piso),
        label: "Ubicación",
      },
  ].filter(Boolean) as { icono: typeof Ruler; valor: string | number; label: string }[];

  if (!datos.length) return null;
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-2">
      {datos.map(({ icono: Icono, valor, label }) => (
        <div
          key={label}
          className="flex min-w-0 items-center gap-2.5 rounded-lg border border-primary/10 bg-card p-3"
        >
          <Icono className="h-5 w-5 shrink-0 text-primary" />
          <div className="min-w-0">
            <p className="break-words text-base font-bold leading-tight">{valor}</p>
            <p className="text-xs text-muted-foreground">{label}</p>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Todo lo que el agente necesita para mandarle esta propiedad a un cliente. */
function ParaElCliente({ p }: { p: Propiedad }) {
  const texto = textoPropiedad(p);
  const [copiado, setCopiado] = useState(false);
  return (
    <Card className="border-violet-200 dark:border-violet-900">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">Mandársela a un cliente</CardTitle>
        <CardDescription>Texto listo para pegar, fotos y ubicación.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <details className="rounded-lg border bg-muted/30 p-3">
            <summary className="cursor-pointer text-sm font-medium text-primary">
              Ver texto para compartir
            </summary>
            <pre className="mt-3 whitespace-pre-wrap break-words font-sans text-xs leading-relaxed [overflow-wrap:anywhere]">
              {texto}
            </pre>
          </details>
          <Button
            size="sm"
            variant="outline"
            className="w-full"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(texto);
                setCopiado(true);
                setTimeout(() => setCopiado(false), 2000);
              } catch {
                toast.error("No se pudo copiar: seleccioná el texto y copialo a mano.");
              }
            }}
          >
            {copiado ? <Check className="mr-1.5 h-4 w-4" /> : <Copy className="mr-1.5 h-4 w-4" />}
            {copiado ? "Copiado" : "Copiar texto"}
          </Button>
        </div>
        <EnviarFotos fotos={p.fotos} nombre={p.titulo} texto={texto} />
      </CardContent>
    </Card>
  );
}
