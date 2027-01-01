// Node.js 18 ESM does not define the Web Crypto global. Later Node versions,
// browsers, and Cloudflare Workers already provide it.
import { webcrypto } from "node:crypto";

if (typeof globalThis.crypto === "undefined") {
  Object.defineProperty(globalThis, "crypto", {
    value: webcrypto,
    configurable: true,
    enumerable: false,
    writable: true,
  });
}
