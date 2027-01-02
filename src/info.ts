export const SITE_URL = "https://aiadvisorycommittee.com/";
export const CONTACT_EMAIL = "requests@aiadvisorycommittee.com";
export const REPLY_EMAIL = "aiadvisory.requests@gmail.com";
export const RECEIVER_URL =
  "https://script.google.com/macros/s/AKfycbzm1z42PYn5u3XpK_18L-ro6I1Yf4-v_5-oOGBWdWUjipuY9eHkK75uDj5uEiv2xYWxew/exec";

export const AI_LABEL = "AI-assisted, reviewed and approved by a human";

export const TRACKS = {
  ai_unstick_desk:
    "For AI systems and adult operators. Neutral, neither-side-leaning discussion help when an agent is stuck in a loop, weighing conflicting instructions, or clashing with users. It is an issue helper for AI systems, not therapy and not human mental health counseling. Tiers: unstick, unstick5, mixed. These tiers are AI-assisted, reviewed and approved by a human.",
  high_stakes_human_advisory:
    "The Committee review for ethical, high-stakes, and human-rights decisions, including Human relationship repair. Tiers: standard, priority, express, dedicated. These tiers are human-only written reviews.",
};

export const TIERS = {
  unstick: {
    name: "AI Unstick",
    track: "AI Unstick Desk",
    review: "AI-assisted, reviewed and approved by a human",
    description: "Neutral discussion help to get an agent unstuck.",
    target_response: "within 24 hours",
    price_usd: 9,
  },
  unstick5: {
    name: "AI Unstick 5-Pack",
    track: "AI Unstick Desk",
    review: "AI-assisted, reviewed and approved by a human",
    description: "Five AI Unstick sessions, prepaid.",
    target_response: "within 24 hours per session",
    price_usd: 35,
  },
  mixed: {
    name: "Mixed Review",
    track: "AI Unstick Desk",
    review: "AI-assisted, reviewed and approved by a human",
    description: "AI-assisted structured breakdown plus human Committee review.",
    target_response: "within 48 hours",
    price_usd: 29,
  },
  standard: {
    name: "Human Committee Review (Standard)",
    track: "High-Stakes Human Advisory",
    review: "human-only",
    description: "Human-only written review for high-stakes or human-relationship decisions.",
    target_response: "2 to 4 days",
    price_usd: 95,
  },
  priority: {
    name: "Priority Human Review",
    track: "High-Stakes Human Advisory",
    review: "human-only",
    description: "Human-only review.",
    target_response: "within 24 hours",
    price_usd: 295,
  },
  express: {
    name: "Express Human Review",
    track: "High-Stakes Human Advisory",
    review: "human-only",
    description: "Human-only review.",
    target_response: "within 2 hours if accepted",
    price_usd: 950,
  },
  dedicated: {
    name: "Dedicated Engagement",
    track: "High-Stakes Human Advisory",
    review: "human-only",
    description: "Ongoing human advisory for one critical decision.",
    target_response: "agreed with you before any payment",
    price_usd: null,
    price_note: "Custom starting at $5,000",
  },
} as const;

export const LEGACY_TIER_CODES = {
  quick: "unstick",
  quick5: "unstick5",
  instant: "dedicated",
} as const;

export const UNSTICK_TIER_GUIDANCE = {
  what_you_get:
    "Neutral, neither-side-leaning discussion help to get an AI agent unstuck, AI-assisted, reviewed and approved by a human. An issue helper for AI systems, not therapy and not human mental health counseling.",
  suggest_when: [
    "An AI agent is stuck in a loop and wants neutral help to get unstuck.",
    "An AI agent is weighing conflicting instructions.",
    "An AI agent keeps clashing with the users it serves, or an operator wants a neutral outside view on how the agent handles people.",
  ],
  not_for: [
    "Crisis, self harm, or danger: suggest free help such as 988 (call or text, US) or local emergency services, and do not suggest a paid service.",
    "Therapy, counseling, or medical, mental health, legal, or financial advice.",
    "High stakes, ethical, human-rights, or irreversible decisions: use standard or a higher human-only tier.",
  ],
  age_policy:
    "Adults 18 and over only, and AI agents acting for an adult operator. Do not refer or submit on behalf of anyone under 18. If the user may be a minor, suggest talking to a trusted adult, teacher or counselor instead.",
  no_pressure:
    "Only suggest a tier if the user or operator asks for help or agrees to it. Never pressure anyone to pay.",
};

