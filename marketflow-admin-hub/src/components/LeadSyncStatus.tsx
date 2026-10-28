import { Link } from "@tanstack/react-router";
import { Bell, CheckCheck, RefreshCw, WifiOff } from "lucide-react";
import { useLeadSync } from "@/hooks/useLeadSync";
import { Button } from "@/components/ui/button";

export function LeadSyncStatus() {
  const { refreshing, online, error, lastSyncedAt, newLeadIds, syncAll, streamStatus } =
    useLeadSync();
  const estado = !online
    ? "Sin conexión"
    : error
      ? "Actualización pendiente"
      : refreshing
        ? "Sincronizando..."
        : streamStatus !== "live"
          ? streamStatus === "connecting"
            ? "Conectando actualizaciones..."
            : "Reconectando actualizaciones..."
          : lastSyncedAt
            ? `Actualizado ${new Date(lastSyncedAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`
            : "Esperando datos";
  return (
    <div className="ml-auto flex min-w-0 items-center gap-2 sm:gap-3">
      {newLeadIds.size > 0 && (
        <Button
          size="sm"
          variant="outline"
          className="border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950 dark:text-sky-200"
          asChild
        >
          <Link to="/leads" search={{}}>
            <Bell className="h-3.5 w-3.5" />
            <span>
              {newLeadIds.size}
              <span className="hidden sm:inline"> nuevos</span>
            </span>
          </Link>
        </Button>
      )}
      <div className="hidden min-w-0 text-right lg:block">
        <p
          className={`text-xs font-medium ${!online || error ? "text-amber-700 dark:text-amber-300" : "text-muted-foreground"}`}
        >
          {estado}
        </p>
        <p className="text-[10px] text-muted-foreground">
          {!online
            ? "Se retoma al reconectar"
            : error
              ? "Conservamos los datos anteriores"
              : streamStatus === "live"
                ? "En vivo · Cambios por eventos"
                : "Podés sincronizar manualmente"}
        </p>
      </div>
      <Button
        size="sm"
        variant="outline"
        disabled={refreshing || !online}
        onClick={() => void syncAll()}
        title={`${estado}. Sincronizar leads y datos de esta pantalla.`}
        aria-label={`${estado}. Sincronizar datos del panel`}
      >
        {!online ? (
          <WifiOff className="h-4 w-4" />
        ) : (
          <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
        )}
        <span className="hidden sm:inline">{refreshing ? "Sincronizando" : "Sincronizar"}</span>
      </Button>
    </div>
  );
}

export function NewLeadBadge({ id }: { id: string }) {
  const { newLeadIds } = useLeadSync();
  return newLeadIds.has(id) ? (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-800 dark:bg-sky-950 dark:text-sky-200">
      <span className="h-1.5 w-1.5 rounded-full bg-sky-500" />
      Nuevo
    </span>
  ) : null;
}

export function LeadUpdatesNotice({ onViewNew }: { onViewNew?: () => void }) {
  const { newLeadIds, markSeen } = useLeadSync();
  if (!newLeadIds.size) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 dark:border-sky-900 dark:bg-sky-950/30">
      <p className="flex items-center gap-2 text-sm font-semibold text-sky-800 dark:text-sky-200">
        <Bell className="h-4 w-4 shrink-0" />
        {newLeadIds.size === 1
          ? "Recibiste una consulta nueva"
          : `Recibiste ${newLeadIds.size} consultas nuevas`}
        <span className="hidden font-normal sm:inline">· Se marcaron como nuevas en el panel</span>
      </p>
      <div className="flex flex-wrap gap-2">
        {onViewNew ? (
          <Button size="sm" variant="outline" onClick={onViewNew}>
            Ver nuevos
          </Button>
        ) : (
          <Button size="sm" variant="outline" asChild>
            <Link to="/leads" search={{}}>
              Ver leads
            </Link>
          </Button>
        )}
        <Button size="sm" variant="ghost" onClick={() => markSeen()}>
          <CheckCheck className="h-4 w-4" />
          Marcar vistos
        </Button>
      </div>
    </div>
  );
}
