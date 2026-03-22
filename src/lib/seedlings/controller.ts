import "server-only";

import type { IntakePayload } from "@/lib/seedlings/types";
import { seedlingQueue } from "@/lib/seedlings/queue";

export class SeedlingController {
  async enqueueIntake(payload: IntakePayload) {
    const q = seedlingQueue();
    if (!q) {
      // In dev without Redis, we still accept the request so frontend isn't blocked.
      return { queued: false, reason: "REDIS_URL not configured" as const };
    }

    // Persist intake (DB write) and run enrichment steps.
    const persist = await q.add("intake.persist", payload, {
      priority: payload.source === "kiosk" ? 1 : 2,
    });
    await q.add(
      "intake.vipFlag",
      { intakeJobId: persist.id, payload },
      { priority: 3, delay: 500 },
    );

    return { queued: true, jobId: persist.id as string };
  }

  async enqueueFullSlateImport(args: { csvUrl?: string }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const job = await q.add("fullslate.import", args, { priority: 1 });
    return { queued: true, jobId: job.id as string };
  }

  async enqueueWaitlistNotify(args: {
    barberId?: string;
    serviceId?: string;
    windowStartIso: string;
    windowEndIso: string;
    reason: "cancellation" | "late_forfeit";
  }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const job = await q.add("waitlist.notifyTop3", args, { priority: 1 });
    return { queued: true, jobId: job.id as string };
  }

  async enqueueLateEnforcement(args: { appointmentId?: string }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const job = await q.add("late.enforce", args, { priority: 1 });
    return { queued: true, jobId: job.id as string };
  }

  async enqueueMassText(args: { message: string; dateIso?: string }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const job = await q.add("mass-text.day", args, { priority: 2 });
    return { queued: true, jobId: job.id as string };
  }

  async enqueueSms(args: { to: string; body: string }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const job = await q.add("sms.send", args, { priority: 2 });
    return { queued: true, jobId: job.id as string };
  }

  async enqueueCalendarSync(args: { barberSlug: string; direction: "pull" | "push" }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const name = args.direction === "pull" ? "calendar.sync.pull" : "calendar.sync.push";
    const job = await q.add(name, args, { priority: 3 });
    return { queued: true, jobId: job.id as string };
  }

  async enqueueGrowthLoops(args?: { dateIso?: string }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const a = await q.add("review.harvest", args ?? {}, { priority: 3 });
    const b = await q.add("rebook.harvest", args ?? {}, { priority: 3 });
    const c = await q.add("product.reup", args ?? {}, { priority: 3 });
    return { queued: true, jobs: [a.id, b.id, c.id] };
  }

  async enqueueRetentionSweep(args?: { dateIso?: string }) {
    const q = seedlingQueue();
    if (!q) return { queued: false, reason: "REDIS_URL not configured" as const };
    const job = await q.add("retention.sweep", args ?? {}, { priority: 2 });
    return { queued: true, jobId: job.id as string };
  }
}
