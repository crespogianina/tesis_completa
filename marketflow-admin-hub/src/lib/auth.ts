// Sesión del panel. El back (WF-7, POST /webhook/auth/login) emite un token firmado que vence a las 12 h.
// El token se guarda en localStorage para no pedir el login en cada recarga; si el back responde 401
// (sesión vencida o inválida) se borra y se vuelve a la pantalla de login.
import { useSyncExternalStore } from "react";
import { WEBHOOKS } from "@/lib/config";

export type Rol = "admin" | "agente";

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: Rol;
}

export interface Sesion {
  token: string;
  expira: string;
  usuario: Usuario;
}

const CLAVE = "marketflow.sesion";
let actual: Sesion | null = null;
let cargada = false;
const oyentes = new Set<() => void>();

function leer(): Sesion | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CLAVE);
    if (!raw) return null;
    const s = JSON.parse(raw) as Sesion;
    if (!s?.token || !s.usuario || new Date(s.expira).getTime() <= Date.now()) return null;
    return s;
  } catch {
    return null;
  }
}

function guardar(s: Sesion | null) {
  actual = s;
  try {
    if (s) window.localStorage.setItem(CLAVE, JSON.stringify(s));
    else window.localStorage.removeItem(CLAVE);
  } catch {
    // Sin almacenamiento disponible (modo privado): la sesión dura mientras la pestaña esté abierta.
  }
  oyentes.forEach((f) => f());
}

export function getSesion(): Sesion | null {
  if (!cargada && typeof window !== "undefined") {
    actual = leer();
    cargada = true;
  }
  if (actual && new Date(actual.expira).getTime() <= Date.now()) actual = null;
  return actual;
}

function suscribir(f: () => void) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** Sesión actual. En el servidor (SSR) siempre es null; `listo` indica que ya se leyó en el navegador. */
export function useSesion(): { sesion: Sesion | null; listo: boolean } {
  const sesion = useSyncExternalStore(suscribir, getSesion, () => null);
  const listo = useSyncExternalStore(
    suscribir,
    () => true,
    () => false,
  );
  return { sesion, listo };
}

export class SesionVencidaError extends Error {
  constructor() {
    super("Tu sesión venció. Volvé a iniciar sesión.");
  }
}

export async function login(email: string, password: string): Promise<Sesion> {
  let res: Response;
  try {
    res = await fetch(WEBHOOKS.login, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
  } catch (err) {
    throw new Error(
      "No se pudo conectar con el servidor. Verificá que el sistema esté levantado.",
      { cause: err },
    );
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.token) {
    throw new Error(
      res.status === 404
        ? "El servicio de login (WF-7) no está activo en n8n."
        : (data?.error ?? `Error ${res.status} al iniciar sesión.`),
    );
  }
  const s: Sesion = { token: data.token, expira: data.expira, usuario: data.usuario };
  guardar(s);
  return s;
}

export function logout() {
  guardar(null);
}

/**
 * fetch autenticado contra el back. Agrega el token y, si el back responde 401, cierra la sesión.
 * Devuelve el JSON de la respuesta; lanza Error con el mensaje del back si no es 2xx.
 */
export async function api<T = unknown>(url: string, init: RequestInit = {}): Promise<T> {
  const s = getSesion();
  if (!s) {
    logout();
    throw new SesionVencidaError();
  }
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${s.token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  const requestSignal =
    init.signal ??
    ((init.method ?? "GET").toUpperCase() === "GET" ? AbortSignal.timeout(30_000) : undefined);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: requestSignal, headers });
  } catch (err) {
    if (requestSignal?.aborted) throw err;
    throw new Error("No se pudo conectar con n8n. Verificá que Docker esté levantado.", {
      cause: err,
    });
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    logout();
    throw new SesionVencidaError();
  }
  if (!res.ok) {
    const msg = (data as { error?: string })?.error;
    throw new Error(
      msg ??
        (res.status === 404
          ? "El servicio no está activo en n8n."
          : `El servidor respondió con error ${res.status}.`),
    );
  }
  return data as T;
}
