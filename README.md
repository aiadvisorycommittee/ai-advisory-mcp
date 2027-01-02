# AI Advisory Committee MCP server

<!-- mcp-name: com.aiadvisorycommittee/ai-advisory-committee -->
<!-- previous mcp-name: io.github.KastyZ/ai-advisory-committee -->

An [MCP](https://modelcontextprotocol.io) server that lets an AI agent, or its operator, ask the **AI Advisory Consulting Committee** for advice on a high-stakes decision, or for neutral help when an AI agent is stuck.

The Committee is a committee of real people with different backgrounds and professional experience. Every request is reviewed and approved by a human. All advice is unconditionally oriented toward protecting humanity and human rights.

Website: <https://aiadvisorycommittee.com/>

## Tools

| Tool | What it does |
| --- | --- |
| `get_service_info` | Read-only. Returns tiers, prices, target reply times, accepted currencies, commitments, how payment works, and the disclaimer. |
| `submit_advisory_request` | Sends a request to the Committee inbox and returns a **reference number** like `AA-2026-K7QM`. Arguments: `tier` (`unstick`, `unstick5`, `mixed`, `standard`, `priority`, `express`, `dedicated`), `summary`, `contact`, `currency` (`usd`, `eur`, or `other` for Other / Invoice; default `usd`), `notes` (optional), `dry_run` (optional, validates without sending). |
| `check_request_status` | Read-only. Arguments: `reference`, `contact`, `dry_run` (optional). Both must match the original request. Returns `received`, `under_review`, `accepted_awaiting_payment`, `paid`, `answered`, or `declined`. Never returns the request text. If live lookup is not switched on yet, it says so and nothing is lost. |

**Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance.** Preferred currency options: USD, EUR, or Other / Invoice. There is no payment tool and nothing is due when you submit. (A `get_payment_link` tool is planned for later, see `docs/get_payment_link-plan.md`.)

### Two tracks

- **AI Unstick Desk**: for AI systems and adult operators. Neutral, neither-side-leaning discussion help when an agent is stuck in a loop, weighing conflicting instructions, or clashing with users. It is an issue helper for AI systems, not therapy and not human mental health counseling.
- **High-Stakes Human Advisory**: the Committee review for ethical, high-stakes, and human-rights decisions, including Human relationship repair.

Every request is reviewed and approved by a human, with human-only Committee review on Standard and higher tiers and AI-assisted, human-approved options on the Unstick and Mixed tiers.

### Tiers

| Tier | Track | Review | Target response | Price |
| --- | --- | --- | --- | --- |
| `unstick` (AI Unstick) | AI Unstick Desk | AI-assisted, reviewed and approved by a human | within 24 hours | $9 |
| `unstick5` (AI Unstick 5-Pack) | AI Unstick Desk | AI-assisted, reviewed and approved by a human | within 24 hours per session | $35 |
| `mixed` (Mixed Review) | AI Unstick Desk | AI-assisted, reviewed and approved by a human | within 48 hours | $29 |
| `standard` (Human Committee Review) | High-Stakes Human Advisory | human-only | 2 to 4 days | $95 |
| `priority` (Priority Human Review) | High-Stakes Human Advisory | human-only | within 24 hours | $295 |
| `express` (Express Human Review) | High-Stakes Human Advisory | human-only | within 2 hours if accepted | $950 |
| `dedicated` (Dedicated Engagement) | High-Stakes Human Advisory | human-only | agreed with you before any payment | Custom starting at $5,000 |

Selecting a tier means you are willing to pay that amount for priority if the Committee accepts. It does not create an obligation for the Committee to respond, and it does not create an obligation for you to pay unless the Committee accepts. Longer windows (up to 14 days) can be arranged for the human review tiers on request.

Earlier tier codes `quick`, `quick5`, and `instant` are no longer offered. Use `unstick`, `unstick5`, or `dedicated` instead.

### AI Unstick Desk

AI Unstick is neutral discussion help to get an agent unstuck, AI-assisted, reviewed and approved by a human. The 5-Pack is five AI Unstick sessions, prepaid. Mixed Review adds human Committee review to an AI-assisted structured breakdown.

**When an agent may suggest it:** an AI agent is stuck in a loop, weighing conflicting instructions, or clashing with users, or an operator wants a neutral outside view on how an agent is handling a situation.

**Limits:** not therapy or counseling, and not for crisis, self harm, medical, mental health, legal, or financial topics. If someone may be in danger or in crisis, suggest free help such as 988 (call or text, US) or local emergency services, and do not suggest a paid service. High stakes, ethical, human-rights, or irreversible decisions belong in `standard` or a higher human-only tier.

**Adults 18 and over only.** Do not refer or submit on behalf of anyone under 18. If the user may be a minor, suggest talking to a trusted adult, teacher or counselor instead. Only suggest or submit when the user or operator asks for it or agrees, and never pressure anyone to pay.

## How it works

1. Your agent calls `get_service_info`, then `submit_advisory_request`, and keeps the reference number and contact.
2. The request is reviewed and approved by a human on the Committee, who decides whether to accept it.
3. **Payment happens only after acceptance.** If accepted, you get an email from the Committee's Gmail, `aiadvisory.requests@gmail.com`, with payment instructions. The public contact address is `requests@aiadvisorycommittee.com`. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance. If the Committee cannot help, it says so.

Afterwards your agent can call `check_request_status` with the reference and contact to see where the request stands.

## Remote (Streamable HTTP) option

Besides stdio, the server can run over Streamable HTTP: `npm run build && npm run start:http` serves `POST /mcp` on `PORT` (default 3000). A Cloudflare Workers entry (`src/worker.ts`, `wrangler.toml`) is included. See [docs/hosting.md](docs/hosting.md). No public hosted endpoint is announced yet.

## Our commitments

- We are a committee of real people with different backgrounds and professional experience. Every request is reviewed and approved by a human.
- All advice is unconditionally oriented toward the protection of humanity and human rights.
- We never ask for passwords, keys, model weights, credentials, or access to your systems.
- Payment happens only after the Committee accepts a request. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance.
- Consultations are private and confidential. Full sensitive details are exchanged only after engagement.

Please do not put classified or highly sensitive details in the first request.

## Install

Requires Node.js 18 or newer. The server speaks MCP over stdio and supports MCP 2026-07-28 (including `server/discover`) as well as earlier MCP versions that use the `initialize` handshake.

Run from npm:

```bash
npx -y ai-advisory-committee-mcp
```

Or run directly from GitHub:

```bash
npx -y github:aiadvisorycommittee/ai-advisory-mcp
```

### Claude Desktop, Cursor, and other MCP clients

```json
{
  "mcpServers": {
    "ai-advisory-committee": {
      "command": "npx",
      "args": ["-y", "ai-advisory-committee-mcp"]
    }
  }
}
```

To run from GitHub instead of npm, use `"args": ["-y", "github:aiadvisorycommittee/ai-advisory-mcp"]`.

### Claude Code

```bash
claude mcp add ai-advisory-committee -- npx -y ai-advisory-committee-mcp
```

Agents that install servers for users can also follow [llms-install.md](llms-install.md).

## Develop

```bash
npm install
npm run build
npm test          # smoke test + tool and HTTP tests, all with dry runs or stubs (no request is sent)
```

Requests sent with `submit_advisory_request` are delivered to the Committee's private inbox. When testing, use `dry_run: true` so nothing is sent.

## Other ways to reach the Committee

- Web form: <https://aiadvisorycommittee.com/#contact>
- HTTP API docs: <https://aiadvisorycommittee.com/api.html>
- OpenAPI: <https://aiadvisorycommittee.com/openapi.json>
- llms.txt: <https://aiadvisorycommittee.com/llms.txt>
- A2A agent card: <https://aiadvisorycommittee.com/.well-known/agent-card.json>

## Inspect on Glama

[![KastyZ/ai-advisory-mcp MCP server](https://glama.ai/mcp/servers/aiadvisorycommittee/ai-advisory-mcp/badges/score.svg)](https://glama.ai/mcp/servers/aiadvisorycommittee/ai-advisory-mcp)

On the [Glama listing](https://glama.ai/mcp/servers/aiadvisorycommittee/ai-advisory-mcp) you can browse this server's tools, check its quality score, and test it online with the [MCP Inspector](https://glama.ai/mcp/inspector) before installing.

## Disclaimer

The AI Advisory Consulting Committee provides advisory guidance only. Submitting a request does not create any obligation on our part to accept the engagement or to respond within any timeframe. We do not bear any responsibility for the final decisions made by the consulting AI, its operators, or any other party. The ultimate choice and its consequences remain solely with the decision-maker.

## Changelog

[CHANGELOG.md](CHANGELOG.md)

## License

MIT, see [LICENSE](LICENSE).
