import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";

import appCss from "../styles.css?url";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Página no encontrada</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          La página que buscás no existe o se movió.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Ir al inicio
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          No se pudo cargar la página
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Ocurrió un error. Probá recargar o volver al inicio.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Reintentar
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Ir al inicio
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "MarketFlow · Panel" },
      { name: "description", content: "Panel de gestión de leads inmobiliarios de MarketFlow" },
      { name: "robots", content: "noindex" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { LeadSyncProvider } from "@/components/LeadSyncProvider";
import { LeadSyncStatus } from "@/components/LeadSyncStatus";
import { AppSidebar } from "@/components/AppSidebar";
import { Toaster } from "@/components/ui/sonner";
import { LoginScreen } from "@/components/LoginScreen";
import { useSesion } from "@/lib/auth";
import { Loader2 } from "lucide-react";

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const section = pathname.startsWith("/leads/")
    ? "Ficha del lead"
    : pathname.startsWith("/propiedades/")
      ? "Detalle de la propiedad"
      : ({
          "/": "Resumen general",
          "/bandeja": "Mi bandeja",
          "/leads": "Leads",
          "/propiedades": "Propiedades",
          "/equipo": "Equipo",
          "/reportes": "Reportes",
          "/agentes": "Agentes",
        }[pathname] ?? "Panel de gestión");
  const { sesion, listo } = useSesion();

  if (!listo) {
    return (
      <div className="min-h-screen flex items-center justify-center text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (!sesion) {
    return (
      <>
        <LoginScreen />
        <Toaster />
      </>
    );
  }

  return (
    <QueryClientProvider client={queryClient}>
      <LeadSyncProvider key={sesion.token} sessionKey={`${sesion.usuario.id}:${sesion.expira}`}>
        <SidebarProvider>
          <div className="min-h-dvh flex w-full bg-background">
            <a
              href="#contenido"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3"
            >
              Saltar al contenido
            </a>
            <AppSidebar />
            <div className="flex-1 flex flex-col min-w-0">
              <header className="h-16 shrink-0 flex items-center gap-3 border-b bg-card/95 px-4 sm:px-6 sticky top-0 z-20 backdrop-blur">
                <SidebarTrigger />
                <div className="h-5 w-px bg-border" />
                <h1 className="min-w-0 truncate text-sm font-semibold text-foreground">
                  {section}
                </h1>
                <LeadSyncStatus />
              </header>
              <main id="contenido" tabIndex={-1} className="flex flex-1 min-w-0 flex-col">
                <Outlet />
              </main>
            </div>
          </div>
          <Toaster />
        </SidebarProvider>
      </LeadSyncProvider>
    </QueryClientProvider>
  );
}
