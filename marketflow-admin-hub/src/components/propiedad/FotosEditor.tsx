import { useRef, useState } from "react";
import { toast } from "sonner";
import { ImagePlus, Loader2, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { editarFoto, fotoUrl, subirFoto } from "@/lib/api-propiedades";
import { SesionVencidaError } from "@/lib/auth";
import { achicarImagen } from "@/lib/imagenes";

const MAX_FOTOS = 20; // el mismo límite que valida WF-9

interface Props {
  propiedadId: number;
  fotos: string[];
  onChange: (fotos: string[]) => void;
}

/** Subir, borrar y elegir la portada (solo admin). Cada cambio se guarda al momento. */
export function FotosEditor({ propiedadId, fotos, onChange }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [subiendo, setSubiendo] = useState<{ hecho: number; total: number } | null>(null);
  const [editando, setEditando] = useState<string | null>(null);

  const error = (err: unknown, porDefecto: string) => {
    if (!(err instanceof SesionVencidaError))
      toast.error(err instanceof Error ? err.message : porDefecto);
  };

  async function subir(archivos: FileList | null) {
    const lista = Array.from(archivos ?? []).filter((f) => f.type.startsWith("image/"));
    if (!lista.length) return;
    const lugar = MAX_FOTOS - fotos.length;
    if (lista.length > lugar)
      toast.warning(`Entran ${lugar} fotos más (máximo ${MAX_FOTOS}); se suben las primeras.`);
    const tanda = lista.slice(0, lugar);
    let actuales = fotos;
    setSubiendo({ hecho: 0, total: tanda.length });
    try {
      // De a una: cada foto viaja en su propio pedido para no pasar el límite de tamaño de n8n.
      for (const [i, archivo] of tanda.entries()) {
        actuales = await subirFoto(propiedadId, await achicarImagen(archivo));
        onChange(actuales);
        setSubiendo({ hecho: i + 1, total: tanda.length });
      }
      toast.success(tanda.length === 1 ? "Foto agregada." : `${tanda.length} fotos agregadas.`);
    } catch (err) {
      error(err, "No se pudo subir la foto.");
    } finally {
      setSubiendo(null);
      if (input.current) input.current.value = "";
    }
  }

  async function editar(id: string, accion: "borrar" | "portada") {
    setEditando(id);
    try {
      onChange(await editarFoto(id, accion));
    } catch (err) {
      error(err, "No se pudo cambiar la foto.");
    } finally {
      setEditando(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {fotos.map((id, i) => (
          <div key={id} className="group relative aspect-[4/3] overflow-hidden rounded-md border">
            <img src={fotoUrl(id)} alt="" loading="lazy" className="h-full w-full object-cover" />
            {i === 0 && (
              <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
                Portada
              </span>
            )}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 p-1 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
              {editando === id ? (
                <Loader2 className="m-1 h-4 w-4 animate-spin text-white" />
              ) : (
                <>
                  {i > 0 && (
                    <button
                      type="button"
                      onClick={() => editar(id, "portada")}
                      className="rounded bg-white/90 p-1 text-slate-800 hover:bg-white"
                      title="Usar como portada"
                      aria-label="Usar como portada"
                    >
                      <Star className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => editar(id, "borrar")}
                    className="rounded bg-white/90 p-1 text-red-700 hover:bg-white"
                    title="Borrar foto"
                    aria-label="Borrar foto"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
        {fotos.length < MAX_FOTOS && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            disabled={!!subiendo}
            className="flex aspect-[4/3] flex-col items-center justify-center gap-1 rounded-md border border-dashed text-xs text-muted-foreground hover:bg-muted/50"
          >
            {subiendo ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                {subiendo.hecho}/{subiendo.total}
              </>
            ) : (
              <>
                <ImagePlus className="h-5 w-5" /> Agregar
              </>
            )}
          </button>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        className="hidden"
        onChange={(e) => subir(e.target.files)}
      />
      <p className="text-xs text-muted-foreground">
        Podés elegir varias a la vez. Se achican solas antes de subir. La primera es la portada
        (la que se ve en el catálogo); con <Star className="inline h-3 w-3" /> elegís otra.
      </p>
      {fotos.length === 0 && !subiendo && (
        <Button type="button" variant="outline" size="sm" onClick={() => input.current?.click()}>
          <ImagePlus className="mr-1.5 h-4 w-4" /> Subir fotos
        </Button>
      )}
    </div>
  );
}
