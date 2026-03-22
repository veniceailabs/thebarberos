import { DateTime } from "luxon";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { servicesCatalog } from "@/lib/services";

export type UpsellOption = {
  id: string;
  label: string;
  priceCents: number;
  description: string;
  recommended?: boolean;
};

export type ClientSnapshot = {
  preferredServiceId?: string | null;
  preferredServiceName?: string | null;
  preferredBarberSlug?: string | null;
  preferredBarberName?: string | null;
  lastVisitIso?: string | null;
  daysSinceLastVisit?: number | null;
  beveragePreference?: string | null;
  hairTexture?: string | null;
  chairPreference?: string | null;
  notes?: string | null;
  birthday?: string | null;
};

export type RetentionTouch = {
  day: number;
  label: string;
  message: string;
};

export type RetentionTouchWithIso = RetentionTouch & {
  iso: string | null;
};

function asRecord(input: unknown): Record<string, unknown> | null {
  if (!input || typeof input !== "object") return null;
  return input as Record<string, unknown>;
}

function normalizeText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function serviceNameById(serviceId?: string | null) {
  if (!serviceId) return null;
  for (const category of servicesCatalog.categories) {
    const match = category.services.find((service) => service.id === serviceId);
    if (match) return match.name;
  }
  return null;
}

