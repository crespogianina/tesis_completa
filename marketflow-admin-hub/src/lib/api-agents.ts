import { WEBHOOKS } from "@/lib/config";
import { api, type Rol } from "@/lib/auth";

/** Agente comercial (tabla `agentes`, WF-7). */
export interface Agent {
  id: number;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: Rol;
  activo: boolean;
  /** Tiene contraseña: puede iniciar sesión en el panel. */
  puede_ingresar: boolean;
  /** Leads asignados que no están cerrados ni perdidos. */
  leads_activos: number;
}

export async function fetchAgents(): Promise<Agent[]> {
  const data = await api<{ agentes: Agent[] }>(WEBHOOKS.obtenerAgentes);
  return data.agentes ?? [];
}

export interface AgentInput {
  id?: number;
  nombre: string;
  email: string;
  telefono?: string;
  rol: Rol;
  activo: boolean;
  /** Vacío = mantener la contraseña actual. */
  password?: string;
}

export async function saveAgent(input: AgentInput): Promise<Agent> {
  const data = await api<{ agente: Agent }>(WEBHOOKS.guardarAgente, {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.agente;
}
