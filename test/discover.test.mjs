// Modern and legacy protocol tests over stdio. No live requests are sent.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";
import { createServer, VERSION } from "../build/server.js";
import { DualEraStdioTransport } from "../build/dual-stdio.js";
import { DISCLAIMER } from "../build/info.js";

const entry = new URL("../build/index.js", import.meta.url).href;
const P = "io.modelcontextprotocol/protocolVersion";
const C = "io.modelcontextprotocol/clientCapabilities";
const I = "io.modelcontextprotocol/clientInfo";
const meta = (version = "2026-07-28") => ({
  [P]: version,
  [C]: {},
  [I]: { name: "discover-test", version: "1.0.0" },
});
const identity = { name: "ai-advisory-committee", version: VERSION };
const children = new Set();

function start() {
  const launcher = `globalThis.fetch = () => {
    console.error("Unexpected network request");
    process.exit(2);
  };
  await import(${JSON.stringify(entry)});`;
  const env = { ...process.env, AI_ADVISORY_ALLOW_TEST: "0" };
  const child = spawn(process.execPath, ["--input-type=module", "-e", launcher], {
    env,
    stdio: ["pipe", "pipe", "pipe"],
  });
  children.add(child);
  const waiting = new Map();
  const messages = [];
  let stderr = "";
  let next = 0;
  child.stderr.on("data", (d) => (stderr += d));
  createInterface({ input: child.stdout }).on("line", (line) => {
    const msg = JSON.parse(line);
    messages.push(msg);
    if (waiting.has(msg.id)) {
      waiting.get(msg.id)(msg);
      waiting.delete(msg.id);
    }
  });
  return {
    messages,
    send(m) { child.stdin.write(JSON.stringify(m) + "\n"); },
    request(method, params, id = ++next) {
      return new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          waiting.delete(id);
          reject(new Error(`Timed out waiting for ${method}. ${stderr}`));
        }, 3000);
        waiting.set(id, (msg) => { clearTimeout(timer); resolve(msg); });
        child.stdin.write(JSON.stringify({
          jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }),
        }) + "\n");
      });
    },
    close() {
      child.stdin.end();
      child.kill();
      children.delete(child);
    },
  };
}

function complete(response) {
  assert.equal(response.error, undefined, JSON.stringify(response));
  assert.equal(response.result.resultType, "complete");
  assert.deepEqual(response.result._meta["io.modelcontextprotocol/serverInfo"], identity);
  return response.result;
}

function cacheable(result) {
  assert.ok(Number.isInteger(result.ttlMs) && result.ttlMs >= 0);
  assert.ok(["public", "private"].includes(result.cacheScope));
}

function code(response, expected) {
  assert.equal(response.error?.code, expected, JSON.stringify(response));
  assert.equal(response.result, undefined);
}

let count = 0;
const ok = (name) => console.log(`ok ${++count} ${name}`);

