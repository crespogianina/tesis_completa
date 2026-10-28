import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import ts from "typescript";
const compile = (file) =>
  ts.transpileModule(fs.readFileSync(new URL(file, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  }).outputText;
const url = (source) => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;
const source = compile("../src/lib/panel-events.ts").replace(
  /import \{ getSesion, logout \} from "@\/lib\/auth";/,
  "const getSesion = () => globalThis.__session; const logout = () => { globalThis.__session = null; };",
);
const { SseParser, parseChange, matchesScope, listenPanelEvents } = await import(url(source));
const { applyLeadEdits } = await import(url(compile("../src/lib/lead-updates.ts")));

test("SSE chunks, CRLF, heartbeat comments and multiline data are parsed without losing events", () => {
  const events = [];
  const parser = new SseParser((event, data) => events.push([event, data]));
  for (const chunk of [
    ": keep",
    "alive\r\n\r\nevent: rea",
    "dy\r\ndata: {}\r",
    '\n\r\nevent: change\ndata: {\ndata: "id":"7"}\n\n',
  ])
    parser.feed(chunk);
  assert.deepEqual(events, [
    ["ready", "{}"],
    ["change", '{\n"id":"7"}'],
  ]);
});

test("only validated resources and string identifiers enter the application", () => {
  assert.equal(
    parseChange('{"resource":"leads","operation":"UPDATE","id":"9007199254740999"}').id,
    "9007199254740999",
  );
  for (const value of [
    "{}",
    '{"resource":"unknown","operation":"INSERT"}',
    '{"resource":"leads","operation":"UPDATE","id":4}',
  ])
    assert.throws(() => parseChange(value));
});

test("only sections related to the changed record are selected; truncate/reset can invalidate all", () => {
  const lead = { resources: ["leads", "lead-detail", "propiedades"], leadId: "7" };
  assert.equal(matchesScope({ resource: "leads", operation: "UPDATE", id: "8" }, lead), false);
  assert.equal(
    matchesScope({ resource: "lead-detail", operation: "INSERT", id: "40", lead_id: "7" }, lead),
    true,
  );
  assert.equal(matchesScope({ resource: "propiedades", operation: "UPDATE", id: "8" }, lead), true);
  assert.equal(matchesScope({ resource: "agentes", operation: "UPDATE", id: "7" }, lead), false);
  assert.equal(
    matchesScope(
      { resource: "propiedades", operation: "UPDATE", id: "8" },
      { resources: ["propiedades"], propertyId: "9" },
    ),
    false,
  );
  assert.equal(
    matchesScope(
      { resource: "propiedades", operation: "TRUNCATE" },
      { resources: ["propiedades"], propertyId: "9" },
    ),
    true,
  );
});

test("incremental edits preserve unrelated leads and replace an existing id without duplicates", () => {
  const a = { id: "1", name: "A" },
    b = { id: "2", name: "B" };
  const result = applyLeadEdits(
    [a, b],
    [
      { id: "2", lead: { ...b, name: "Updated" } },
      { id: "3", lead: { id: "3", name: "New" } },
    ],
  );
  assert.equal(result[0], a);
  assert.deepEqual(
    result.map((lead) => lead.name),
    ["A", "Updated", "New"],
  );
  assert.deepEqual(
    applyLeadEdits(result, [{ id: "2", lead: null }]).map((lead) => lead.id),
    ["1", "3"],
  );
  assert.equal(b.name, "B");
});

test("stream authenticates in a header, receives a change and stops cleanly on navigation", async () => {
  const originalFetch = globalThis.fetch;
  const controller = new AbortController();
  globalThis.__session = { token: "fake-test-session" };
  const changes = [],
    states = [];
  let resets = 0;
  globalThis.fetch = async (endpoint, options) => {
    assert.equal(endpoint, "/api/events");
    assert.equal(options.headers.Authorization, "Bearer fake-test-session");
    const bytes = new TextEncoder().encode(
      'event: ready\ndata: {}\n\nevent: change\ndata: {"resource":"leads","operation":"INSERT","id":"7"}\n\n',
    );
    return new Response(
      new ReadableStream({
        start(output) {
          output.enqueue(bytes);
        },
      }),
      { headers: { "content-type": "text/event-stream" } },
    );
  };
  try {
    await listenPanelEvents({
      signal: controller.signal,
      onStatus: (status) => states.push(status),
      onReset: () => resets++,
      onChange: (change) => {
        changes.push(change);
        controller.abort();
      },
    });
    assert.equal(resets, 1);
    assert.equal(changes[0].id, "7");
    assert.deepEqual(states, ["connecting", "live"]);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("a revoked session closes the stream without retrying or disclosing the token in a URL", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.__session = { token: "fake-test-session" };
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return new Response(null, { status: 401 });
  };
  try {
    await listenPanelEvents({
      signal: new AbortController().signal,
      onStatus() {},
      onReset() {},
      onChange() {},
    });
    assert.equal(globalThis.__session, null);
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
