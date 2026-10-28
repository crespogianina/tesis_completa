import { matchesScope, type SyncScope } from "@/lib/panel-events";
import { useContext, useEffect, useRef } from "react";
import { LeadSyncContext, type SyncHandler } from "@/lib/lead-sync-context";

export function useLeadSync() {
  const context = useContext(LeadSyncContext);
  if (!context) throw new Error("El panel requiere LeadSyncProvider.");
  return context;
}

/** Incorpora datos específicos de la pantalla al botón de sincronización global. */
export function usePanelSync(handler: SyncHandler, scope?: SyncScope) {
  const { register } = useLeadSync();
  const latest = useRef(handler);
  latest.current = handler;
  const latestScope = useRef(scope);
  latestScope.current = scope;
  useEffect(
    () =>
      register(
        () => latest.current(),
        (change) => matchesScope(change, latestScope.current),
      ),
    [register],
  );
}
