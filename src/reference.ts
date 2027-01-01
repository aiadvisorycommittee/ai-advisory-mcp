// Reference numbers look like AA-2026-K7QM. The 4 characters avoid look-alikes (no I, O, 0, 1).
import { createRequire } from "node:module";

const ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // 32 characters

export const REFERENCE_PATTERN = /^AA-\d{4}-[2-9A-HJ-NP-Z]{4}$/;

function fillRandomBytes(bytes: Uint8Array): void {
  const webCrypto = globalThis.crypto;
  if (webCrypto && typeof webCrypto.getRandomValues === "function") {
    webCrypto.getRandomValues(bytes);
    return;
  }
  // Node.js 18 ESM does not define globalThis.crypto. Load Web Crypto from node:crypto.
  const nodeCrypto = createRequire(import.meta.url)("node:crypto") as typeof import("node:crypto");
  if (nodeCrypto.webcrypto && typeof nodeCrypto.webcrypto.getRandomValues === "function") {
    nodeCrypto.webcrypto.getRandomValues(bytes);
    return;
  }
  nodeCrypto.randomFillSync(bytes);
}

export function generateReference(now: Date = new Date()): string {
  const bytes = new Uint8Array(4);
  fillRandomBytes(bytes);
  let suffix = "";
  for (const b of bytes) suffix += ALPHABET[b & 31];
  return `AA-${now.getUTCFullYear()}-${suffix}`;
}

export function normalizeReference(input: string): string {
  return input.trim().toUpperCase();
}

export function isValidReference(input: string): boolean {
  return REFERENCE_PATTERN.test(normalizeReference(input));
}
