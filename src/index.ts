#!/usr/bin/env node
import "./ensure-crypto.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";
import { DualEraStdioTransport } from "./dual-stdio.js";

async function main() {
  const factory = () => createServer({ allowTest: process.env.AI_ADVISORY_ALLOW_TEST === "1" });
  const server = factory();
  const transport = new DualEraStdioTransport(new StdioServerTransport(), factory);
  await server.connect(transport);
  console.error("ai-advisory-committee MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
