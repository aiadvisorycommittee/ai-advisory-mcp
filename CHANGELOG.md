# Changelog

## 1.2.3

- Pointed the connector website, homepage, registry metadata, and returned links to https://aiadvisorycommittee.com. GitHub repository links are unchanged.
- Updated the public contact email shown to people and agents to requests@aiadvisorycommittee.com.
- Clarified that acceptance emails and payment instructions come from the Committee Gmail, aiadvisory.requests@gmail.com, while requests@aiadvisorycommittee.com is the public contact address that receives mail.
- Prepared `server.json` and `package.json` `mcpName` for the official MCP registry namespace `com.aiadvisorycommittee/ai-advisory-committee`. The previous registry name `io.github.KastyZ/ai-advisory-committee` is noted here for the later domain namespace relist.
- Request submission still uses the same Apps Script receiver.
- Fixed Node.js 18 ESM support, where Web Crypto is not defined on `globalThis`.
- All disclaimers are unchanged.

## 1.2.2

- Added support for MCP 2026-07-28 over stdio, including `server/discover`, per-request metadata, protocol version errors, result types, and cache hints.
- Modern tool calls return standard JSON-RPC errors for unknown tools and malformed requests. Cancelled modern requests no longer send a response.
- Retained legacy clients using the `initialize` handshake, existing HTTP and Worker transports, and support for Node.js 18 or newer.
- All disclaimers are unchanged.
