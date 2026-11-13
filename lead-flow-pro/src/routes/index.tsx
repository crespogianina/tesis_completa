import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Building2,
  ArrowRight,
  Loader2,
  MessageSquareText,
  ListChecks,
  PhoneCall,
} from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "MarketFlow – Consultas inmobiliarias" },
      {
        name: "description",
        content:
          "Dejanos tu consulta inmobiliaria (compra, venta o alquiler) y un asesor se comunica con vos. Prototipo académico de la UTN FRM.",
      },
    ],
  }),
});

// Endpoint de producción de WF-1 (requiere el workflow activo en n8n).
// "/webhook-test/..." solo responde mientras el editor de n8n está escuchando una ejecución de prueba.
// Se puede sobreescribir con VITE_WEBHOOK_URL en un archivo .env; si está vacía se usa el valor por defecto.
// En desarrollo se usa la ruta relativa, que Vite reenvía a n8n (ver vite.config.ts).
const WEBHOOK_URL =
  import.meta.env.VITE_WEBHOOK_URL ||
  (import.meta.env.DEV ? "/webhook/leads/ingest" : "http://localhost:5679/webhook/leads/ingest");
const TIMEOUT_MS = 15000;

// Límites de longitud (el backend no impone máximos; estos solo evitan envíos desmedidos).
const MAX = { nombre: 100, email: 254, telefono: 30, mensaje: 2000 } as const;

interface FormState {
  nombre: string;
  telefono: string;
  email: string;
  mensaje: string;
}

type FieldErrors = Partial<Record<keyof FormState | "contacto", string>>;

const initialState: FormState = {
  nombre: "",
  telefono: "",
  email: "",
  mensaje: "",
};

// Mismas reglas que el nodo Validar_payload de WF-1 (n8n).
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const limpiarTelefono = (tel: string) => tel.replace(/[\s\-+().]/g, "");

function validar(form: FormState): FieldErrors {
  const errors: FieldErrors = {};
  const email = form.email.trim();
  const tel = form.telefono.trim();

  if (!form.nombre.trim()) errors.nombre = "Ingresá tu nombre.";

  if (email && !EMAIL_REGEX.test(email)) errors.email = "Revisá el formato del email.";
  if (tel && !/^\d{7,15}$/.test(limpiarTelefono(tel))) {
    errors.telefono = "El teléfono debe tener entre 7 y 15 dígitos.";
  }
  if (!email && !tel) errors.contacto = "Dejanos al menos un email o un teléfono.";

  if (form.mensaje.trim().length < 3)
    errors.mensaje = "El mensaje debe tener al menos 3 caracteres.";
  return errors;
}

// El backend responde 400 con { status: "error", errores: "detalle | detalle" }.
async function leerDetalle400(res: Response): Promise<string | null> {
  try {
    const data: unknown = await res.json();
    if (!data || typeof data !== "object") return null;
    const errores = (data as { errores?: unknown }).errores;
    if (Array.isArray(errores)) return errores.map(String).join(" · ") || null;
    if (typeof errores === "string" && errores.trim()) return errores.split(" | ").join(" · ");
    return null;
  } catch {
    return null;
  }
}

