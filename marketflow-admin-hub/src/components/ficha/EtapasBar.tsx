import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import type { LeadStatus } from "@/lib/leads-data";
import { ETAPAS, etapaDe, type EtapaInfo } from "@/lib/lead-ui";

// Pasar a estas etapas frena los emails automáticos (WF-7 cancela los seguimientos pendientes).
const CANCELAN_SEGUIMIENTO = ["contactado", "en_negociacion", "cerrado", "perdido"];

interface Props {
  status: LeadStatus;
  puedeModificar: boolean;
  motivoBloqueo: string;
  seguimientosPendientes: number;
  onCambiar: (destino: string, etapa: EtapaInfo) => Promise<void>;
}

/** Barra del embudo: muestra en qué etapa está el lead y permite pasarlo a otra, siempre con confirmación. */
export function EtapasBar({
  status,
  puedeModificar,
  motivoBloqueo,
  seguimientosPendientes,
  onCambiar,
}: Props) {
  const actual = etapaDe(status);
  const indiceActual = ETAPAS.findIndex((e) => e.key === actual.key);
  const [elegida, setElegida] = useState<EtapaInfo | null>(null);
  const [guardando, setGuardando] = useState(false);

  async function confirmar() {
    if (!elegida) return;
    setGuardando(true);
    try {
      await onCambiar(elegida.destino, elegida);
      setElegida(null);
    } finally {
      setGuardando(false);
    }
  }

  const cancela =
    elegida != null && CANCELAN_SEGUIMIENTO.includes(elegida.destino) && seguimientosPendientes > 0;

  return (
    <div className="space-y-2">
      <ol className="grid grid-cols-2 gap-1.5 sm:grid-cols-5" aria-label="Etapa del lead">
        {ETAPAS.map((e, i) => {
          const esActual = e.key === actual.key;
          // Cerrado y Perdido son finales alternativos: "pasado" solo cuenta para el camino principal.
          const pasada = !esActual && i < indiceActual && actual.key !== "perdido";
          return (
            <li key={e.key}>
              <button
                type="button"
                disabled={esActual || !puedeModificar}
                onClick={() => setElegida(e)}
                title={
                  !puedeModificar && !esActual
                    ? motivoBloqueo
                    : esActual
                      ? "Etapa actual"
                      : `Pasar a ${e.label}`
                }
                aria-current={esActual ? "step" : undefined}
                className={`flex w-full items-center gap-2 rounded-md border px-3 py-2 text-left text-sm transition-colors ${
                  esActual
                    ? `${e.badge} font-semibold ring-2 ring-offset-1 ring-offset-background ${e.ring}`
                    : pasada
                      ? "bg-muted/60 text-muted-foreground"
                      : "bg-background text-muted-foreground"
                } ${!esActual && puedeModificar ? "hover:border-foreground/30 hover:text-foreground" : ""} disabled:cursor-default`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] text-white ${
                    esActual || pasada ? e.color : "bg-muted-foreground/25"
                  }`}
                >
                  {pasada ? <Check className="h-3 w-3" /> : i + 1}
                </span>
                <span className="truncate">{e.label}</span>
              </button>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        {puedeModificar ? `${actual.ayuda}. Tocá otra etapa para mover el lead.` : motivoBloqueo}
        {status === "Revisión manual" && " · La IA no pudo clasificarlo: revisá los datos a mano."}
      </p>

      <AlertDialog
        open={elegida != null}
        onOpenChange={(o) => !o && !guardando && setElegida(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Pasar a «{elegida?.label}»?</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="space-y-2">
                <p>El lead deja «{actual.label}» y queda registrado en el historial.</p>
                {cancela && (
                  <p className="rounded-md border border-amber-300 bg-amber-50 p-2 text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    Se cancelan {seguimientosPendientes} email(s) de seguimiento automático
                    programado(s). Si después lo volvés atrás, esos emails no se reprograman.
                  </p>
                )}
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={guardando}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={guardando}
              onClick={(ev) => {
                ev.preventDefault();
                confirmar();
              }}
            >
              {guardando ? <Loader2 className="h-4 w-4 animate-spin" /> : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
