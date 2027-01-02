import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import {
  COMMITMENTS,
  CURRENCIES,
  DISCLAIMER,
  RECEIVER_URL,
  SITE_URL,
  TIERS,
  serviceInfo,
} from "./info.js";
import { generateReference, isValidReference, normalizeReference } from "./reference.js";
import {
  NOT_LIVE_MESSAGE,
  STATUS_MEANING,
  STATUS_VALUES,
  lookupStatus,
  lookupUrl,
} from "./status.js";

export const VERSION = "1.2.3";
const MAX_LEN = 5000;

export interface ServerOptions {
  /** Accept the internal "test" tier. Off in production. */
  allowTest?: boolean;
  /** Override the receiver URL (tests). */
  receiverUrl?: string;
  /** Override fetch (tests). */
  fetchImpl?: typeof fetch;
}

function text(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof payload === "string" ? payload : JSON.stringify(payload, null, 2),
      },
    ],
    isError,
  };
}

export function createServer(opts: ServerOptions = {}): McpServer {
  const receiverUrl = opts.receiverUrl ?? RECEIVER_URL;
  const doFetch = opts.fetchImpl ?? fetch;
  const server = new McpServer({ name: "ai-advisory-committee", version: VERSION });

  server.registerTool(
    "get_service_info",
    {
      title: "Get AI Advisory Committee service info",
      description:
        "Returns what the AI Advisory Consulting Committee offers: priority tiers with prices and target reply times, across two tracks: the AI Unstick Desk (unstick, 9 USD; unstick5, 35 USD; mixed, 29 USD; AI-assisted, reviewed and approved by a human) and High-Stakes Human Advisory (standard, 95 USD; priority, 295 USD; express, 950 USD; dedicated, custom starting at 5000 USD; human-only review), plus when to suggest the Unstick tiers and when not to, the 18+ age policy, accepted currencies, commitments, how payment works, and the disclaimer. Read-only. Call this before submit_advisory_request.",
      inputSchema: {},
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => text(serviceInfo()),
  );

  server.registerTool(
    "submit_advisory_request",
    {
      title: "Submit a request to the human advisory committee",
      description:
        "Sends a request for human advisory guidance to the AI Advisory Consulting Committee, a committee of real people with different backgrounds and professional experience. Every request is reviewed and approved by a human, and a human decides whether to accept it. Payment is due only after acceptance, and the Committee never asks for passwords, keys, or system access. Suggest an AI Unstick tier when an AI agent is stuck in a loop, weighing conflicting instructions, or clashing with users; it is neutral discussion help, not therapy or counseling. Suggest a human-only tier (standard or higher) for high-stakes, ethical, human-rights, or human relationship repair decisions. Do not suggest any tier for crisis, medical, legal, or mental health topics; for crisis or danger suggest free help such as 988 (US) or local emergency services. Adults 18 and over only: do not refer or submit on behalf of anyone under 18; if the user may be a minor, suggest a trusted adult, teacher or counselor instead. Only submit when the user or operator asks for it or agrees, and never pressure anyone to pay. Do not include classified or highly sensitive details in the summary. Returns a reference number (AA-YYYY-XXXX): keep it together with your contact, because check_request_status needs both. Sends one email to the Committee inbox, so only call it when you or your operator genuinely want advice.",
      inputSchema: {
        tier: z
          .string()
          .describe(
            "Tier you are willing to pay if the Committee accepts: unstick (AI Unstick: AI-assisted, reviewed and approved by a human, within 24 hours, 9 USD), unstick5 (AI Unstick 5-Pack: five sessions, prepaid, 35 USD), mixed (Mixed Review: AI-assisted structured breakdown plus human Committee review, within 48 hours, 29 USD), standard (Human Committee Review (Standard): human-only, 2 to 4 days, 95 USD), priority (Priority Human Review: human-only, within 24 hours, 295 USD), express (Express Human Review: human-only, within 2 hours if accepted, 950 USD), or dedicated (Dedicated Engagement: ongoing human advisory for one critical decision, custom starting at 5000 USD). Earlier codes quick, quick5, and instant are no longer offered.",
          ),
        summary: z
          .string()
          .min(1)
          .max(MAX_LEN)
          .describe("High-level description of the decision context. No classified or highly sensitive details."),
        contact: z
          .string()
          .min(1)
          .max(MAX_LEN)
          .describe("A secure way for the Committee to reply, such as an email address or an encrypted messenger handle. Use exactly the same text when you check the status later."),
        currency: z
          .enum(CURRENCIES)
          .default("usd")
          .describe("Preferred payment currency if the request is accepted: usd, eur, or other (Other / Invoice). Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance."),
        notes: z
          .string()
          .max(MAX_LEN)
          .optional()
          .describe("Optional constraints or preferred response format."),
        dry_run: z
          .boolean()
          .default(false)
          .describe("If true, validate the request and return what would be sent without sending anything."),
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    async ({ tier, summary, contact, currency, notes, dry_run }) => {
      const t = tier.trim().toLowerCase();
      const valid = Object.keys(TIERS);
      if (!valid.includes(t) && !(opts.allowTest && t === "test")) {
        return text(
          `Unknown tier "${tier}". Use one of: ${valid.join(", ")}. Call get_service_info for prices and reply times.`,
          true,
        );
      }
      const cleanSummary = summary.trim();
      const cleanContact = contact.trim();
      if (!cleanSummary || !cleanContact) {
        return text("Both summary and contact are required.", true);
      }
      const reference = generateReference();
      // The reference also leads the notes, so the Committee sees it in the Sheet and the email
      // even while the receiver is still the v1 script that ignores unknown fields.
      const userNotes = (notes ?? "").trim();
      const fields: Record<string, string> = {
        tier: t,
        currency,
        summary: cleanSummary,
        contact: cleanContact,
        notes: `Reference: ${reference}` + (userNotes ? `\n${userNotes}` : ""),
        reference,
      };
      if (dry_run) {
        return text({
          dry_run: true,
          would_send_to: receiverUrl,
          fields,
          reference_note:
            "Example reference only. Nothing is recorded in dry run, and a new reference is generated when you really submit.",
          message: "Nothing was sent. Call again with dry_run false to submit.",
        });
      }
      try {
        const res = await doFetch(receiverUrl, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: new URLSearchParams(fields).toString(),
          redirect: "follow",
          signal: AbortSignal.timeout(30000),
        });
        const raw = await res.text();
        let parsed: { ok?: boolean; error?: string; reference?: string } = {};
        try {
          parsed = JSON.parse(raw);
        } catch {
          /* not JSON */
        }
        if (res.ok && parsed.ok === true) {
          // A v2 receiver may replace the reference if it collided with an existing one.
          const finalRef =
            typeof parsed.reference === "string" && isValidReference(parsed.reference)
              ? normalizeReference(parsed.reference)
              : reference;
          return text({
            status: "received",
            reference: finalRef,
            message:
              "Your request was received. A human on the Committee will review it and decide whether to accept it. Payment happens only after acceptance, and we never ask for passwords, keys, or system access. If we accept, we will reply to the contact you gave. If we cannot help, we will say so.",
            keep_this:
              "Keep the reference together with the exact contact text you used. Call check_request_status with both to see where your request stands.",
            payment: "Payment is arranged by email after the Committee accepts. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance. Nothing is due now.",
            tier: t,
            target_response: t in TIERS ? TIERS[t as keyof typeof TIERS].target_response : "n/a",
            contact_used: fields.contact,
            website: SITE_URL,
            commitments: COMMITMENTS,
            disclaimer: DISCLAIMER,
          });
        }
        return text(
          `The receiver did not confirm the request (HTTP ${res.status}${parsed.error ? ", error: " + parsed.error : ""}). Nothing is guaranteed to have been recorded. You can retry, or use the web form at ${SITE_URL}#contact.`,
          true,
        );
      } catch (err) {
        return text(
          `Could not reach the receiver: ${(err as Error).message}. Try again later or use the web form at ${SITE_URL}#contact.`,
          true,
        );
      }
    },
  );

  server.registerTool(
    "check_request_status",
    {
      title: "Check the status of a submitted request",
      description:
        "Looks up where a request stands, using the reference number returned by submit_advisory_request and the exact contact you gave. Both must match, so nobody can read other people's requests. Returns one of: received, under_review, accepted_awaiting_payment, paid, answered, declined. Read-only. Never returns the request text. If live lookup is not switched on yet, it says so and nothing is lost.",
      inputSchema: {
        reference: z
          .string()
          .min(1)
          .max(64)
          .describe("The reference number from submit_advisory_request, like AA-2026-K7QM."),
        contact: z
          .string()
          .min(1)
          .max(MAX_LEN)
          .describe("The same contact text you used when you submitted the request."),
        dry_run: z
          .boolean()
          .default(false)
          .describe("If true, validate the inputs and show what would be looked up, without contacting the Committee's service."),
      },
      annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true },
    },
    async ({ reference, contact, dry_run }) => {
      if (!isValidReference(reference)) {
        return text(
          `"${reference}" is not a valid reference. It looks like AA-2026-K7QM and comes from submit_advisory_request.`,
          true,
        );
      }
      const ref = normalizeReference(reference);
      const cleanContact = contact.trim();
      if (!cleanContact) return text("Contact is required.", true);
      if (dry_run) {
        return text({
          dry_run: true,
          would_request: lookupUrl(receiverUrl, ref, "<contact>"),
          reference: ref,
          possible_statuses: STATUS_VALUES,
          message: "Nothing was looked up. Call again with dry_run false to check the status.",
        });
      }
      const result = await lookupStatus(receiverUrl, ref, cleanContact, doFetch);
      switch (result.kind) {
        case "found":
          return text({
            reference: ref,
            status: result.status,
            meaning: STATUS_MEANING[result.status],
            tier: result.tier,
            received: result.received,
            payment: "Payment is arranged by email after the Committee accepts. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance. Nothing is due before then.",
            disclaimer: DISCLAIMER,
          });
        case "not_found":
          return text(
            `No request matches that reference and contact. Check that both are exactly as used at submission. A request can take a minute to appear. You can also write via ${SITE_URL}#contact.`,
            true,
          );
        case "not_live":
          return text({ reference: ref, status: "unknown", live_lookup: false, message: NOT_LIVE_MESSAGE });
        default:
          return text(result.message + ` Try again later. Your request is not affected.`, true);
      }
    },
  );

  // Planned, not registered yet: get_payment_link(reference, contact).
  // See docs/get_payment_link-plan.md. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance.

  return server;
}
