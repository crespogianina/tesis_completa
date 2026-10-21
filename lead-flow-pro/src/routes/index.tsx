import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Building2, ArrowRight, Loader2, MapPin, Shield, Sparkles } from "lucide-react";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "MarketFlow — Encuentra tu propiedad ideal" },
      {
        name: "description",
        content:
          "MarketFlow es el sistema de gestión inmobiliaria que conecta a compradores con la propiedad de sus sueños. Solicita información hoy.",
      },
    ],
  }),
});

// Endpoint de producción de WF-1 (requiere el workflow activo en n8n).
// "/webhook-test/..." solo responde mientras el editor de n8n está escuchando una ejecución de prueba.
// Se puede sobreescribir con VITE_WEBHOOK_URL en un archivo .env.
const WEBHOOK_URL =
  import.meta.env.VITE_WEBHOOK_URL ??
  (import.meta.env.DEV ? "/webhook/leads/ingest" : "http://localhost:5679/webhook/leads/ingest");
const TIMEOUT_MS = 15000;

interface FormState {
  nombre: string;
  telefono: string;
  email: string;
  mensaje: string;
}

const initialState: FormState = {
  nombre: "",
  telefono: "",
  email: "",
  mensaje: "",
};

function Index() {
  const [form, setForm] = useState<FormState>(initialState);
  const [loading, setLoading] = useState(false);

  const scrollToForm = () => {
    document.getElementById("contacto")?.scrollIntoView({ behavior: "smooth" });
  };

  const validate = (): string | null => {
    if (!form.nombre.trim()) return "El nombre es obligatorio.";
    if (!form.telefono.trim()) return "El teléfono es obligatorio.";
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email.trim())) return "Ingresa un email válido.";
    if (form.mensaje.trim().length < 3) return "El mensaje debe tener mínimo 3 caracteres.";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const error = validate();
    if (error) {
      toast.error(error);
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
          canal: "landing_page_lovable",
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        toast.success("¡Gracias! Te contactaremos muy pronto.");
        setForm(initialState);
      } else if (res.status === 404) {
        // n8n responde 404 cuando el webhook no está registrado (workflow WF-1 inactivo).
        console.error(`[lead-form] Webhook no registrado (404): ${WEBHOOK_URL}`);
        toast.error(
          "El servicio de recepción de consultas no está disponible en este momento. Intenta más tarde.",
        );
      } else if (res.status >= 500) {
        console.error(`[lead-form] Error del servidor (${res.status}) en ${WEBHOOK_URL}`);
        toast.error("Tuvimos un problema al registrar tu consulta. Intenta de nuevo en unos minutos.");
      } else {
        console.error(`[lead-form] Respuesta inesperada (${res.status}) en ${WEBHOOK_URL}`);
        toast.error("No pudimos enviar tu mensaje. Revisa los datos e intenta de nuevo.");
      }
    } catch (err) {
      const timeout = err instanceof DOMException && err.name === "AbortError";
      console.error(`[lead-form] ${timeout ? "Timeout" : "Sin conexión"} con ${WEBHOOK_URL}`, err);
      toast.error(
        timeout
          ? "El servidor tardó demasiado en responder. Intenta de nuevo."
          : "No pudimos conectar con el servidor. Tu consulta no fue enviada; intenta de nuevo más tarde.",
      );
    } finally {
      clearTimeout(timer);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Toaster richColors position="top-center" />

      {/* Nav */}
      <header className="absolute top-0 left-0 right-0 z-20">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-6">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold tracking-tight">MarketFlow</span>
          </div>
          <Button variant="ghost" onClick={scrollToForm} className="hidden sm:inline-flex">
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
        <div className="mx-auto max-w-7xl px-6 pt-40 pb-24 sm:pt-48 sm:pb-32">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border bg-card/50 px-4 py-1.5 text-xs font-medium text-muted-foreground backdrop-blur">
              <Sparkles className="h-3.5 w-3.5" />
              Gestión inmobiliaria inteligente
            </div>
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl lg:text-7xl">
              Encuentra la propiedad
              <span className="block bg-gradient-to-r from-primary via-primary to-primary/60 bg-clip-text text-transparent">
                ideal para ti
              </span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
              MarketFlow simplifica tu búsqueda. Conectamos compradores con asesores expertos para
              encontrar el hogar de tus sueños en menos tiempo y sin complicaciones.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Button size="lg" onClick={scrollToForm} className="group h-12 px-8 text-base">
                Quiero más información
                <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
              </Button>
              <p className="text-sm text-muted-foreground">Respuesta en menos de 24 horas</p>
            </div>
          </div>

          {/* Trust strip */}
          <div className="mx-auto mt-20 grid max-w-4xl grid-cols-1 gap-8 sm:grid-cols-3">
            {[
              { icon: MapPin, title: "+1.200 propiedades", desc: "En las mejores zonas" },
              { icon: Shield, title: "Asesoría confiable", desc: "Equipo certificado" },
              { icon: Sparkles, title: "Proceso simple", desc: "100% digital" },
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
      <section id="contacto" className="border-t bg-muted/30 py-24 sm:py-32">
        <div className="mx-auto max-w-2xl px-6">
          <div className="text-center">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Hablemos de tu próxima propiedad
            </h2>
            <p className="mt-4 text-muted-foreground">
              Déjanos tus datos y un asesor se pondrá en contacto contigo.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="mt-12 space-y-5 rounded-2xl border bg-card p-8 shadow-sm sm:p-10"
          >
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre completo</Label>
              <Input
                id="nombre"
                value={form.nombre}
                onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                placeholder="Ej. María González"
                required
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="telefono">Teléfono</Label>
                <Input
                  id="telefono"
                  type="tel"
                  inputMode="tel"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  placeholder="+52 555 123 4567"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Correo electrónico</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="tu@email.com"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="mensaje">Mensaje</Label>
              <Textarea
                id="mensaje"
                value={form.mensaje}
                onChange={(e) => setForm({ ...form, mensaje: e.target.value })}
                placeholder="Cuéntanos qué tipo de propiedad buscas..."
                rows={5}
                minLength={3}
                required
              />
              <p className="text-xs text-muted-foreground">Mínimo 3 caracteres.</p>
            </div>

            <Button type="submit" size="lg" disabled={loading} className="w-full">
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Enviando...
                </>
              ) : (
                "Enviar solicitud"
              )}
            </Button>

            <p className="text-center text-xs text-muted-foreground">
              Al enviar aceptas ser contactado por nuestro equipo.
            </p>
          </form>
        </div>
      </section>

      <footer className="border-t py-8">
        <div className="mx-auto max-w-7xl px-6 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} MarketFlow. Todos los derechos reservados.
        </div>
      </footer>
    </div>
  );
}