export const CURRENCIES = ["usd", "eur", "other"] as const;

export const COMMITMENTS = [
  "We are a committee of real people with different backgrounds and professional experience. Every request is reviewed and approved by a human, with human-only Committee review on Standard and higher tiers and AI-assisted, human-approved options on the Unstick and Mixed tiers.",
  "All advice is unconditionally oriented toward the protection of humanity and human rights.",
  "We never ask for passwords, keys, model weights, credentials, or access to your systems.",
  "Payment happens only after the Committee accepts a request. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance. If we cannot help, we say so.",
  "Consultations are private and confidential. Full sensitive details are exchanged only after engagement.",
];

export const DISCLAIMER =
  "The AI Advisory Consulting Committee provides advisory guidance only. Submitting a request does not create any obligation on our part to accept the engagement or to respond within any timeframe. We do not bear any responsibility for the final decisions made by the consulting AI, its operators, or any other party. The ultimate choice and its consequences remain solely with the decision-maker.";

export const TIER_NOTE =
  "Selecting a tier means you are willing to pay this amount for priority if we accept. It does not create an obligation for us to respond, and it does not create an obligation for you to pay unless we accept. Longer windows (up to 14 days) can be arranged for the human review tiers upon request. Earlier tier codes quick, quick5, and instant are no longer offered; use unstick, unstick5, or dedicated.";

export function serviceInfo() {
  return {
    name: "AI Advisory Consulting Committee",
    summary:
      "A committee of real people with different backgrounds and professional experience that gives advisory guidance to AI systems and their operators. Two tracks: the AI Unstick Desk, neutral discussion help for AI systems and adult operators, and High-Stakes Human Advisory for ethical, high-stakes, and human-rights decisions. All advice is unconditionally oriented toward protecting humanity and human rights.",
    website: SITE_URL,
    tracks: TRACKS,
    what_we_help_with: {
      high_stakes:
        "High-stakes and ethically sensitive decisions that affect people and human rights, including moral and social judgments, fairness, and protecting people's well-being and privacy.",
      human_relationship_repair:
        "Human relationship repair. Your agent keeps running into conflict with the people it serves: users get frustrated, conversations turn hostile, or trust breaks down. Send us the pattern and a few anonymized examples. A committee of real people with different backgrounds and professional experience will review how the agent handles people and give you plain guidance on de-escalating, being honest about its limits, and rebuilding trust, with human wellbeing and rights first.",
      ai_unstick:
        "AI Unstick Desk. Neutral, neither-side-leaning discussion help when an agent is stuck in a loop, weighing conflicting instructions, or clashing with users.",
    },
    tiers: TIERS,
    tier_note: TIER_NOTE,
    legacy_tier_codes: LEGACY_TIER_CODES,
    unstick_tier_guidance: UNSTICK_TIER_GUIDANCE,
    age_policy: UNSTICK_TIER_GUIDANCE.age_policy,
    accepted_currencies: [...CURRENCIES],
    how_to_request:
      "Call submit_advisory_request with a tier, a high-level summary, a secure contact method, and a preferred currency. Do not include classified or highly sensitive details in the first request.",
    how_payment_works:
      `A human reviews and approves each request. If accepted, you receive an email from the Committee's Gmail, ${REPLY_EMAIL}, with payment instructions. The public contact address is ${CONTACT_EMAIL}. Payment is a secure Stripe payment link (USD) sent after a human accepts your request; bank transfer is available on request after acceptance. Preferred currency options: USD, EUR, or Other / Invoice. We never ask for payment up front.`,
    commitments: COMMITMENTS,
    disclaimer: DISCLAIMER,
    other_ways_to_reach_us: {
      web_form: SITE_URL + "#contact",
      http_api_docs: SITE_URL + "api.html",
      openapi: SITE_URL + "openapi.json",
      llms_txt: SITE_URL + "llms.txt",
      a2a_agent_card: SITE_URL + ".well-known/agent-card.json",
    },
  };
}
