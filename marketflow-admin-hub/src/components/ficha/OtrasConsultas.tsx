import { Link } from "@tanstack/react-router";
import { History } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ESTADO_TO_STATUS } from "@/lib/api-leads";
import type { OtraConsulta } from "@/lib/api-propiedades";
import { estadoBadgeClass, haceCuanto } from "@/lib/lead-ui";

/**
 * Otras consultas de la misma persona. WF-1 crea un lead nuevo cada vez que el cliente escribe algo
 * distinto; sin este aviso el agente no sabe que ya habló con él (o que otro agente lo está atendiendo).
 */
export function OtrasConsultas({ consultas }: { consultas: OtraConsulta[] }) {
  if (!consultas.length) return null;
  return (
    <section className="space-y-2 rounded-lg border border-sky-300 bg-sky-50 p-3 text-sky-950 dark:border-sky-800 dark:bg-sky-950/40 dark:text-sky-100">
      <p className="flex items-center gap-2 text-sm font-medium">
        <History className="h-4 w-4 shrink-0" />
        Esta persona ya consultó {consultas.length === 1 ? "otra vez" : `${consultas.length} veces más`}
      </p>
      <ul className="space-y-1.5">
        {consultas.map((c) => {
          const status = ESTADO_TO_STATUS[c.estado] ?? "Pendiente";
          return (
            <li key={c.id}>
              <Link
                to="/leads/$id"
                params={{ id: String(c.id) }}
                className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md bg-background/70 px-2.5 py-1.5 text-xs hover:bg-background"
              >
                <Badge className={`border-transparent px-1.5 py-0 text-[10px] ${estadoBadgeClass(status)}`}>
                  {status}
                </Badge>
                <span className="text-muted-foreground">
                  {haceCuanto(c.fecha_creacion)} · {c.canal === "whatsapp" ? "WhatsApp" : "Web"}
                  {c.agente_nombre ? ` · ${c.agente_nombre}` : " · sin agente"}
                </span>
                <span className="w-full truncate">«{c.mensaje}»</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