try {
  const c = start();
  const discovery = await c.request("server/discover", { _meta: meta() }, "discover-1");
  assert.equal(discovery.id, "discover-1");
  const d = complete(discovery);
  assert.deepEqual(d.supportedVersions, ["2026-07-28"]);
  assert.deepEqual(d.capabilities, { tools: {} });
  cacheable(d);
  ok("server/discover returns versions, capabilities, identity, and cache hints");

  const minimal = { [P]: "2026-07-28", [C]: {} };
  const list = complete(await c.request("tools/list", { _meta: minimal }));
  cacheable(list);
  assert.deepEqual(list.tools.map((t) => t.name), [
    "get_service_info", "submit_advisory_request", "check_request_status",
  ]);
  const second = complete(await c.request("tools/list", { _meta: meta() }));
  assert.deepEqual(second.tools, list.tools);
  ok("modern tools/list includes cache hints and stable tool order");

  const info = complete(await c.request("tools/call", {
    name: "get_service_info", arguments: {}, _meta: meta(),
  }));
  assert.equal(JSON.parse(info.content[0].text).disclaimer, DISCLAIMER);

  const dry = complete(await c.request("tools/call", {
    name: "submit_advisory_request",
    arguments: { tier: "standard", summary: "dry", contact: "a@b.c", dry_run: true },
    _meta: meta(),
  }));
  assert.equal(JSON.parse(dry.content[0].text).dry_run, true);

  const status = complete(await c.request("tools/call", {
    name: "check_request_status",
    arguments: { reference: "AA-2026-K7QM", contact: "a@b.c", dry_run: true },
    _meta: meta(),
  }));
  assert.equal(status.isError, false);

  const invalid = complete(await c.request("tools/call", {
    name: "submit_advisory_request",
    arguments: { tier: "test", summary: "dry", contact: "a@b.c", dry_run: true },
    _meta: meta(),
  }));
  assert.equal(invalid.isError, true);

  const concurrent = await Promise.all([
    c.request("tools/list", { _meta: meta() }, 0),
    c.request("tools/call", { name: "get_service_info", _meta: meta() }, "concurrent"),
  ]);
  assert.equal(concurrent[0].id, 0);
  assert.equal(concurrent[1].id, "concurrent");
  concurrent.forEach(complete);
  ok("modern tool calls preserve disclaimers, dry runs, validation, and concurrency");

  for (const version of ["2099-01-01", "2025-11-25"]) {
    const r = await c.request("server/discover", { _meta: meta(version) });
    code(r, -32022);
    assert.deepEqual(r.error.data, { supported: ["2026-07-28"], requested: version });
  }
  code(await c.request("tools/list", { _meta: meta("2099-01-01") }), -32022);
  ok("unsupported protocol versions return UnsupportedProtocolVersionError");

  code(await c.request("server/discover"), -32602);
  for (const bad of [
    { [P]: "2026-07-28" },
    { [C]: {} },
    { [P]: 123, [C]: {} },
    { [P]: "2026-07-28", [C]: [] },
    { [P]: "2026-07-28", [C]: null },
    { [P]: "2026-07-28", [C]: {}, [I]: { name: "missing version" } },
  ]) {
    code(await c.request("tools/list", { _meta: bad }), -32602);
  }
  code(await c.request("tools/list", {}), -32602);
  ok("missing or malformed modern metadata is rejected");

  for (const params of [
    {},
    { name: 7 },
    { name: "unknown" },
    { name: "get_service_info", arguments: "bad" },
  ]) {
    code(await c.request("tools/call", { ...params, _meta: meta() }), -32602);
  }
  code(await c.request("tools/list", { cursor: "bad", _meta: meta() }), -32602);
  for (const method of ["unknown/method", "ping", "logging/setLevel", "tasks/list"]) {
    code(await c.request(method, { _meta: meta() }), -32601);
  }
  complete(await c.request("tools/list", { _meta: meta() }));
  ok("invalid modern methods and parameters return protocol errors");
  c.close();

  const direct = start();
  complete(await direct.request("tools/list", { _meta: meta() }));
  const legacyInit = await direct.request("initialize", {
    protocolVersion: "2025-11-25",
    capabilities: {},
    clientInfo: { name: "legacy", version: "1" },
  });
  assert.equal(legacyInit.result.protocolVersion, "2025-11-25");
  const legacyList = await direct.request("tools/list", {});
  assert.equal(legacyList.result.tools.length, 3);
  assert.equal(legacyList.result.resultType, undefined);
  complete(await direct.request("tools/list", { _meta: meta() }));
  direct.close();

  ok("modern requests work without a prior discovery request");

  for (const version of ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"]) {
    const legacy = start();
    const init = await legacy.request("initialize", {
      protocolVersion: version,
      capabilities: {},
      clientInfo: { name: "legacy", version: "1" },
    });
    assert.equal(init.result.protocolVersion, version);
    assert.deepEqual(init.result.serverInfo, identity);
    legacy.send({ jsonrpc: "2.0", method: "notifications/initialized" });
    const l = await legacy.request("tools/list", {});
    assert.equal(l.result.tools.length, 3);
    assert.equal(l.result.resultType, undefined);
    const li = await legacy.request("tools/call", { name: "get_service_info", arguments: {} });
    assert.equal(JSON.parse(li.result.content[0].text).disclaimer, DISCLAIMER);
    assert.equal(li.result.resultType, undefined);
    assert.deepEqual((await legacy.request("ping", {})).result, {});
    legacy.close();
  }
  ok("legacy initialization, tools, and ping remain compatible");

  // A stubbed, delayed lookup verifies cancellation without contacting the receiver.
  let release;
  let fetched;
  const started = new Promise((resolve) => (fetched = resolve));
  let calls = 0;
  const factory = () => createServer({
    receiverUrl: "https://example.test/exec",
    fetchImpl: async () => {
      calls++;
      fetched();
      await new Promise((resolve) => (release = resolve));
      return new Response(JSON.stringify({ ok: true, found: true, status: "received" }), { status: 200 });
    },
  });
  const output = [];
  const outer = {
    async start() {},
    async close() { this.onclose?.(); },
    async send(m) { output.push(m); },
  };
  const transport = new DualEraStdioTransport(outer, factory);
  const server = factory();
  await server.connect(transport);
  outer.onmessage({
    jsonrpc: "2.0",
    id: 0,
    method: "tools/call",
    params: {
      name: "check_request_status",
      arguments: { reference: "AA-2026-K7QM", contact: "a@b.c" },
      _meta: meta(),
    },
  });
  await Promise.race([
    started,
    new Promise((_, reject) => {
      const t = setTimeout(() => reject(new Error("stub lookup did not start")), 3000);
      t.unref();
    }),
  ]);
  outer.onmessage({ jsonrpc: "2.0", method: "notifications/cancelled", params: { requestId: 0 } });
  release();
  await new Promise((resolve) => setTimeout(resolve, 30));
  assert.equal(calls, 1);
  assert.deepEqual(output, []);

  outer.onmessage({
    jsonrpc: "2.0", id: 1, method: "tools/call",
    params: {
      name: "check_request_status",
      arguments: { reference: "AA-2026-K7QM", contact: "a@b.c" },
      _meta: meta(),
    },
  });
  for (let i = 0; i < 100 && calls < 2; i++) await new Promise((r) => setTimeout(r, 5));
  assert.equal(calls, 2);
  release();
  for (let i = 0; i < 100 && output.length === 0; i++) await new Promise((r) => setTimeout(r, 5));
  assert.equal(output.length, 1);
  assert.equal(JSON.parse(complete(output[0]).content[0].text).disclaimer, DISCLAIMER);
  await server.close();
  ok("cancelled modern requests send no response; stubbed status keeps disclaimer");

  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const registry = JSON.parse(readFileSync(new URL("../server.json", import.meta.url), "utf8"));
  assert.equal(pkg.version, "1.2.3");
  assert.equal(registry.version, pkg.version);
  assert.equal(registry.packages[0].version, pkg.version);
  assert.equal(VERSION, pkg.version);
  assert.equal(pkg.mcpName, "com.aiadvisorycommittee/ai-advisory-committee");
  assert.equal(registry.name, pkg.mcpName);
  assert.equal(pkg.homepage, "https://aiadvisorycommittee.com/");
  assert.equal(registry.websiteUrl, "https://aiadvisorycommittee.com");
  ok("package, registry, and server versions match");
} finally {
  for (const child of children) child.kill();
}
console.log("ALL DISCOVER TESTS PASSED");
