// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - tanstackStart, viteReact, tailwindcss, tsConfigPaths, cloudflare (build-only),
//     componentTagger (dev-only), VITE_* env injection, @ path alias, React/TanStack dedupe,
//     error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... } }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
// @cloudflare/vite-plugin builds from this — wrangler.jsonc main alone is insufficient.
// En desarrollo, /webhook se reenvía a n8n (http://localhost:5679): el navegador habla con un solo
// origen y no hace falta CORS. VITE_N8N_URL permite apuntar a otro n8n.
export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    server: {
      proxy: {
        "/api/events": {
          target: process.env.REALTIME_URL ?? "http://127.0.0.1:5680",
          changeOrigin: true,
          timeout: 0,
          proxyTimeout: 0,
        },
        "/webhook": {
          target: process.env.N8N_PROXY_TARGET ?? "http://localhost:5679",
          changeOrigin: true,
        },
      },
    },
  },
});
