import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { Transport } from "@modelcontextprotocol/sdk/shared/transport.js";
import type { JSONRPCMessage } from "@modelcontextprotocol/sdk/types.js";
import { VERSION } from "./server.js";

const MODERN = "2026-07-28";
const PROTOCOL = "io.modelcontextprotocol/protocolVersion";
const CAPABILITIES = "io.modelcontextprotocol/clientCapabilities";
const CLIENT_INFO = "io.modelcontextprotocol/clientInfo";
const CACHE = { ttlMs: 300000, cacheScope: "public" };

type Id = string | number;
type Obj = Record<string, any>;

interface Pending {
  cancelled: boolean;
  done: boolean;
  server?: McpServer;
  internal?: Transport;
}

function isObj(value: unknown): value is Obj {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function resultMeta(existing?: unknown): Obj {
  return {
    ...(isObj(existing) ? existing : {}),
    "io.modelcontextprotocol/serverInfo": { name: "ai-advisory-committee", version: VERSION },
  };
}

/** Adds stateless MCP 2026-07-28 support while retaining the legacy stdio handshake. */
export class DualEraStdioTransport implements Transport {
  onclose?: () => void;
  onerror?: (error: Error) => void;
  onmessage?: Transport["onmessage"];
  private era: "legacy" | "modern" | undefined;
  private pending = new Map<Id, Pending>();
  private closed = false;

  constructor(
    private readonly inner: Transport,
    private readonly factory: () => McpServer,
  ) {}

  async start(): Promise<void> {
    this.inner.onmessage = (message, extra) => {
      void this.receive(message, extra).catch((error) => this.report(error));
    };
    this.inner.onerror = (error) => this.onerror?.(error);
    this.inner.onclose = () => {
      this.closed = true;
      this.cancelAll();
      this.onclose?.();
    };
    await this.inner.start();
  }

  async send(message: JSONRPCMessage): Promise<void> {
    await this.inner.send(message);
  }

  async close(): Promise<void> {
    this.closed = true;
    this.cancelAll();
    await this.inner.close();
  }

  private report(error: unknown): void {
    this.onerror?.(error instanceof Error ? error : new Error(String(error)));
  }

  private cancel(id: Id): void {
    const p = this.pending.get(id);
    if (!p || p.done) return;
    p.cancelled = true;
    p.internal?.onmessage?.({
      jsonrpc: "2.0",
      method: "notifications/cancelled",
      params: { requestId: id },
    });
    p.done = true;
    this.pending.delete(id);
    if (p.server) void p.server.close().catch((e) => this.report(e));
  }

  private cancelAll(): void {
    for (const [id, p] of this.pending) {
      this.cancel(id);
      p.done = true;
      if (p.server) void p.server.close().catch((e) => this.report(e));
    }
    this.pending.clear();
  }

  private async write(message: Obj): Promise<void> {
    if (!this.closed) await this.inner.send(message as JSONRPCMessage);
  }

  private async error(id: Id, code: number, message: string, data?: unknown): Promise<void> {
    await this.write({
      jsonrpc: "2.0",
      id,
      error: { code, message, ...(data === undefined ? {} : { data }) },
    });
  }

  private async receive(message: JSONRPCMessage, extra?: Parameters<NonNullable<Transport["onmessage"]>>[1]): Promise<void> {
    const m = message as Obj;
    const isRequest = typeof m.method === "string" && "id" in m;

    if (!isRequest) {
      if (m.method === "notifications/cancelled" && this.pending.has(m.params?.requestId)) {
        this.cancel(m.params.requestId);
        return;
      }
      this.onmessage?.(message, extra);
      return;
    }

    const params: Obj = isObj(m.params) ? m.params : {};
    const meta: Obj = isObj(params._meta) ? params._meta : {};
    if (m.method === "initialize") {
      // An initialize handshake selects legacy behavior for requests without
      // modern metadata. Requests carrying modern metadata remain stateless.
      this.era = "legacy";
      this.onmessage?.(message, extra);
      return;
    }

    const hasModernMeta =
      Object.prototype.hasOwnProperty.call(meta, PROTOCOL) ||
      Object.prototype.hasOwnProperty.call(meta, CAPABILITIES) ||
      Object.prototype.hasOwnProperty.call(meta, CLIENT_INFO);

    if (m.method !== "server/discover" && !hasModernMeta && this.era !== "modern") {
      this.onmessage?.(message, extra);
      return;
    }

    const id: Id = m.id;
    if (this.era === undefined) this.era = "modern";

    const requested = meta[PROTOCOL];
    if (typeof requested !== "string") {
      await this.error(id, -32602, `Invalid params: _meta must contain ${PROTOCOL} as a string`);
      return;
    }
    if (requested !== MODERN) {
      await this.error(id, -32022, "Unsupported protocol version", {
        supported: [MODERN],
        requested,
      });
      return;
    }
    if (!isObj(meta[CAPABILITIES])) {
      await this.error(id, -32602, `Invalid params: _meta must contain ${CAPABILITIES} as an object`);
      return;
    }
    if (
      Object.prototype.hasOwnProperty.call(meta, CLIENT_INFO) &&
      (!isObj(meta[CLIENT_INFO]) ||
        typeof meta[CLIENT_INFO].name !== "string" ||
        typeof meta[CLIENT_INFO].version !== "string")
    ) {
      await this.error(id, -32602, `Invalid params: ${CLIENT_INFO} must contain name and version`);
      return;
    }

    if (m.method === "server/discover") {
      await this.write({
        jsonrpc: "2.0",
        id,
        result: {
          resultType: "complete",
          // Versions usable with per-request metadata. Older versions remain
          // available through the legacy initialize handshake.
          supportedVersions: [MODERN],
          capabilities: { tools: {} },
          _meta: resultMeta(),
          ...CACHE,
        },
      });
      return;
    }

    if (m.method !== "tools/list" && m.method !== "tools/call") {
      await this.error(id, -32601, "Method not found");
      return;
    }

    if (m.method === "tools/list") {
      if (params.cursor !== undefined) {
        // This server returns all tools in one response and issues no cursors.
        await this.error(id, -32602, "Invalid params: invalid cursor");
        return;
      }
    } else {
      if (typeof params.name !== "string") {
        await this.error(id, -32602, "Invalid params: tool name must be a string");
        return;
      }
      if (params.arguments !== undefined && !isObj(params.arguments)) {
        await this.error(id, -32602, "Invalid params: tool arguments must be an object");
        return;
      }
    }

    if (this.pending.has(id)) {
      await this.error(id, -32600, "Invalid request: duplicate active request ID");
      return;
    }

    const p: Pending = { cancelled: false, done: false };
    this.pending.set(id, p);

    const finish = async (response: Obj | undefined): Promise<void> => {
      if (p.done) return;
      p.done = true;
      if (this.pending.get(id) === p) this.pending.delete(id);
      try {
        if (response && !p.cancelled) await this.write(response);
      } finally {
        if (p.server) void p.server.close().catch((e) => this.report(e));
      }
    };

    // A separate server instance keeps every modern request independent of
    // previous requests and of any legacy client initialization.
    const fail = (e: unknown) => {
      this.report(e);
      void finish({
        jsonrpc: "2.0",
        id,
        error: { code: -32603, message: "Internal error" },
      }).catch((err) => this.report(err));
    };

    let listing = m.method === "tools/call";
    const internal: Transport = {
      start: async () => {},
      close: async () => {},
      send: async (outgoing: JSONRPCMessage) => {
        if (p.done) return;
        const out = outgoing as Obj;

        if (typeof out.method === "string") {
          // The modern transport does not allow server-initiated requests.
          if ("id" in out) return;
          if (
            !p.cancelled &&
            out.method === "notifications/progress" &&
            meta.progressToken !== undefined
          ) {
            await this.write(out);
          }
          return;
        }

        if (listing) {
          listing = false;
          if (out.error) {
            await finish({ ...out, id });
            return;
          }
          const tools: Obj[] = out.result?.tools ?? [];
          if (!tools.some((tool) => tool.name === params.name)) {
            await finish({
              jsonrpc: "2.0",
              id,
              error: { code: -32602, message: `Unknown tool: ${params.name}` },
            });
            return;
          }
          if (p.cancelled) {
            await finish(undefined);
            return;
          }
          internal.onmessage?.(message);
          return;
        }

        if (out.result) {
          const result: Obj = {
            ...out.result,
            resultType: "complete",
            _meta: resultMeta(out.result._meta),
          };
          if (m.method === "tools/list") {
            Object.assign(result, CACHE);
            // The old core task hint is not part of the 2026-07-28 tool format.
            result.tools = (out.result.tools ?? []).map((tool: Obj) => {
              const { execution: _legacyExecution, ...current } = tool;
              return current;
            });
          }
          await finish({ ...out, result });
        } else {
          await finish(out);
        }
      },
    };

    try {
      p.internal = internal;
      p.server = this.factory();
      await p.server.connect(internal);
      if (p.cancelled || p.done) {
        await finish(undefined);
        await p.server.close();
        return;
      }
      if (listing) {
        internal.onmessage?.({ jsonrpc: "2.0", id, method: "tools/list", params: {} });
      } else {
        internal.onmessage?.(message);
      }
    } catch (e) {
      fail(e);
    }
  }
}
