import { useCallback, useEffect, useState } from "react";
import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight, Expand, ImageOff, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { fotoUrl } from "@/lib/api-propiedades";

/** Galería compacta, circular y con ampliación independiente de la reproducción. */
export function Galeria({ fotos, titulo }: { fotos: string[]; titulo: string }) {
  const [ref, api] = useEmblaCarousel({ loop: true, align: "start" });
  const [actual, setActual] = useState(0);
  const [ampliada, setAmpliada] = useState<number | null>(null);
  const [pausado, setPausado] = useState(false);
  const [encima, setEncima] = useState(false);
  const [visible, setVisible] = useState(true);
  const total = fotos.length;
  const reproduciendo = total > 1 && !pausado && !encima && visible && ampliada === null;
  const indiceAmpliada = ampliada === null ? 0 : Math.min(ampliada, Math.max(0, total - 1));

  useEffect(() => {
    const preferencia = window.matchMedia("(prefers-reduced-motion: reduce)");
    const reducirMovimiento = () => {
      if (preferencia.matches) setPausado(true);
    };
    reducirMovimiento();
    preferencia.addEventListener("change", reducirMovimiento);
    const visibilidad = () => setVisible(!document.hidden);
    visibilidad();
    document.addEventListener("visibilitychange", visibilidad);
    return () => {
      preferencia.removeEventListener("change", reducirMovimiento);
      document.removeEventListener("visibilitychange", visibilidad);
    };
  }, []);

  useEffect(() => {
    if (!api) return;
    const seleccionar = () => setActual(api.selectedScrollSnap());
    const pausar = () => setPausado(true);
    seleccionar();
    api.on("select", seleccionar).on("reInit", seleccionar).on("pointerDown", pausar);
    return () => {
      api.off("select", seleccionar).off("reInit", seleccionar).off("pointerDown", pausar);
    };
  }, [api]);

  useEffect(() => {
    if (!api || !reproduciendo) return;
    const temporizador = window.setInterval(() => api.scrollNext(), 4500);
    return () => window.clearInterval(temporizador);
  }, [api, reproduciendo]);

  const moverAmpliada = useCallback(
    (paso: number) => {
      if (!total) return;
      setAmpliada((i) => ((i ?? 0) + paso + total) % total);
    },
    [total],
  );

  useEffect(() => {
    if (ampliada === null) return;
    const tecla = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        moverAmpliada(event.key === "ArrowLeft" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ampliada, moverAmpliada]);

  function mover(paso: number) {
    setPausado(true);
    if (paso < 0) api?.scrollPrev();
    else api?.scrollNext();
  }

  return (
    <Card role="region" aria-roledescription="carrusel" aria-label={`Fotos de ${titulo}`}>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
        <div className="space-y-1">
          <CardTitle className="text-base">Fotos de la propiedad</CardTitle>
          <p className="text-xs text-muted-foreground">
            {total
              ? `${total} ${total === 1 ? "foto" : "fotos"} · Hacé clic para ampliar`
              : "Sin fotos cargadas"}
          </p>
        </div>
        {total > 1 && (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              aria-label={pausado ? "Reanudar carrusel" : "Pausar carrusel"}
              onClick={() => setPausado((valor) => !valor)}
            >
              {pausado ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              {pausado ? "Reanudar" : "Pausar"}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Foto anterior"
              onClick={() => mover(-1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Foto siguiente"
              onClick={() => mover(1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent>
        {!total ? (
          <div className="flex h-44 flex-col items-center justify-center gap-2 rounded-lg border border-dashed bg-muted/40 text-sm text-muted-foreground">
            <ImageOff className="h-7 w-7" />
            Esta propiedad todavía no tiene fotos.
          </div>
        ) : (
          <>
            <div
              ref={ref}
              className="overflow-hidden rounded-lg"
              onMouseEnter={() => setEncima(true)}
              onMouseLeave={() => setEncima(false)}
              onFocusCapture={() => setPausado(true)}
              onKeyDown={(event) => {
                if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                  event.preventDefault();
                  mover(event.key === "ArrowLeft" ? -1 : 1);
                }
              }}
            >
              <div className="-ml-3 flex touch-pan-y">
                {fotos.map((foto, i) => (
                  <div
                    key={foto}
                    role="group"
                    aria-roledescription="foto"
                    aria-label={`${i + 1} de ${total}`}
                    className={`min-w-0 shrink-0 grow-0 basis-full pl-3 ${total > 2 ? "sm:basis-1/2" : ""} ${total > 4 ? "2xl:basis-1/3" : ""}`}
                  >
                    <button
                      type="button"
                      aria-label={`Ampliar foto ${i + 1} de ${titulo}`}
                      onClick={() => {
                        setPausado(true);
                        setAmpliada(i);
                      }}
                      className="group relative block h-44 w-full cursor-zoom-in overflow-hidden rounded-lg border bg-muted sm:h-52"
                    >
                      <img
                        src={fotoUrl(foto)}
                        alt={`${titulo} · Foto ${i + 1}`}
                        loading={i === 0 ? "eager" : "lazy"}
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute bottom-2 right-2 flex items-center gap-1 rounded-md bg-black/65 px-2 py-1 text-xs font-medium text-white">
                        <Expand className="h-3 w-3" />
                        {i + 1} / {total}
                      </span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
            {total > 1 && (
              <p
                className="mt-3 text-xs text-muted-foreground"
                aria-live={reproduciendo ? "off" : "polite"}
              >
                Foto {Math.min(actual + 1, total)} de {total} ·{" "}
                {reproduciendo ? "Reproducción automática" : "En pausa"}
              </p>
            )}
          </>
        )}
      </CardContent>
      <Dialog
        open={ampliada !== null && total > 0}
        onOpenChange={(open) => {
          if (!open) {
            if (ampliada !== null) api?.scrollTo(indiceAmpliada);
            setAmpliada(null);
          }
        }}
      >
        <DialogContent className="max-w-6xl gap-3 p-3 sm:p-5">
          <DialogTitle className="pr-8 text-base">{titulo}</DialogTitle>
          <DialogDescription className="sr-only">
            Vista ampliada. Usá las flechas para recorrer las fotos y Escape para cerrar.
          </DialogDescription>
          <div className="relative flex h-[65dvh] min-w-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
            {total > 0 && (
              <img
                src={fotoUrl(fotos[indiceAmpliada])}
                alt={`${titulo} · Foto ${indiceAmpliada + 1}`}
                className="h-full w-full object-contain"
              />
            )}
            {total > 1 && (
              <>
                <Button
                  className="absolute left-2 bg-card/95"
                  size="icon"
                  variant="outline"
                  aria-label="Foto anterior ampliada"
                  onClick={() => moverAmpliada(-1)}
                >
                  <ChevronLeft className="h-5 w-5" />
                </Button>
                <Button
                  className="absolute right-2 bg-card/95"
                  size="icon"
                  variant="outline"
                  aria-label="Foto siguiente ampliada"
                  onClick={() => moverAmpliada(1)}
                >
                  <ChevronRight className="h-5 w-5" />
                </Button>
              </>
            )}
          </div>
          <p className="text-center text-xs font-medium text-muted-foreground" aria-live="polite">
            Foto {indiceAmpliada + 1} de {total}
          </p>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
