import type { Lead } from "@/lib/leads-data";
import { atrasado, ORDEN_PRIORIDAD } from "@/lib/lead-ui";

const normalizar = (texto: string) =>
  texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();

export function coincideBusqueda(lead: Lead, busqueda: string) {
  const q = normalizar(busqueda.trim());
  const digitos = q.replace(/\D/g, "");
  return (
    !q ||
    normalizar(`${lead.name} ${lead.email} ${lead.location} ${lead.agent ?? ""}`).includes(q) ||
    (digitos.length >= 3 && lead.phone.replace(/\D/g, "").includes(digitos))
  );
}

export function ordenDeTrabajo(a: Lead, b: Lead) {
  return (
    Number(atrasado(b)) - Number(atrasado(a)) ||
    ORDEN_PRIORIDAD[a.intent] - ORDEN_PRIORIDAD[b.intent] ||
    a.createdAt.localeCompare(b.createdAt)
  );
}
