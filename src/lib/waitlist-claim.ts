import crypto from "crypto";

import { optionalEnv } from "@/lib/env";

export type WaitlistClaimPayload = {
  waitlistEntryId: string;
  clientId: string;
  barberId: string;
  barberSlug: string;
  barberName: string;
  serviceId: string;
  serviceName: string;
  slotStartIso: string;
  slotEndIso: string;
  windowStartIso: string;
  windowEndIso: string;
  expiresIso: string;
};

function secret(): string {
  return optionalEnv("WAITLIST_CLAIM_SECRET") || optionalEnv("POLICY_COOKIE_SECRET") || "";
}

export function signWaitlistClaim(payload: WaitlistClaimPayload) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sec = secret();
  if (!sec) return `${body}.unsigned`;
  const hmac = crypto.createHmac("sha256", sec).update(body).digest("hex");
  return `${body}.${hmac}`;
}

export function verifyWaitlistClaim(token: string | undefined) {
  if (!token) return null;
  const [body, hmac] = token.split(".");
  if (!body || !hmac) return null;
  const sec = secret();
  if (!sec) return null;
  const expected = crypto.createHmac("sha256", sec).update(body).digest("hex");
  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(hmac))) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as WaitlistClaimPayload;
    if (!payload?.waitlistEntryId || !payload?.slotStartIso || !payload?.expiresIso) return null;
    if (Date.parse(payload.expiresIso) < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
