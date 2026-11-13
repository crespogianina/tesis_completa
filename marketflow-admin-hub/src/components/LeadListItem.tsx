import { NewLeadBadge } from "@/components/LeadSyncStatus";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Lead } from "@/lib/leads-data";
import {
  atrasado,
  estadoBadgeClass,
  haceCuanto,
  formatPresupuesto,
  formatTelefono,
  intentBadgeClass,
  PRIORIDAD_LABEL,
} from "@/lib/lead-ui";

/** La misma jerarquía de lectura en la bandeja y en la lista móvil de leads. */
export function LeadListItem({ lead, accion }: { lead: Lead; accion?: ReactNode }) {
  return (
    <div
      className={`flex min-w-0 flex-wrap items-center gap-3 border-b px-4 py-4 last:border-b-0 sm:px-5 ${atrasado(lead) ? "border-l-2 border-l-red-400" : ""}`}
    >
      <Link
        to="/leads/$id"
        params={{ id: lead.id }}
        className="group grid min-w-0 flex-1 gap-3 rounded-md md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,0.8fr)] md:items-center"
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
            {lead.name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="break-words text-sm font-semibold group-hover:text-primary">
              {lead.name}
            </p>
            <NewLeadBadge id={lead.id} />
            <p className="mt-1 break-all text-xs text-muted-foreground">
              {formatTelefono(lead.phone) || lead.email || "Sin contacto informado"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {lead.channel === "whatsapp" ? "WhatsApp" : "Formulario web"}
            </p>
          </div>
        </div>
        <div className="min-w-0 space-y-1">
          <p className="text-sm font-medium">
            {lead.operationType} · {lead.location}
          </p>
          {lead.budgetText && (
            <p className="text-xs text-muted-foreground">{formatPresupuesto(lead.budgetText)}</p>
          )}
          <p className="text-xs text-muted-foreground">
            {lead.agent ?? "Sin responsable"} · Ingresó {haceCuanto(lead.createdAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
          <Badge className={`${intentBadgeClass(lead.intent)} text-[11px]`}>
            {PRIORIDAD_LABEL[lead.intent]}
          </Badge>
          <Badge className={`${estadoBadgeClass(lead.status)} text-[11px]`}>{lead.status}</Badge>
          {atrasado(lead) && (
            <span className="text-xs font-semibold text-red-700 dark:text-red-400">
              Contacto atrasado
            </span>
          )}
        </div>
      </Link>
      {accion ?? (
        <Link
          to="/leads/$id"
          params={{ id: lead.id }}
          aria-label={`Abrir ficha de ${lead.name}`}
          className="rounded-md p-2 text-muted-foreground hover:bg-muted hover:text-primary"
        >
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}
