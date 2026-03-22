export type IntakeSource = "fullslate" | "frontend" | "kiosk" | "unknown";

export type IntakePayload = {
  source: IntakeSource;
  // "Flexible intake": accept a structured profile when available, but allow raw blobs.
  client: {
    name?: string;
    phone?: string;
    email?: string;
  };
  styleProfile?: {
    hairTexture?: string;
    chairPreference?: "quiet" | "social";
    beveragePreference?: string;
    notes?: string;
  };
  legacy?: {
    externalId?: string;
    raw?: unknown;
  };
};

export type SeedlingJobName =
  | "intake.persist"
  | "intake.vipFlag"
  | "fullslate.import"
  | "ghost.monitor"
  | "sms.send"
  | "mass-text.day"
  | "waitlist.notifyTop3"
  | "waitlist.promote"
  | "late.enforce"
  | "review.harvest"
  | "rebook.harvest"
  | "product.reup"
  | "retention.sweep"
  | "calendar.sync.pull"
  | "calendar.sync.push";
