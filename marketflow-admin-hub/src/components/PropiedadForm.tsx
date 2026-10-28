import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, MapPin, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FotosEditor } from "@/components/propiedad/FotosEditor";
import { buscarDireccion, Mapa } from "@/components/propiedad/Mapa";
import {
  DISPOSICIONES,
  ESTADOS_PROPIEDAD,
  ORIENTACIONES,
  savePropiedad,
  TIPOS_PROPIEDAD,
  type EstadoPropiedad,
  type Moneda,
  type OperacionPropiedad,
  type Propiedad,
  type TipoPropiedad,
} from "@/lib/api-propiedades";
import { SesionVencidaError } from "@/lib/auth";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null = propiedad nueva. */
  propiedad: Propiedad | null;
  /** Al crear, el diálogo sigue abierto (con la propiedad ya guardada) para sumar las fotos. */
  onGuardada: (p: Propiedad) => void;
  onFotos: (id: number, fotos: string[]) => void;
}

// Sí / No / sin dato. Select de Radix no acepta "" como valor.
type SiNo = "si" | "no" | "nd";

// En el formulario todo es texto; WF-9 valida y convierte (acepta "300.000").
interface Campos {
  titulo: string;
  descripcion_corta: string;
  descripcion_larga: string;
  tipo_operacion: OperacionPropiedad;
  tipo_propiedad: TipoPropiedad;
  estado: EstadoPropiedad;
  zona: string;
  direccion: string;
  ciudad: string;
  provincia: string;
  ambientes: string;
  dormitorios: string;
  banos: string;
  superficie_m2: string;
  superficie_total: string;
  piso: string;
  antiguedad_anios: string;
  cochera: boolean;
  disposicion: string;
  orientacion: string;
  apto_credito: SiNo;
  acepta_mascotas: SiNo;
  amenities: string;
  latitud: number | null;
  longitud: number | null;
  precio: string;
  moneda: Moneda;
  expensas: string;
  url_ficha: string;
  destacada: boolean;
}

const txt = (v: number | string | null | undefined) => (v == null ? "" : String(v));
const aSiNo = (v: boolean | null | undefined): SiNo => (v == null ? "nd" : v ? "si" : "no");
const deSiNo = (v: SiNo) => (v === "nd" ? null : v === "si");
const NINGUNA = "-";

function desde(p: Propiedad | null): Campos {
  return {
    titulo: p?.titulo ?? "",
    descripcion_corta: p?.descripcion_corta ?? "",
    descripcion_larga: p?.descripcion_larga ?? "",
    tipo_operacion: p?.tipo_operacion ?? "compra",
    tipo_propiedad: p?.tipo_propiedad ?? "departamento",
    estado: p?.estado ?? "disponible",
    zona: p?.zona ?? "",
    direccion: p?.direccion ?? "",
    ciudad: p?.ciudad ?? "Mendoza",
    provincia: p?.provincia ?? "Mendoza",
    ambientes: txt(p?.ambientes),
    dormitorios: txt(p?.dormitorios),
    banos: txt(p?.banos),
    superficie_m2: txt(p?.superficie_m2),
    superficie_total: txt(p?.superficie_total),
    piso: txt(p?.piso),
    antiguedad_anios: txt(p?.antiguedad_anios),
    cochera: p?.cochera ?? false,
    disposicion: p?.disposicion ?? "",
    orientacion: p?.orientacion ?? "",
    apto_credito: aSiNo(p?.apto_credito),
    acepta_mascotas: aSiNo(p?.acepta_mascotas),
    amenities: (p?.amenities ?? []).join(", "),
    latitud: p?.latitud ?? null,
    longitud: p?.longitud ?? null,
    precio: txt(p?.precio),
    moneda: p?.moneda ?? "USD",
    expensas: txt(p?.expensas),
    url_ficha: p?.url_ficha ?? "",
    destacada: p?.destacada ?? false,
  };
}

