import type { Lead } from "@/lib/leads-data";
/** La primera sincronización establece la base; no convierte todo el historial en novedades. */
export function detectNewLeadIds(current: ReadonlySet<string>, known: ReadonlySet<string> | null) {
  return {
    known: new Set([...(known ?? []), ...current]),
    added: known === null ? [] : [...current].filter((id) => !known.has(id)),
  };
}

/** Conserva las marcas hasta leerlas; elimina las de consultas que ya no existen. */
export function mergeUnseenLeads(
  previous: ReadonlySet<string>,
  added: readonly string[],
  current: ReadonlySet<string>,
): ReadonlySet<string> {
  const next = new Set([...previous, ...added].filter((id) => current.has(id)));
  return next.size === previous.size && [...next].every((id) => previous.has(id)) ? previous : next;
}

/** Incremental events replace/remove only the affected records. */
export function applyLeadEdits(
  previous: readonly Lead[],
  edits: readonly { id: string; lead: Lead | null }[],
): Lead[] {
  const updated = new Map(previous.map((lead) => [lead.id, lead]));
  for (const edit of edits) {
    if (edit.lead) updated.set(edit.id, edit.lead);
    else updated.delete(edit.id);
  }
  return [...updated.values()];
}
