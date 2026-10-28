import { NewLeadBadge } from "@/components/LeadSyncStatus";
import { Badge } from "@/components/ui/badge";
import type { Lead } from "@/lib/leads-data";
import {
  atrasado,
  ETAPAS,
  haceCuanto,
  intentBadgeClass,
  ORDEN_PRIORIDAD,
  PRIORIDAD_LABEL,
} from "@/lib/lead-ui";

const ordenar = (a: Lead, b: Lead) =>
  ORDEN_PRIORIDAD[a.intent] - ORDEN_PRIORIDAD[b.intent] || b.createdAt.localeCompare(a.createdAt);

interface Props {
  leads: Lead[];
  onOpen: (lead: Lead) => void;
}

/**
 * Tablero por etapas, solo para mirar el embudo. El estado se cambia desde el detalle del lead
 * (elegir y "Guardar estado"): un arrastre accidental cancelaría los seguimientos automáticos
 * y, aunque se devuelva la tarjeta, esos emails no se reprograman.
 */
export function LeadsBoard({ leads, onOpen }: Props) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">
        Vista del embudo por etapas. Hacé clic en una tarjeta para ver el detalle y cambiarle el
        estado.
      </p>
      <div className="flex items-stretch gap-4 overflow-x-auto overscroll-x-contain pb-4">
        {ETAPAS.map((col) => {
          const items = leads.filter((l) => col.estados.includes(l.status)).sort(ordenar);
          return (
            <div
              key={col.key}
              className="flex h-[min(65vh,640px)] min-h-80 w-72 max-w-[85vw] shrink-0 flex-col rounded-lg border bg-muted/30"
            >
              <div className="min-h-24 shrink-0 border-b p-3">
                <div className="flex items-center gap-2">
                  <span className={`h-2.5 w-2.5 rounded-full ${col.color}`} />
                  <span className="text-sm font-medium">{col.label}</span>
                  <Badge variant="secondary" className="ml-auto tabular-nums">
                    {items.length}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">{col.ayuda}</p>
              </div>
              <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-contain p-2">
                {items.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => onOpen(l)}
                    className="shrink-0 space-y-1.5 rounded-md border bg-card p-2.5 text-left text-sm shadow-sm transition hover:shadow"
                  >
                    <span className="block break-words font-medium leading-snug">{l.name}</span>
                    <div className="flex flex-wrap gap-1">
                      <NewLeadBadge id={l.id} />
                      <Badge className={`${intentBadgeClass(l.intent)} px-1.5 py-0 text-[10px]`}>
                        {PRIORIDAD_LABEL[l.intent]}
                      </Badge>
                      {atrasado(l) && (
                        <Badge
                          variant="outline"
                          className="border-red-300 px-1.5 py-0 text-[10px] text-red-600"
                        >
                          Atrasado
                        </Badge>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {l.operationType} · {l.location}
                    </p>
                    <p className="flex justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">{l.agent ?? <i>Sin asignar</i>}</span>
                      <span className="shrink-0">{haceCuanto(l.createdAt)}</span>
                    </p>
                  </button>
                ))}
                {items.length === 0 && (
                  <p className="py-6 text-center text-xs text-muted-foreground">
                    Sin leads en esta etapa
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
