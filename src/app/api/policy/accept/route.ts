import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { policyCookieName, signPolicyAcceptance } from "@/lib/policy";
import { z } from "zod";

const BodySchema = z.object({
  serviceId: z.string().min(1),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) return NextResponse.json({ ok: false }, { status: 400 });

  const { serviceId } = parsed.data;
  const tsIso = new Date().toISOString();
  const value = signPolicyAcceptance(serviceId, tsIso);

  const store = await cookies();
  store.set(policyCookieName(serviceId), value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 6, // 6 hours
  });

  return NextResponse.json({ ok: true });
}

