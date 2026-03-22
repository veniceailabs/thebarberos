import crypto from "crypto";

import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/prisma";

export type Vertical = "barber" | "events" | "wellness" | "default";

export type ClientProfile = {
  id: string;
  email: string;
  businessName: string;
  vertical: Vertical;
  brandName: string;
  features: string[];
  sessionToken: string;
  lastLoggedInAt?: string | null;
};

export type DashboardConfig = {
  brand: string;
  vertical: Vertical;
  title: string;
  hero: string;
  sidebar: string[];
  primaryActions: string[];
  labelSet: string;
};

const DEFAULT_FEATURES = ["revenue_engine", "waitlist", "team_tracking"];

function deriveBusinessNameFromEmail(email: string) {
  const localPart = email.split("@")[0] || "Barber";
  const readable = localPart
    .replace(/[._-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());
  return `${readable || "Barber"} Barber Shop`;
}

export const barberOSConfig: DashboardConfig = {
  brand: "Barber OS",
  vertical: "barber",
  title: "Barber OS",
  hero: "Built for every chair on the floor.",
  sidebar: [
    "Overview",
    "Chair Flow",
    "Bookings",
    "Clients",
    "Revenue Engine",
    "Waitlist",
    "Team",
    "Marketing",
    "Products",
  ],
  primaryActions: ["Fill Chairs", "Run Rebook"],
  labelSet: "barber",
};

export const eventOSConfig: DashboardConfig = {
  brand: "Going Digital",
  vertical: "events",
  title: "Event OS",
  hero: "Built for every booking window that needs control.",
  sidebar: ["Overview", "Pipeline", "Bookings", "Clients", "Revenue", "Messaging", "Settings"],
  primaryActions: ["Fill Gaps", "Send Follow-Up"],
  labelSet: "events",
};

export const wellnessOSConfig: DashboardConfig = {
  brand: "Going Digital",
  vertical: "wellness",
  title: "Wellness OS",
  hero: "Built for every client flow that needs structure.",
  sidebar: ["Overview", "Appointments", "Clients", "Revenue", "Automations", "Settings"],
  primaryActions: ["Book Sessions", "Run Rebook"],
  labelSet: "wellness",
};

export const defaultDashboardConfig: DashboardConfig = {
  brand: "Going Digital",
  vertical: "default",
  title: "Business OS",
  hero: "One platform. One dashboard. One control layer.",
  sidebar: ["Overview", "Clients", "Automations", "Settings"],
  primaryActions: ["Open Dashboard"],
  labelSet: "default",
};

export function resolveDashboard(profile: Pick<ClientProfile, "vertical" | "brandName">) {
  switch (profile.vertical) {
    case "barber":
      return barberOSConfig;
    case "events":
      return eventOSConfig;
    case "wellness":
      return wellnessOSConfig;
    default:
      return {
        ...defaultDashboardConfig,
        brand: profile.brandName || defaultDashboardConfig.brand,
      };
  }
}

function normalizeFeatures(input: unknown): string[] {
  if (!Array.isArray(input)) return DEFAULT_FEATURES;
  return input.filter((item): item is string => typeof item === "string").slice(0, 20);
}

export function serializeClientProfile(profile: ClientProfile) {
  return JSON.stringify(profile);
}

export function parseClientProfileCookie(raw?: string | null): ClientProfile | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ClientProfile>;
    if (!parsed.email || !parsed.businessName) return null;
    return {
      id: parsed.id || crypto.randomUUID(),
      email: parsed.email,
      businessName: parsed.businessName,
      vertical: parsed.vertical === "events" || parsed.vertical === "wellness" ? parsed.vertical : "barber",
      brandName: parsed.brandName || "Barber OS",
      features: normalizeFeatures(parsed.features),
      sessionToken: parsed.sessionToken || crypto.randomUUID(),
      lastLoggedInAt: parsed.lastLoggedInAt || null,
    } as ClientProfile;
  } catch {
    return null;
  }
}

export async function resolveClientProfileFromRequest() {
  const cookieStore = await cookies();
  const raw = cookieStore.get("gd_client_profile")?.value ?? null;
  const fromCookie = parseClientProfileCookie(raw);
  if (fromCookie) return fromCookie;

  try {
    const row = await prisma.clientProfile.findFirst({
      orderBy: { updatedAt: "desc" },
    });
    if (!row) return null;
    return {
      id: row.id,
      email: row.email,
      businessName: row.businessName,
      vertical:
        row.vertical === "events" || row.vertical === "wellness" ? row.vertical : "barber",
      brandName: row.brandName || "Barber OS",
      features: normalizeFeatures(row.features),
      sessionToken: row.sessionToken || crypto.randomUUID(),
      lastLoggedInAt: row.lastLoggedInAt ? row.lastLoggedInAt.toISOString() : null,
    } as ClientProfile;
  } catch {
    return null;
  }
}

export async function persistClientProfile(profile: ClientProfile) {
  if (!process.env.DATABASE_URL) {
    return;
  }

  try {
    await prisma.clientProfile.upsert({
      where: { email: profile.email },
      create: {
        id: profile.id,
        email: profile.email,
        businessName: profile.businessName,
        vertical: profile.vertical,
        brandName: profile.brandName,
        features: profile.features as Prisma.InputJsonValue,
        sessionToken: profile.sessionToken,
        lastLoggedInAt: new Date(),
      },
      update: {
        businessName: profile.businessName,
        vertical: profile.vertical,
        brandName: profile.brandName,
        features: profile.features as Prisma.InputJsonValue,
        sessionToken: profile.sessionToken,
        lastLoggedInAt: new Date(),
      },
    });
  } catch {
    // The app can still function with the session cookie alone when DATABASE_URL is absent.
  }
}

export function createClientProfile(input: {
  email: string;
  businessName?: string;
  vertical?: Vertical;
  brandName?: string;
  features?: string[];
}): ClientProfile {
  const vertical = input.vertical === "events" || input.vertical === "wellness" ? input.vertical : "barber";
  const businessName = input.businessName?.trim() || deriveBusinessNameFromEmail(input.email);
  return {
    id: crypto.randomUUID(),
    email: input.email,
    businessName,
    vertical,
    brandName: input.brandName || "Barber OS",
    features: input.features?.length ? input.features : DEFAULT_FEATURES,
    sessionToken: crypto.randomUUID(),
    lastLoggedInAt: new Date().toISOString(),
  };
}
