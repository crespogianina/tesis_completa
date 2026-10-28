import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import ts from "typescript";

const compile = (file) =>
  ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
const moduleUrl = (source) =>
  `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const { detectNewLeadIds, mergeUnseenLeads } = await import(
  moduleUrl(compile("../src/lib/lead-updates.ts"))
);

test("el historial inicial no se anuncia como nuevo; varias consultas nuevas se identifican una sola vez", () => {
  const baseline = detectNewLeadIds(new Set(["1", "2"]), null);
  assert.deepEqual(baseline.added, []);
  const next = detectNewLeadIds(new Set(["4", "1", "2", "3"]), baseline.known);
  assert.deepEqual(next.added, ["4", "3"]);
  assert.deepEqual(detectNewLeadIds(new Set(["1", "2", "3", "4"]), next.known).added, []);
});

test("leer una consulta no vuelve a marcarla nueva al sincronizar; una eliminada deja de mostrarse", () => {
  const known = new Set(["1", "2", "3"]);
  const read = new Set(["3"]); // el usuario ya abrió la 2
  const next = detectNewLeadIds(new Set(["1", "2", "3", "4"]), known);
  assert.deepEqual(
    [...mergeUnseenLeads(read, next.added, new Set(["1", "2", "3", "4"]))],
    ["3", "4"],
  );
  assert.deepEqual([...mergeUnseenLeads(new Set(["3", "4"]), [], new Set(["1", "2", "4"]))], ["4"]);
  assert.deepEqual(detectNewLeadIds(new Set(["3"]), next.known).added, []);
});

test("sin novedades se conserva la referencia de marcas para evitar actualizaciones innecesarias", () => {
  const unseen = new Set(["3"]);
  assert.equal(mergeUnseenLeads(unseen, [], new Set(["1", "3"])), unseen);
});

// Se ejecuta la función real de paginación con un transporte simulado, sin tocar datos ni red.
const source = compile("../src/lib/api-leads.ts")
  .replace(
    /import \{ WEBHOOKS \} from "@\/lib\/config";/,
    'const WEBHOOKS = { obtenerLeads: "https://sync.test/leads" };',
  )
  .replace(
    /import \{ api \} from "@\/lib\/auth";/,
    "const api = (...args) => globalThis.__leadSyncApi(...args);",
  );
const { fetchAllLeads } = await import(moduleUrl(source));
const make = (id) => ({
  id: String(id),
  nombre_cliente: `Cliente ${id}`,
  fecha_creacion: "2026-10-22T10:00:00Z",
  canal: "web",
  estado: "nuevo",
  prioridad: "media",
});

test("la sincronizacion completa pagina, evita cache y no duplica leads que cambian de pagina", async () => {
  const calls = [];
  globalThis.__leadSyncApi = async (url, init) => {
    calls.push(url);
    assert.equal(init.cache, "no-store");
    assert.ok(init.signal instanceof AbortSignal);
    return {
      leads:
        calls.length === 1
          ? Array.from({ length: 200 }, (_, i) => make(i))
          : [make(199), make(200)],
    };
  };
  const all = await fetchAllLeads();
  assert.equal(all.length, 201);
  assert.ok(calls[0].endsWith("limit=200&offset=0"));
  assert.ok(calls[1].endsWith("limit=200&offset=200"));
});

test("si falla una pagina, no se publica una lista parcial como sincronizacion completa", async () => {
  let call = 0;
  globalThis.__leadSyncApi = async () => {
    if (++call === 1) return { leads: Array.from({ length: 200 }, (_, i) => make(i)) };
    throw new Error("servidor no disponible");
  };
  await assert.rejects(fetchAllLeads(), /servidor no disponible/);
});

test("una lectura cancelada propaga la cancelacion y no produce datos nuevos", async () => {
  const controller = new AbortController();
  controller.abort();
  globalThis.__leadSyncApi = async (_url, init) => {
    init.signal.throwIfAborted();
  };
  await assert.rejects(fetchAllLeads(controller.signal), { name: "AbortError" });
});

test("una respuesta incompleta no borra los leads como si fuera una lista vacia", async () => {
  globalThis.__leadSyncApi = async () => ({});
  await assert.rejects(fetchAllLeads(), /Respuesta inv/);
});