function Index() {
  const [form, setForm] = useState<FormState>(initialState);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  const scrollToForm = () => {
    document.getElementById("contacto")?.scrollIntoView({ behavior: "smooth" });
  };

  const update = (field: keyof FormState, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    if (Object.keys(errors).length > 0) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        if (field === "email" || field === "telefono") delete next.contacto;
        return next;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const found = validar(form);
    setErrors(found);
    const first = Object.values(found)[0];
    if (first) {
      toast.error(first);
      return;
    }
    setLoading(true);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: form.nombre.trim(),
          telefono: form.telefono.trim(),
          email: form.email.trim(),
          mensaje: form.mensaje.trim(),
          canal: "web",
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        toast.success("¡Gracias! Recibimos tu consulta y te vamos a contactar.");
        setForm(initialState);
        setErrors({});
      } else if (res.status === 400) {
        const detalle = await leerDetalle400(res);
        console.error(`[lead-form] Datos rechazados (400): ${detalle ?? "sin detalle"}`);
        toast.error("No pudimos registrar tu consulta.", {
          description: detalle ?? "Revisá los datos e intentá de nuevo.",
        });
      } else if (res.status === 404) {
        // n8n responde 404 cuando el webhook no está registrado (workflow WF-1 inactivo).
        console.error(`[lead-form] Webhook no registrado (404): ${WEBHOOK_URL}`);
        toast.error(
          "El servicio de recepción de consultas no está disponible en este momento. Intentá más tarde.",
        );
      } else if (res.status >= 500) {
        console.error(`[lead-form] Error del servidor (${res.status}) en ${WEBHOOK_URL}`);
        toast.error(
          "Tuvimos un problema al registrar tu consulta. Intentá de nuevo en unos minutos.",
        );
      } else {
        console.error(`[lead-form] Respuesta inesperada (${res.status}) en ${WEBHOOK_URL}`);
        toast.error("No pudimos enviar tu mensaje. Revisá los datos e intentá de nuevo.");
      }
    } catch (err) {
      const timeout = err instanceof DOMException && err.name === "AbortError";
      console.error(`[lead-form] ${timeout ? "Timeout" : "Sin conexión"} con ${WEBHOOK_URL}`, err);
      toast.error(
        timeout
          ? "El servidor tardó demasiado en responder. Intentá de nuevo."
          : "No pudimos conectar con el servidor. Tu consulta no fue enviada; intentá de nuevo más tarde.",
      );
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  };

  const fieldError = (id: keyof FieldErrors) =>
    errors[id] ? (
      <p id={`${id}-error`} className="text-xs font-medium text-destructive">
        {errors[id]}
      </p>
    ) : null;

  const optional = <span className="font-normal text-muted-foreground"> (opcional)</span>;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster richColors position="top-center" />

      {/* Nav */}
      <header className="absolute top-0 left-0 right-0 z-20">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5 sm:px-6 sm:py-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">MarketFlow</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={scrollToForm}
            className="bg-card/60 backdrop-blur"
          >
            Contacto
          </Button>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-primary/5 via-background to-accent/40" />
        <div
          className="absolute inset-0 -z-10 opacity-[0.04]"
          style={{
            backgroundImage: "radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)",
            backgroundSize: "32px 32px",
          }}
        />
        <div className="mx-auto max-w-7xl px-4 pt-32 pb-20 sm:px-6 sm:pt-48 sm:pb-32">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card/50 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
              <Building2 className="h-3.5 w-3.5" />
              Consultas inmobiliarias · Mendoza
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
              Encontrá la propiedad
              <span className="block bg-gradient-to-r from-primary via-primary to-primary/60 bg-clip-text text-transparent">
                que estás buscando
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
              Contanos si querés comprar, vender o alquilar, en qué zona y con qué presupuesto. Tu
              consulta queda registrada y un asesor se comunica con vos.
            </p>
            <div className="mt-10 flex justify-center">
              <Button size="lg" onClick={scrollToForm} className="group h-12 px-8 text-base">
                Hacer una consulta
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
            </div>
          </div>

          {/* Cómo funciona */}
          <div className="mx-auto mt-20 grid max-w-4xl grid-cols-1 gap-8 sm:grid-cols-3">
            {[
              {
                icon: MessageSquareText,
                title: "Dejanos tu consulta",
                desc: "Con tus palabras: qué buscás, dónde y para cuándo.",
              },
              {
                icon: ListChecks,
                title: "La ordenamos",
                desc: "Registramos los datos clave para que no se pierda nada.",
              },
              {
                icon: PhoneCall,
                title: "Te contactamos",
                desc: "Un asesor te escribe o te llama para seguir.",
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Form */}
      <section id="contacto" className="scroll-mt-4 border-t bg-muted/30 py-20 sm:py-32">
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Hablemos de tu próxima propiedad
            </h2>
            <p className="mt-4 text-muted-foreground">
              Dejanos tus datos y un asesor se va a poner en contacto con vos.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-10 space-y-5 rounded-2xl border bg-card p-6 shadow-sm sm:mt-12 sm:p-10"
          >
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre completo</Label>
              <Input
                id="nombre"
                autoComplete="name"
                value={form.nombre}
                maxLength={MAX.nombre}
                onChange={(e) => update("nombre", e.target.value)}
                placeholder="Ej. María González"
                aria-invalid={!!errors.nombre}
                aria-describedby={errors.nombre ? "nombre-error" : undefined}
                required
              />
              {fieldError("nombre")}
            </div>

            <fieldset className="space-y-3">
              <legend className="text-sm text-muted-foreground">
                Completá al menos uno de los dos medios de contacto.
              </legend>
              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="telefono">Teléfono{optional}</Label>
                  <Input
                    id="telefono"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={form.telefono}
                    maxLength={MAX.telefono}
                    onChange={(e) => update("telefono", e.target.value)}
                    placeholder="+54 9 261 555-1234"
                    aria-invalid={!!(errors.telefono || errors.contacto)}
                    aria-describedby={
                      errors.telefono
                        ? "telefono-error"
                        : errors.contacto
                          ? "contacto-error"
                          : undefined
                    }
                  />
                  {fieldError("telefono")}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Correo electrónico{optional}</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    value={form.email}
                    maxLength={MAX.email}
                    onChange={(e) => update("email", e.target.value)}
                    placeholder="tu@email.com"
                    aria-invalid={!!(errors.email || errors.contacto)}
                    aria-describedby={
                      errors.email ? "email-error" : errors.contacto ? "contacto-error" : undefined
                    }
                  />
                  {fieldError("email")}
                </div>
              </div>
              {fieldError("contacto")}
            </fieldset>

            <div className="space-y-2">
              <Label htmlFor="mensaje">Mensaje</Label>
              <Textarea
                id="mensaje"
                value={form.mensaje}
                maxLength={MAX.mensaje}
                onChange={(e) => update("mensaje", e.target.value)}
                placeholder="Contanos qué tipo de propiedad buscás, en qué zona y con qué presupuesto..."
                rows={5}
                aria-invalid={!!errors.mensaje}
                aria-describedby={errors.mensaje ? "mensaje-error" : "mensaje-ayuda"}
                required
              />
              {errors.mensaje ? (
                fieldError("mensaje")
              ) : (
                <p id="mensaje-ayuda" className="text-xs text-muted-foreground">
                  Mínimo 3 caracteres.
                </p>
              )}
            </div>

            <Button type="submit" size="lg" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                "Enviar consulta"
              )}
            </Button>

            <p className="text-center text-xs leading-relaxed text-muted-foreground">
              Usamos tus datos solo para responder esta consulta, conforme a la Ley 25.326 de
              Protección de Datos Personales. Podés pedir que los corrijamos o eliminemos.
            </p>
          </form>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-4 text-center text-sm text-muted-foreground sm:px-6">
          MarketFlow · Prototipo académico — Tecnicatura Universitaria en Programación, UTN FRM.
          Datos de demostración.
        </div>
      </footer>
    </div>
  );
}