export function PropiedadForm({ open, onOpenChange, propiedad, onGuardada, onFotos }: Props) {
  const [c, setC] = useState<Campos>(desde(propiedad));
  const [guardando, setGuardando] = useState(false);
  const [buscando, setBuscando] = useState(false);

  // Solo al abrir o al cambiar de propiedad: así subir una foto no borra lo que se está editando.
  useEffect(() => {
    if (open) setC(desde(propiedad));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, propiedad?.id]);

  const set = <K extends keyof Campos>(k: K, v: Campos[K]) => setC((prev) => ({ ...prev, [k]: v }));

  async function ubicar() {
    if (!c.direccion.trim()) return toast.error("Escribí la dirección primero.");
    setBuscando(true);
    try {
      const r = await buscarDireccion(c.direccion, c.zona, c.ciudad, c.provincia);
      if (!r) toast.error("No la encontré: marcala con un clic en el mapa.");
      else setC((prev) => ({ ...prev, latitud: r.lat, longitud: r.lng }));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo buscar la dirección.");
    } finally {
      setBuscando(false);
    }
  }

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      // Los numéricos viajan como texto: WF-9 los interpreta (y '' = sin dato).
      const p = await savePropiedad({
        ...(c as unknown as Omit<Propiedad, "id" | "fotos">),
        disposicion: (c.disposicion || null) as Propiedad["disposicion"],
        orientacion: c.orientacion || null,
        apto_credito: deSiNo(c.apto_credito),
        acepta_mascotas: deSiNo(c.acepta_mascotas),
        amenities: c.amenities.split(",").map((a) => a.trim()).filter(Boolean),
        ...(propiedad ? { id: propiedad.id } : {}),
      });
      const fotos = propiedad?.fotos ?? [];
      onGuardada({ ...p, fotos });
      if (propiedad) {
        toast.success("Propiedad actualizada.");
        onOpenChange(false);
      } else toast.success("Propiedad creada. Ahora podés sumarle fotos abajo.");
    } catch (err) {
      if (!(err instanceof SesionVencidaError))
        toast.error(err instanceof Error ? err.message : "No se pudo guardar.");
    } finally {
      setGuardando(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{propiedad ? "Editar propiedad" : "Nueva propiedad"}</DialogTitle>
          <DialogDescription>
            Solo las propiedades «Disponibles» se sugieren a los agentes y aparecen en los emails de
            seguimiento. Lo que dejes vacío no se muestra.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={guardar} className="space-y-6">
          <Seccion titulo="Datos principales">
            <Campo label="Título" id="titulo">
              <Input
                id="titulo"
                required
                minLength={3}
                maxLength={160}
                value={c.titulo}
                onChange={(e) => set("titulo", e.target.value)}
                placeholder="Ej.: Departamento 2 ambientes en Godoy Cruz"
              />
            </Campo>
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo label="Operación" id="op">
                <Select
                  value={c.tipo_operacion}
                  onValueChange={(v) => set("tipo_operacion", v as OperacionPropiedad)}
                >
                  <SelectTrigger id="op">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="compra">En venta</SelectItem>
                    <SelectItem value="alquiler">En alquiler</SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              <Campo label="Tipo" id="tipo">
                <Select
                  value={c.tipo_propiedad}
                  onValueChange={(v) => set("tipo_propiedad", v as TipoPropiedad)}
                >
                  <SelectTrigger id="tipo" className="capitalize">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIPOS_PROPIEDAD.map((t) => (
                      <SelectItem key={t} value={t} className="capitalize">
                        {t}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
              <Campo label="Estado" id="estado">
                <Select value={c.estado} onValueChange={(v) => set("estado", v as EstadoPropiedad)}>
                  <SelectTrigger id="estado">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ESTADOS_PROPIEDAD.map((e) => (
                      <SelectItem key={e.value} value={e.value}>
                        {e.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Campo>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <Switch checked={c.destacada} onCheckedChange={(v) => set("destacada", v)} />
              Destacada (aparece primero en las sugerencias)
            </label>
          </Seccion>

          <Seccion titulo="Precio">
            <div className="grid gap-4 sm:grid-cols-3">
              <Campo
                label="Precio"
                id="precio"
                ayuda={c.tipo_operacion === "alquiler" ? "Por mes" : "Precio de venta"}
              >
                <Input
                  id="precio"
                  inputMode="decimal"
                  placeholder="Ej.: 85.000"
                  value={c.precio}
                  onChange={(e) => set("precio", e.target.value)}
                />
              </Campo>
              <Campo label="Moneda" id="moneda">
                <Select value={c.moneda} onValueChange={(v) => set("moneda", v as Moneda)}>
                  <SelectTrigger id="moneda">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USD">USD</SelectItem>
                    <SelectItem value="ARS">ARS</SelectItem>
                  </SelectContent>
                </Select>
              </Campo>
              <Campo label="Expensas (por mes)" id="exp">
                <Input
                  id="exp"
                  inputMode="decimal"
                  value={c.expensas}
                  onChange={(e) => set("expensas", e.target.value)}
                />
              </Campo>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <SiNoCampo
                label="Apto crédito hipotecario"
                id="credito"
                value={c.apto_credito}
                onChange={(v) => set("apto_credito", v)}
              />
              <SiNoCampo
                label="Acepta mascotas"
                id="mascotas"
                value={c.acepta_mascotas}
                onChange={(v) => set("acepta_mascotas", v)}
              />
            </div>
          </Seccion>

          <Seccion titulo="Características">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <NumCampo label="Ambientes" id="amb" v={c.ambientes} on={(v) => set("ambientes", v)} />
              <NumCampo
                label="Dormitorios"
                id="dorm"
                v={c.dormitorios}
                on={(v) => set("dormitorios", v)}
              />
              <NumCampo label="Baños" id="banos" v={c.banos} on={(v) => set("banos", v)} />
              <NumCampo
                label="Piso"
                id="piso"
                v={c.piso}
                on={(v) => set("piso", v)}
                ayuda="0 = planta baja"
              />
              <NumCampo
                label="Sup. cubierta (m²)"
                id="sup"
                v={c.superficie_m2}
                on={(v) => set("superficie_m2", v)}
              />
              <NumCampo
                label="Sup. total (m²)"
                id="suptot"
                v={c.superficie_total}
                on={(v) => set("superficie_total", v)}
              />
              <NumCampo
                label="Antigüedad (años)"
                id="ant"
                v={c.antiguedad_anios}
                on={(v) => set("antiguedad_anios", v)}
                ayuda="0 = a estrenar"
              />
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-sm">
                  <Switch checked={c.cochera} onCheckedChange={(v) => set("cochera", v)} />
                  Cochera
                </label>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <OpcionCampo
                label="Disposición"
                id="disp"
                value={c.disposicion}
                opciones={DISPOSICIONES}
                onChange={(v) => set("disposicion", v)}
              />
              <OpcionCampo
                label="Orientación"
                id="orient"
                value={c.orientacion}
                opciones={ORIENTACIONES}
                onChange={(v) => set("orientacion", v)}
              />
            </div>
            <Campo label="Comodidades" id="amen" ayuda="Separadas por coma">
              <Input
                id="amen"
                placeholder="Ej.: pileta, parrilla, seguridad 24 h, gimnasio, lavadero"
                value={c.amenities}
                onChange={(e) => set("amenities", e.target.value)}
              />
            </Campo>
          </Seccion>

          <Seccion titulo="Descripción">
            <Campo
              label="Resumen"
              id="desc"
              ayuda="Una o dos frases. Es lo que aparece en el catálogo y en los emails automáticos."
            >
              <Textarea
                id="desc"
                rows={2}
                maxLength={500}
                value={c.descripcion_corta}
                onChange={(e) => set("descripcion_corta", e.target.value)}
              />
            </Campo>
            <Campo label="Descripción completa" id="descl">
              <Textarea
                id="descl"
                rows={5}
                maxLength={5000}
                placeholder="Cómo es por dentro, luz, estado, qué hay cerca (escuelas, transporte, comercios)..."
                value={c.descripcion_larga}
                onChange={(e) => set("descripcion_larga", e.target.value)}
              />
            </Campo>
          </Seccion>

          <Seccion titulo="Ubicación">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo label="Dirección" id="dir">
                <Input
                  id="dir"
                  maxLength={200}
                  value={c.direccion}
                  onChange={(e) => set("direccion", e.target.value)}
                />
              </Campo>
              <Campo
                label="Zona"
                id="zona"
                ayuda="Como la escriben los clientes: Godoy Cruz, Maipú…"
              >
                <Input
                  id="zona"
                  maxLength={120}
                  value={c.zona}
                  onChange={(e) => set("zona", e.target.value)}
                />
              </Campo>
              <Campo label="Ciudad" id="ciudad">
                <Input
                  id="ciudad"
                  maxLength={120}
                  value={c.ciudad}
                  onChange={(e) => set("ciudad", e.target.value)}
                />
              </Campo>
              <Campo label="Provincia" id="prov">
                <Input
                  id="prov"
                  maxLength={120}
                  value={c.provincia}
                  onChange={(e) => set("provincia", e.target.value)}
                />
              </Campo>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={ubicar} disabled={buscando}>
                {buscando ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Search className="mr-1.5 h-4 w-4" />
                )}
                Buscar la dirección en el mapa
              </Button>
              {c.latitud != null ? (
                <>
                  <span className="flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                    <MapPin className="h-3.5 w-3.5" /> Ubicación marcada
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setC((prev) => ({ ...prev, latitud: null, longitud: null }))}
                  >
                    <X className="mr-1 h-3.5 w-3.5" /> Quitar
                  </Button>
                </>
              ) : (
                <span className="text-xs text-muted-foreground">
                  o hacé clic en el mapa donde está la propiedad.
                </span>
              )}
            </div>
            {open && (
              <Mapa
                lat={c.latitud}
                lng={c.longitud}
                onChange={(lat, lng) =>
                  setC((prev) => ({ ...prev, latitud: lat, longitud: lng }))
                }
                className="h-60"
              />
            )}
            <p className="text-xs text-muted-foreground">
              Podés arrastrar el pin para ajustarlo.
            </p>
          </Seccion>

          <Seccion titulo="Fotos">
            {propiedad ? (
              <FotosEditor
                propiedadId={propiedad.id}
                fotos={propiedad.fotos}
                onChange={(f) => onFotos(propiedad.id, f)}
              />
            ) : (
              <p className="text-sm text-muted-foreground">
                Guardá la propiedad y después vas a poder sumarle fotos acá mismo.
              </p>
            )}
          </Seccion>

          <Seccion titulo="Otros">
            <Campo
              label="Link externo (publicación en un portal)"
              id="url"
              ayuda="Opcional. Ej.: el aviso en Zonaprop o Argenprop."
            >
              <Input
                id="url"
                type="url"
                placeholder="https://…"
                maxLength={500}
                value={c.url_ficha}
                onChange={(e) => set("url_ficha", e.target.value)}
              />
            </Campo>
          </Seccion>

          <DialogFooter className="sticky bottom-0 -mx-6 -mb-6 border-t bg-background px-6 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={guardando}
            >
              {propiedad ? "Cerrar" : "Cancelar"}
            </Button>
            <Button type="submit" disabled={guardando}>
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Guardar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-4">
      <legend className="mb-3 w-full border-b pb-1 text-sm font-semibold">{titulo}</legend>
      {children}
    </fieldset>
  );
}

function Campo({
  label,
  id,
  ayuda,
  children,
}: {
  label: string;
  id: string;
  ayuda?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );
}

function NumCampo({
  label,
  id,
  v,
  on,
  ayuda,
}: {
  label: string;
  id: string;
  v: string;
  on: (v: string) => void;
  ayuda?: string;
}) {
  return (
    <Campo label={label} id={id} ayuda={ayuda}>
      <Input id={id} inputMode="decimal" value={v} onChange={(e) => on(e.target.value)} />
    </Campo>
  );
}

function SiNoCampo({
  label,
  id,
  value,
  onChange,
}: {
  label: string;
  id: string;
  value: SiNo;
  onChange: (v: SiNo) => void;
}) {
  return (
    <Campo label={label} id={id}>
      <Select value={value} onValueChange={(v) => onChange(v as SiNo)}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="nd">Sin dato</SelectItem>
          <SelectItem value="si">Sí</SelectItem>
          <SelectItem value="no">No</SelectItem>
        </SelectContent>
      </Select>
    </Campo>
  );
}

function OpcionCampo({
  label,
  id,
  value,
  opciones,
  onChange,
}: {
  label: string;
  id: string;
  value: string;
  opciones: string[];
  onChange: (v: string) => void;
}) {
  return (
    <Campo label={label} id={id}>
      <Select value={value || NINGUNA} onValueChange={(v) => onChange(v === NINGUNA ? "" : v)}>
        <SelectTrigger id={id} className="capitalize">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NINGUNA}>Sin dato</SelectItem>
          {opciones.map((o) => (
            <SelectItem key={o} value={o} className="capitalize">
              {o}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Campo>
  );
}
