import crypto from "crypto";

import { optionalEnv } from "@/lib/env";

// Server-side anti-tamper gate for "Strict Policy" before checkout.
// Cookie value: `${ts}.${hmac}`, where hmac = HMAC_SHA256(secret, `${serviceId}.${ts}`)

function secret(): string {
  const v = optionalEnv("POLICY_COOKIE_SECRET");
  // In dev, allow running without secrets (but checkout won't be gated).
  return v || "";
}

export function policyCookieName(serviceId: string) {
  return `hom_policy_${serviceId}`;
}

export function signPolicyAcceptance(serviceId: string, tsIso: string) {
  const sec = secret();
  if (!sec) return `${tsIso}.unsigned`;
  const h = crypto
    .createHmac("sha256", sec)
    .update(`${serviceId}.${tsIso}`)
    .digest("hex");
  return `${tsIso}.${h}`;
}

export function verifyPolicyAcceptance(serviceId: string, value: string | undefined) {
  if (!value) return false;
  const [tsIso, hmac] = value.split(".");
  if (!tsIso || !hmac) return false;
  const sec = secret();
  if (!sec) return false;
  const expected = crypto
    .createHmac("sha256", sec)
    .update(`${serviceId}.${tsIso}`)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(hmac));
  } catch {
    return false;
  }
}

