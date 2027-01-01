# Changelog

## 1.2.2

- Added support for MCP 2026-07-28 over stdio, including `server/discover`, per-request metadata, protocol version errors, result types, and cache hints.
- Modern tool calls return standard JSON-RPC errors for unknown tools and malformed requests. Cancelled modern requests no longer send a response.
- Retained legacy clients using the `initialize` handshake, existing HTTP and Worker transports, and support for Node.js 18 or newer.
- All disclaimers are unchanged.
