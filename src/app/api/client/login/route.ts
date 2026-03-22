import { NextResponse } from "next/server";
import { z } from "zod";

import {
  createClientProfile,
  persistClientProfile,
  type Vertical,
  serializeClientProfile,
} from "@/lib/client-os";

const BodySchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  vertical: z.enum(["barber", "events", "wellness"]).optional(),
});

export async function POST(req: Request) {
  const json = await req.json().catch(() => null);
  const parsed = BodySchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload" }, { status: 400 });
  }

  const profile = createClientProfile({
    email: parsed.data.email,
    vertical: (parsed.data.vertical ?? "barber") as Vertical,
  });

  await persistClientProfile(profile);

  const res = NextResponse.json({
    ok: true,
    profile,
    redirectTo: "/client/dashboard",
  });
  res.cookies.set("gd_client_profile", serializeClientProfile(profile), {
    path: "/",
    sameSite: "lax",
    httpOnly: true,
  });
  return res;
}
