import { useState } from "react";
import { toast } from "sonner";
import { Check, Copy, Download, Loader2, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fotoUrl } from "@/lib/api-propiedades";
import {
  compartirFotos,
  copiarFoto,
  descargarFotos,
  puedeCompartirArchivos,
} from "@/lib/imagenes";

interface Props {
  fotos: string[];
  /** Nombre de los archivos y título al compartir. */
  nombre: string;
  /** Texto que acompaña las fotos en "Compartir" (WhatsApp, Gmail...). */
  texto: string;
  /** Deja constancia cuando el agente compartió (opcional). */
  onCompartido?: () => void;
}

/**
 * Formas de hacerle llegar las fotos al cliente. WhatsApp y el email no aceptan imágenes por link
 * desde el panel, así que se mandan como archivos:
 *  - Compartir: abre el menú del sistema (celular, Chrome/Edge en Windows) con fotos + texto.
 *  - Copiar: una foto al portapapeles, para pegarla con Ctrl+V en WhatsApp Web o Gmail.
 *  - Descargar: las fotos a la carpeta de descargas, para adjuntarlas.
 */
export function EnviarFotos({ fotos, nombre, texto, onCompartido }: Props) {
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [copiada, setCopiada] = useState<string | null>(null);
  const compartir = puedeCompartirArchivos();

  async function correr(clave: string, fn: () => Promise<unknown>, ok?: string) {
    setOcupado(clave);
    try {
      const r = await fn();
      if (ok && r !== false) toast.success(ok);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "No se pudo completar.");
    } finally {
      setOcupado(null);
    }
  }

  if (fotos.length === 0)
    return <p className="text-xs text-muted-foreground">Sin fotos cargadas para enviar.</p>;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        {compartir && (
          <Button
            size="sm"
            disabled={!!ocupado}
            onClick={() =>
              correr("compartir", async () => {
                const ok = await compartirFotos(fotos, texto, nombre);
                if (ok) onCompartido?.();
                return ok;
              })
            }
          >
            {ocupado === "compartir" ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Share2 className="mr-1.5 h-4 w-4" />
            )}
            Compartir fotos y texto
          </Button>
        )}
        <Button
          size="sm"
          variant="outline"
          disabled={!!ocupado}
          onClick={() =>
            correr(
              "descargar",
              () => descargarFotos(fotos, nombre),
              `${fotos.length === 1 ? "Foto descargada" : `${fotos.length} fotos descargadas`}: adjuntalas desde tu carpeta de descargas.`,
            )
          }
        >
          {ocupado === "descargar" ? (
            <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
          ) : (
            <Download className="mr-1.5 h-4 w-4" />
          )}
          Descargar {fotos.length === 1 ? "la foto" : `las ${fotos.length} fotos`}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        O copiá una foto y pegala con <kbd className="rounded border px-1">Ctrl</kbd>+
        <kbd className="rounded border px-1">V</kbd> en el chat de WhatsApp Web o en el email:
      </p>
      <div className="flex flex-wrap gap-2">
        {fotos.map((id, i) => (
          <button
            key={id}
            type="button"
            disabled={!!ocupado}
            onClick={() =>
              correr(id, async () => {
                await copiarFoto(id);
                setCopiada(id);
                setTimeout(() => setCopiada((c) => (c === id ? null : c)), 2500);
              })
            }
            className="group relative h-14 w-20 overflow-hidden rounded-md border"
            aria-label={`Copiar foto ${i + 1}`}
            title="Copiar esta foto"
          >
            <img src={fotoUrl(id)} alt="" loading="lazy" className="h-full w-full object-cover" />
            <span
              className={`absolute inset-0 flex items-center justify-center bg-black/50 text-white transition-opacity ${
                ocupado === id || copiada === id ? "opacity-100" : "opacity-0 group-hover:opacity-100"
              }`}
            >
              {ocupado === id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : copiada === id ? (
                <Check className="h-4 w-4" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
