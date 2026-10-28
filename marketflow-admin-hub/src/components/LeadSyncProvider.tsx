import { listenPanelEvents, type PanelChange, type StreamStatus } from "@/lib/panel-events";
import {
  LeadSyncContext,
  type SyncHandler,
  type LeadSyncContextValue,
} from "@/lib/lead-sync-context";
import { applyLeadEdits, detectNewLeadIds, mergeUnseenLeads } from "@/lib/lead-updates";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { onlineManager, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Lead } from "@/lib/leads-data";
import { fetchLeadDetail, mapApiLeadToLead, fetchAllLeads } from "@/lib/api-leads";
import { SesionVencidaError } from "@/lib/auth";

const EMPTY: Lead[] = [];

/** Una consulta compartida por sesión; ninguna pantalla necesita recargarse. */
export function LeadSyncProvider({
  sessionKey,
  children,
}: {
  sessionKey: string;
  children: ReactNode;
}) {
  const client = useQueryClient();
  const queryKey = ["panel-leads", sessionKey];
  const lastNetworkAt = useRef(0);
  const query = useQuery({
    queryKey,
    queryFn: async ({ signal }) => {
      const data = await fetchAllLeads(signal);
      lastNetworkAt.current = Date.now();
      return data;
    },
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: (count, error) => !(error instanceof SesionVencidaError) && count < 1,
    gcTime: 0,
  });
  const leads = query.data ?? EMPTY;
  const known = useRef<Set<string> | null>(null);
  const [newLeadIds, setNewLeadIds] = useState<ReadonlySet<string>>(new Set());
  const [online, setOnline] = useState(true);
  const [manualSyncing, setManualSyncing] = useState(false);
  const [manualError, setManualError] = useState<Error | null>(null);
  const handlers = useRef(
    new Set<{ handler: SyncHandler; matches?: (change: PanelChange) => boolean }>(),
  );
  const [streamStatus, setStreamStatus] = useState<StreamStatus>("connecting");
  const [eventRefreshing, setEventRefreshing] = useState(false);
  const [streamAttempt, setStreamAttempt] = useState(0);
  const recoveryCount = useRef(0);
  const work = useRef<Promise<unknown>>(Promise.resolve());
  const generation = useRef(0);
  const enqueue = useCallback(<T,>(operation: () => Promise<T>): Promise<T> => {
    const next = work.current.then(operation, operation);
    work.current = next.catch(() => {});
    return next;
  }, []);
  const pending = useRef<Promise<boolean> | null>(null);
  const refetch = query.refetch;

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  useEffect(() => {
    if (!query.data) return;
    const ids = new Set(query.data.map((lead) => lead.id));
    const { known: nextKnown, added } = detectNewLeadIds(ids, known.current);
    known.current = nextKnown;
    setNewLeadIds((previous) => mergeUnseenLeads(previous, added, ids));
    if (added.length)
      toast.info(
        added.length === 1 ? "Llegó un nuevo lead" : `Llegaron ${added.length} nuevos leads`,
        { id: "new-leads", description: "Las consultas nuevas están marcadas en el panel." },
      );
  }, [query.data]);

  const markSeen = useCallback(
    (id?: string) =>
      setNewLeadIds((previous) => {
        if (!id) return previous.size ? new Set() : previous;
        if (!previous.has(id)) return previous;
        const next = new Set(previous);
        next.delete(id);
        return next;
      }),
    [],
  );
  const register = useCallback(
    (handler: SyncHandler, matches?: (change: PanelChange) => boolean) => {
      const registration = { handler, matches };
      handlers.current.add(registration);
      return () => {
        handlers.current.delete(registration);
      };
    },
    [],
  );
  const setLeads: LeadSyncContextValue["setLeads"] = useCallback(
    (value) => {
      generation.current++;
      // Cancelar una lectura previa evita sobrescribir una asignación recién confirmada.
      void client.cancelQueries({ queryKey: ["panel-leads", sessionKey] });
      client.setQueryData<Lead[]>(["panel-leads", sessionKey], (previous) =>
        typeof value === "function" ? value(previous ?? EMPTY) : value,
      );
    },
    [client, sessionKey],
  );

  const readSnapshot = useCallback(async () => {
    generation.current++;
    await client.cancelQueries({ queryKey: ["panel-leads", sessionKey] });
    const result = await refetch({ cancelRefetch: true });
    if (result.error) throw result.error;
  }, [client, sessionKey, refetch]);

  const invalidateLeads = useCallback(
    () => enqueue(readSnapshot).then(() => {}),
    [enqueue, readSnapshot],
  );

  const refreshSections = useCallback(async (changes?: PanelChange[]) => {
    const targets = [...handlers.current].filter(
      (registration) =>
        !changes || changes.some((change) => !registration.matches || registration.matches(change)),
    );
    const results = await Promise.allSettled(
      targets.map(({ handler }) =>
        Promise.resolve()
          .then(handler)
          .then((result) => {
            if (result === false) throw new Error("No se pudo actualizar una sección.");
          }),
      ),
    );
    const failure = results.find((result) => result.status === "rejected");
    if (failure?.status === "rejected") throw failure.reason;
  }, []);

  useEffect(() => {
    if (!online) {
      setStreamStatus("offline");
      return;
    }
    const controller = new AbortController();
    const changes = new Map<string, PanelChange>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let recoveryTimer: ReturnType<typeof setTimeout> | undefined;
    let reset = false;
    let stopped = false;
    let busy = false;
    const schedule = () => {
      if (stopped || document.hidden || busy || timer) return;
      timer = setTimeout(() => {
        timer = undefined;
        void flush();
      }, 250);
    };
    const flush = async () => {
      if (stopped || document.hidden || busy) return;
      busy = true;
      const batch = [...changes.values()];
      changes.clear();
      const snapshot =
        reset ||
        batch.length > 40 ||
        batch.some((change) => change.operation === "TRUNCATE" || change.resource === "agentes");
      reset = false;
      setEventRefreshing(true);
      try {
        await enqueue(async () => {
          if (stopped) return;
          if (snapshot) {
            const results = await Promise.allSettled([readSnapshot(), refreshSections()]);
            const failure = results.find((result) => result.status === "rejected");
            if (failure?.status === "rejected") throw failure.reason;
          } else {
            // Coalesce bursts, read each affected lead once, and publish the whole batch atomically.
            const revision = generation.current;
            const edits = await Promise.all(
              batch
                .filter((change) => change.resource === "leads" && change.id)
                .map(async (change) => {
                  if (change.operation === "DELETE") return { id: change.id!, lead: null };
                  try {
                    return {
                      id: change.id!,
                      lead: mapApiLeadToLead((await fetchLeadDetail(change.id!)).lead),
                    };
                  } catch (error) {
                    if (error instanceof Error && /no encontrado|not found/i.test(error.message))
                      return { id: change.id!, lead: null };
                    throw error;
                  }
                }),
            );
            if (stopped) return;
            if (edits.length) {
              if (
                revision !== generation.current ||
                !client.getQueryData(["panel-leads", sessionKey])
              ) {
                await readSnapshot();
              } else {
                client.setQueryData<Lead[]>(["panel-leads", sessionKey], (previous) =>
                  applyLeadEdits(previous ?? [], edits),
                );
                lastNetworkAt.current = Date.now();
              }
            }
            await refreshSections(batch);
          }
        });
        if (!stopped) {
          setManualError(null);
          recoveryCount.current = 0;
        }
      } catch (error) {
        if (!stopped && !(error instanceof SesionVencidaError)) {
          setManualError(new Error("Actualización pendiente. Usá Sincronizar para reintentar."));
          // Re-open the event subscription; its ready event requests a fresh complete snapshot.
          setStreamStatus("reconnecting");
          recoveryTimer = setTimeout(
            () => setStreamAttempt((attempt) => attempt + 1),
            Math.min(30_000, 1000 * 2 ** Math.min(recoveryCount.current++, 5)),
          );
        }
      } finally {
        busy = false;
        if (!stopped) setEventRefreshing(false);
        if (reset || changes.size) schedule();
      }
    };
    const visibility = () => {
      if (!document.hidden) {
        reset = true;
        schedule();
      }
    };
    document.addEventListener("visibilitychange", visibility);
    void listenPanelEvents({
      signal: controller.signal,
      onStatus: setStreamStatus,
      onReset: () => {
        reset = true;
        schedule();
      },
      onChange: (change) => {
        changes.set(`${change.resource}:${change.id ?? "all"}`, change);
        if (changes.size > 256) {
          changes.clear();
          reset = true;
        }
        schedule();
      },
    });
    return () => {
      stopped = true;
      controller.abort();
      clearTimeout(timer);
      clearTimeout(recoveryTimer);
      setEventRefreshing(false);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [online, client, sessionKey, enqueue, readSnapshot, refreshSections, streamAttempt]);

  const syncAll = useCallback((): Promise<boolean> => {
    if (pending.current) return pending.current;
    if (!onlineManager.isOnline() || !navigator.onLine) {
      toast.error("Sin conexión. Se sincronizará al recuperar internet.");
      return Promise.resolve(false);
    }
    setManualSyncing(true);
    setManualError(null);
    const task = enqueue(async () => {
      const results = await Promise.allSettled([readSnapshot(), refreshSections()]);
      const failed = results.filter((result) => result.status === "rejected");
      if (failed.length) {
        setManualError(new Error("Sincronización incompleta"));
        if (
          !failed.some(
            (result) => result.status === "rejected" && result.reason instanceof SesionVencidaError,
          )
        )
          toast.error("Sincronización incompleta", {
            description:
              "Conservamos los datos anteriores de las secciones que no se pudieron actualizar.",
          });
        return false;
      }
      toast.success("Sincronización completa", {
        description: "Leads y datos de esta pantalla actualizados.",
      });
      return true;
    }).finally(() => {
      pending.current = null;
      setManualSyncing(false);
    });
    pending.current = task;
    return task;
  }, [enqueue, readSnapshot, refreshSections]);

  return (
    <LeadSyncContext.Provider
      value={{
        leads,
        loading: query.isPending && !query.data,
        refreshing: query.isFetching || manualSyncing || eventRefreshing,
        online,
        error: query.error ?? manualError,
        lastSyncedAt: lastNetworkAt.current,
        newLeadIds,
        markSeen,
        setLeads,
        syncAll,
        invalidateLeads,
        register,
        streamStatus,
      }}
    >
      {children}
    </LeadSyncContext.Provider>
  );
}