export function parseAppointmentNotes(notes?: string | null) {
  if (!notes) return null;
  try {
    const parsed = JSON.parse(notes) as Record<string, unknown>;
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function serializeAppointmentNotes(input: {
  notes?: string | null;
  upsells?: Array<Pick<UpsellOption, "id" | "label" | "priceCents">>;
  source?: string;
}) {
  const payload: Record<string, unknown> = {};
  const baseNotes = normalizeText(input.notes);
  if (baseNotes) payload.notes = baseNotes;
  if (input.upsells && input.upsells.length > 0) {
    payload.upsells = input.upsells.map((u) => ({
      id: u.id,
      label: u.label,
      priceCents: u.priceCents,
    }));
  }
  if (input.source) payload.source = input.source;
  return Object.keys(payload).length > 0 ? JSON.stringify(payload) : null;
}

export function buildUpsellOptions(args: {
  serviceId: string;
  client?: {
    lastServices?: string[];
    avgTicketCents?: number | null;
    visitFrequencyDays?: number | null;
    preferences?: unknown;
  };
}) {
  const prefs = asRecord(args.client?.preferences);
  const preferred = normalizeText(prefs?.preferredUpsellId);
  const favorite = normalizeText(prefs?.favoriteUpsellId);
  const lastServices = (args.client?.lastServices ?? []).map((s) => s.toLowerCase());
  const avgTicketCents = args.client?.avgTicketCents ?? null;
  const visitFrequencyDays = args.client?.visitFrequencyDays ?? null;
  const serviceId = args.serviceId;

  const byService: Record<string, UpsellOption[]> = {
    "master-cut": [
      {
        id: "beard-line",
        label: "Beard Line",
        priceCents: 1500,
        description: "Crisp line-up to finish the cut.",
        recommended: true,
      },
      {
        id: "hot-towel",
        label: "Hot Towel Finish",
        priceCents: 2000,
        description: "Premium towel service and rinse.",
      },
      {
        id: "enhancement",
        label: "Enhancement",
        priceCents: 1000,
        description: "Clean edge enhancement for sharper detail.",
      },
    ],
    "master-cut-deluxe": [
      {
        id: "beard-line",
        label: "Beard Line",
        priceCents: 1500,
        description: "Keep the deluxe cut and line the beard.",
        recommended: true,
      },
      {
        id: "hot-towel",
        label: "Hot Towel Finish",
        priceCents: 2000,
        description: "Premium towel service and rinse.",
      },
    ],
    "beard-shape": [
      {
        id: "enhancement",
        label: "Enhancement",
        priceCents: 1000,
        description: "Sharper edges and visual finish.",
        recommended: true,
      },
      {
        id: "hot-towel",
        label: "Hot Towel Finish",
        priceCents: 1500,
        description: "Premium towel service and skin comfort.",
      },
    ],
    "beard-engineering-full": [
      {
        id: "enhancement",
        label: "Enhancement",
        priceCents: 1000,
        description: "Sharper edges and visual finish.",
        recommended: true,
      },
      {
        id: "shape-up",
        label: "Line-Up Refresh",
        priceCents: 1500,
        description: "Keeps the silhouette sharp between visits.",
      },
    ],
    "hot-towel-shave": [
      {
        id: "beard-line",
        label: "Beard Line",
        priceCents: 1500,
        description: "Add the beard detail before the shave finish.",
        recommended: true,
      },
      {
        id: "enhancement",
        label: "Enhancement",
        priceCents: 1000,
        description: "Sharper edges and visual finish.",
      },
    ],
  };

  const base = byService[serviceId] ?? [
    {
      id: "beard-line",
      label: "Beard Line",
      priceCents: 1500,
      description: "Tighten the look before checkout.",
      recommended: true,
    },
  ];

  const behaviorSignals = {
    beardHistory: lastServices.some((service) => service.includes("beard")),
    lowTicket: typeof avgTicketCents === "number" ? avgTicketCents < 6000 : false,
    highFrequency: typeof visitFrequencyDays === "number" ? visitFrequencyDays > 20 : false,
  };

  const personalizedBase = base.map((option) => {
    const boostByHistory =
      behaviorSignals.beardHistory &&
      (option.id === "beard-line" || option.id === "hot-towel" || option.id === "enhancement");
    const boostByValue = behaviorSignals.lowTicket && option.id === "enhancement";
    const boostByCycle = behaviorSignals.highFrequency && option.id === "hot-towel";
    const recommended = Boolean(
      option.recommended ||
        option.id === preferred ||
        option.id === favorite ||
        boostByHistory ||
        boostByValue ||
        boostByCycle ||
        option.id === "beard-line",
    );
    return {
      ...option,
      recommended,
    };
  });

  const heading =
    behaviorSignals.beardHistory || behaviorSignals.lowTicket || behaviorSignals.highFrequency
      ? "Recommended for you"
      : "Most Popular";
  const rationale = behaviorSignals.beardHistory
    ? "Based on your last services."
    : behaviorSignals.lowTicket
      ? "Based on ticket size growth."
      : behaviorSignals.highFrequency
        ? "Based on your visit frequency."
        : "Based on the selected service.";

  return {
    heading,
    rationale,
    options: personalizedBase,
  };
}

export function buildClientSnapshot(args: {
  client: {
    theUsualServiceId?: string | null;
    preferences?: unknown;
    notes?: string | null;
  };
  appointments: Array<{
    startAt: Date;
    barber: { slug: string; name: string };
    service: { id: string; name: string };
    status: string;
  }>;
}): ClientSnapshot & {
  cycleDays?: number | null;
  nextVisitIso?: string | null;
  reminderIso?: string | null;
  winbackIso?: string | null;
} {
  const completed = args.appointments
    .filter((appt) => appt.status === "COMPLETED")
    .sort((a, b) => b.startAt.getTime() - a.startAt.getTime());
  const last = completed[0] ?? args.appointments[0] ?? null;
  const intervals: number[] = [];
  for (let i = 0; i < completed.length - 1; i += 1) {
    const cur = completed[i];
    const prev = completed[i + 1];
    const deltaDays = (cur.startAt.getTime() - prev.startAt.getTime()) / 86_400_000;
    if (deltaDays > 0 && deltaDays < 90) intervals.push(deltaDays);
  }
  const avgCycleDays = intervals.length
    ? Math.max(7, Math.min(45, Math.round(intervals.reduce((a, b) => a + b, 0) / intervals.length)))
    : 21;

  const now = DateTime.now().setZone(SHOP_TIME_ZONE);
  const lastVisit = last ? DateTime.fromJSDate(last.startAt, { zone: SHOP_TIME_ZONE }) : null;
  const nextVisit = lastVisit ? lastVisit.plus({ days: avgCycleDays }) : null;
  const reminder = nextVisit ? nextVisit.minus({ days: 2 }) : null;
  const winback = lastVisit ? lastVisit.plus({ days: 60 }) : null;

  const prefs = asRecord(args.client.preferences);
  const snapshot: ClientSnapshot & {
    cycleDays?: number | null;
    nextVisitIso?: string | null;
    reminderIso?: string | null;
    winbackIso?: string | null;
  } = {
    preferredServiceId: args.client.theUsualServiceId ?? last?.service.id ?? null,
    preferredServiceName:
      serviceNameById(args.client.theUsualServiceId ?? last?.service.id ?? null) ??
      last?.service.name ??
      null,
    preferredBarberSlug: last?.barber.slug ?? null,
    preferredBarberName: last?.barber.name ?? null,
    lastVisitIso: lastVisit?.toISO() ?? null,
    daysSinceLastVisit: lastVisit
      ? Math.max(0, Math.round(now.diff(lastVisit, "days").days))
      : null,
    beveragePreference: normalizeText(prefs?.beveragePreference) || null,
    hairTexture: normalizeText(prefs?.hairTexture) || null,
    chairPreference: normalizeText(prefs?.chairPreference) || null,
    notes: normalizeText(args.client.notes) || null,
    birthday: normalizeText(prefs?.birthday) || null,
    cycleDays: avgCycleDays,
    nextVisitIso: nextVisit?.toISO() ?? null,
    reminderIso: reminder?.toISO() ?? null,
    winbackIso: winback?.toISO() ?? null,
  };
  return snapshot;
}

export function buildRetentionTouches(args: {
  clientName?: string | null;
  lastVisitIso?: string | null;
}): RetentionTouchWithIso[] {
  const name = args.clientName?.trim() || "client";
  const last = args.lastVisitIso
    ? DateTime.fromISO(args.lastVisitIso, { zone: SHOP_TIME_ZONE })
    : DateTime.now().setZone(SHOP_TIME_ZONE);
  return [
    {
      day: 0,
      label: "Booking confirmation",
      message: `${name}, your booking is confirmed.`,
    },
    {
      day: 14,
      label: "Rebook reminder",
      message: `You're about due again, ${name}. Want your usual slot?`,
    },
    {
      day: 21,
      label: "Usual ping",
      message: `${name}, want me to lock in your usual cut?`,
    },
    {
      day: 30,
      label: "Due now",
      message: `${name}, you’re due. Let’s get you back in the chair.`,
    },
    {
      day: 45,
      label: "Win-back",
      message: `We miss you, ${name}. Want a priority reset appointment?`,
    },
  ].map((touch) => ({
    ...touch,
    iso: last.plus({ days: touch.day }).toISO(),
  }));
}
