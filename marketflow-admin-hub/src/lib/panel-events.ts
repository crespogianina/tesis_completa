import { getSesion, logout } from "@/lib/auth";

export type PanelResource = "leads" | "lead-detail" | "propiedades" | "agentes";
export type StreamStatus = "connecting" | "live" | "reconnecting" | "offline";
export interface PanelChange {
  resource: PanelResource;
  operation: "INSERT" | "UPDATE" | "DELETE" | "TRUNCATE";
  id?: string;
  lead_id?: string;
}
export interface SyncScope {
  resources: readonly PanelResource[];
  leadId?: string;
  propertyId?: string;
}

export function matchesScope(change: PanelChange, scope?: SyncScope): boolean {
  if (!scope) return true;
  if (!scope.resources.includes(change.resource)) return false;
  if (change.operation === "TRUNCATE") return true;
  if (scope.leadId && (change.resource === "leads" || change.resource === "lead-detail")) {
    const id = change.resource === "leads" ? change.id : change.lead_id;
    return !id || id === scope.leadId;
  }
  return !(
    scope.propertyId &&
    change.resource === "propiedades" &&
    change.id &&
    change.id !== scope.propertyId
  );
}

/** SSE frames may span network chunks, use CRLF, comments or multiple data lines. */
export class SseParser {
  private buffer = "";
  constructor(private emit: (event: string, data: string) => void) {}
  feed(chunk: string) {
    this.buffer += chunk;
    if (this.buffer.length > 65_536) throw new Error("Evento demasiado grande");
    let boundary: RegExpExecArray | null;
    while ((boundary = /\r?\n\r?\n/.exec(this.buffer))) {
      const block = this.buffer.slice(0, boundary.index);
      this.buffer = this.buffer.slice(boundary.index + boundary[0].length);
      let event = "message";
      const data: string[] = [];
      for (const line of block.split(/\r?\n/)) {
        if (line.startsWith("event:")) event = line.slice(6).replace(/^ /, "");
        if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
      }
      if (data.length) this.emit(event, data.join("\n"));
    }
  }
}

export function parseChange(text: string): PanelChange {
  const value = JSON.parse(text) as PanelChange;
  if (
    !value ||
    !["leads", "lead-detail", "propiedades", "agentes"].includes(value.resource) ||
    !["INSERT", "UPDATE", "DELETE", "TRUNCATE"].includes(value.operation)
  )
    throw new Error("Evento inválido");
  for (const id of [value.id, value.lead_id])
    if (id !== undefined && (typeof id !== "string" || !/^\d{1,20}$/.test(id)))
      throw new Error("Identificador inválido");
  return value;
}

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener("abort", finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener("abort", finish, { once: true });
  });
}

/** Fetch keeps the existing Bearer session out of URLs and access logs. */
export async function listenPanelEvents({
  signal,
  onStatus,
  onChange,
  onReset,
}: {
  signal: AbortSignal;
  onStatus: (status: StreamStatus) => void;
  onChange: (change: PanelChange) => void;
  onReset: () => void;
}) {
  let failures = 0;
  while (!signal.aborted) {
    const session = getSesion();
    if (!session) return;
    const connection = new AbortController();
    const combined = AbortSignal.any([signal, connection.signal]);
    let watchdog: ReturnType<typeof setTimeout> | undefined;
    const touch = () => {
      clearTimeout(watchdog);
      watchdog = setTimeout(() => connection.abort(), 45_000);
    };
    let reader: ReadableStreamDefaultReader<Uint8Array> | undefined;
    try {
      onStatus(failures ? "reconnecting" : "connecting");
      touch();
      const response = await fetch("/api/events", {
        headers: { Authorization: `Bearer ${session.token}`, Accept: "text/event-stream" },
        cache: "no-store",
        signal: combined,
      });
      if (response.status === 401) {
        logout();
        return;
      }
      if (
        !response.ok ||
        !response.body ||
        !response.headers.get("content-type")?.includes("text/event-stream")
      )
        throw new Error("Canal de eventos no disponible");
      const decoder = new TextDecoder();
      const parser = new SseParser((event, data) => {
        if (event === "auth-expired") {
          logout();
          connection.abort();
          return;
        }
        if (event === "unavailable") throw new Error("Canal reconectando");
        if (event === "ready" || event === "reset") {
          failures = 0;
          onStatus("live");
          onReset();
        }
        if (event === "change") onChange(parseChange(data));
      });
      reader = response.body.getReader();
      while (!combined.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        touch();
        parser.feed(decoder.decode(value, { stream: true }));
      }
    } catch {
      // Disconnections are visible in the status indicator and recovered with a full snapshot.
    } finally {
      clearTimeout(watchdog);
      connection.abort();
      await reader?.cancel().catch(() => {});
    }
    if (signal.aborted || !getSesion()) return;
    onStatus("reconnecting");
    await wait(Math.min(30_000, 1000 * 2 ** Math.min(failures++, 5)) + Math.random() * 300, signal);
  }
}
