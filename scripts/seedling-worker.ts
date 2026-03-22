import { Worker } from "bullmq";
import { DateTime } from "luxon";
import Twilio from "twilio";

import { SHOP_TIME_ZONE } from "@/lib/booking/config";
import { optionalEnv } from "@/lib/env";
import { prisma } from "@/lib/prisma";
import { SeedlingController } from "@/lib/seedlings/controller";
import { seedlingConnection } from "@/lib/seedlings/queue";
import type { SeedlingJobName } from "@/lib/seedlings/types";
import { signWaitlistClaim } from "@/lib/waitlist-claim";

function log(...args: unknown[]) {
  console.log("[seedling-worker]", ...args);
}

async function sendSms(to: string, body: string) {
  const sid = optionalEnv("TWILIO_ACCOUNT_SID");
  const token = optionalEnv("TWILIO_AUTH_TOKEN");
  const from = optionalEnv("TWILIO_FROM_NUMBER");
  if (!sid || !token || !from) {
    log("sms.skip.missing_config", { to, body });
    return { skipped: true };
  }
  const client = Twilio(sid, token);
  await client.messages.create({ to, from, body });
  return { sent: true };
}

async function notifyTop3Waitlist(args: {
  barberId?: string;
  serviceId?: string;
  windowStartIso: string;
  windowEndIso: string;
  reason: "cancellation" | "late_forfeit";
}) {
  const start = new Date(args.windowStartIso);
  const end = new Date(args.windowEndIso);
  const entries = await prisma.waitlistEntry.findMany({
    where: {
      status: "ACTIVE",
      windowStart: { lte: end },
      windowEnd: { gte: start },
      barberId: args.barberId ?? undefined,
      serviceId: args.serviceId ?? undefined,
    },
    include: { client: true, barber: true, service: true },
    orderBy: { createdAt: "asc" },
    take: 3,
  });
  for (const entry of entries) {
    const barber = entry.barber ?? (args.barberId ? await prisma.barber.findUnique({ where: { id: args.barberId } }) : null);
    const service = entry.service ?? (args.serviceId ? await prisma.service.findUnique({ where: { id: args.serviceId } }) : null);
    if (!barber || !service) continue;
    const slotStart = entry.windowStart.toISOString();
    const slotEnd = new Date(entry.windowStart.getTime() + (service.durationMin + service.bufferMinAfter) * 60000).toISOString();
    const expires = DateTime.now().setZone(SHOP_TIME_ZONE).plus({ hours: 4 }).toISO() || new Date(Date.now() + 4 * 3600000).toISOString();
    const claimToken = signWaitlistClaim({
      waitlistEntryId: entry.id,
      clientId: entry.clientId,
      barberId: barber.id,
      barberSlug: barber.slug,
      barberName: barber.name,
      serviceId: service.id,
      serviceName: service.name,
      slotStartIso: slotStart,
      slotEndIso: slotEnd,
      windowStartIso: entry.windowStart.toISOString(),
      windowEndIso: entry.windowEnd.toISOString(),
      expiresIso: expires,
    });
    const base = process.env.NEXT_PUBLIC_APP_URL || "https://thebarberos.vercel.app";
    const claimUrl = `${base}/api/waitlist/claim?token=${encodeURIComponent(claimToken)}`;
    await prisma.waitlistEntry.update({
      where: { id: entry.id },
      data: { status: "NOTIFIED", notifiedAt: new Date() },
    });
    if (entry.client.phone) {
      await sendSms(
        entry.client.phone,
        `🔥 ${DateTime.fromJSDate(entry.windowStart, { zone: SHOP_TIME_ZONE }).toFormat("h:mm a")} just opened. Claim Slot Now: ${claimUrl}`,
      );
    }
  }
  return { notified: entries.length };
}

async function runRetentionSweep() {
  const clients = await prisma.client.findMany({
    where: {
      phone: { not: null },
    },
    include: {
      appointments: {
        orderBy: { startAt: "desc" },
        take: 10,
        include: { service: true },
      },
    },
    take: 500,
  });
  const now = DateTime.now().setZone(SHOP_TIME_ZONE).startOf("day");
  let sent = 0;
  for (const client of clients) {
    const last = client.appointments[0];
    if (!last) continue;
    const days = Math.max(0, Math.round(now.diff(DateTime.fromJSDate(last.startAt, { zone: SHOP_TIME_ZONE }), "days").days));
    let body = "";
    if (days === 14) body = `You're about due again. Want your usual cut?`;
    if (days === 21) body = `Want me to lock in your usual barber time?`;
    if (days === 30) body = `You’re due. Let's get you back in the chair.`;
    if (days === 45) body = `We miss you. Want a priority reset appointment?`;
    if (!body) continue;
    await sendSms(client.phone!, `Barber OS ${body}`);
    sent += 1;
  }
  return { sent };
}

async function enforceLateOne(appointmentId?: string) {
  const now = DateTime.now().setZone(SHOP_TIME_ZONE);
  const graceCutoff = now.minus({ minutes: 5 }).toJSDate();
  const targets = await prisma.appointment.findMany({
    where: appointmentId
      ? { id: appointmentId }
      : {
          startAt: { lte: graceCutoff },
          status: { in: ["BOOKED", "CHECKED_IN"] },
        },
    include: { client: true, service: true },
    take: appointmentId ? 1 : 200,
  });
  const seedling = new SeedlingController();
  for (const appt of targets) {
    if (appt.status === "IN_CHAIR" || appt.status === "COMPLETED") continue;
    await prisma.$transaction(async (tx) => {
      await tx.appointment.update({
        where: { id: appt.id },
        data: { status: "LATE_FORFEIT" },
      });
      await tx.client.update({
        where: { id: appt.clientId },
        data: { lateCount: { increment: 1 } },
      });
      await tx.transaction.create({
        data: {
          appointmentId: appt.id,
          type: "FORFEITED_FUNDS",
          amountCents: appt.service.depositCents,
          provider: "system",
        },
      });
    });

    if (appt.client.phone) {
      await sendSms(
        appt.client.phone,
        "We missed you today. Want to reschedule? Reply REBOOK and we’ll pull a priority slot back for you.",
      );
    }

    await seedling.enqueueWaitlistNotify({
      barberId: appt.barberId,
      serviceId: appt.serviceId,
      windowStartIso: appt.startAt.toISOString(),
      windowEndIso: appt.endAt.toISOString(),
      reason: "late_forfeit",
    });
  }
  return { enforced: targets.length };
}

async function main() {
  const conn = seedlingConnection();
  if (!conn) {
    log("REDIS_URL not configured; worker will not start.");
    process.exit(1);
  }

  const worker = new Worker<unknown, unknown, SeedlingJobName>(
    "hom-seedlings",
    async (job) => {
      // Phase 2 skeleton: wire these to DB + Twilio + Stripe as credentials land.
      switch (job.name) {
        case "intake.persist": {
          log("intake.persist", job.id);
          return { ok: true };
        }
        case "intake.vipFlag": {
          const data = job.data as {
            payload?: { client?: { phone?: string; email?: string } };
          };
          const phone = data.payload?.client?.phone;
          const email = data.payload?.client?.email;
          if (!phone && !email) return { ok: true, reason: "no_identity" };
          const client = await prisma.client.findFirst({
            where: {
              OR: [
                ...(phone ? [{ phone }] : []),
                ...(email ? [{ email }] : []),
              ],
            },
          });
          if (!client) return { ok: true, reason: "client_not_found" };
          const since = DateTime.now().setZone(SHOP_TIME_ZONE).minus({ year: 1 }).toJSDate();
          const tx = await prisma.transaction.aggregate({
            _sum: { amountCents: true },
            where: {
              createdAt: { gte: since },
              appointment: { clientId: client.id },
              type: { in: ["SERVICE", "DEPOSIT", "TIP", "PRODUCT_SALE"] },
            },
          });
          const spend = tx._sum.amountCents ?? 0;
          await prisma.client.update({
            where: { id: client.id },
            data: { isVIP: spend >= 50_000 },
          });
          return { ok: true, spend };
        }
        case "fullslate.import": {
          log("fullslate.import", job.id);
          return { ok: true };
        }
        case "ghost.monitor": {
          log("ghost.monitor", job.id);
          return { ok: true };
        }
        case "sms.send": {
          const data = job.data as { to: string; body: string };
          return sendSms(data.to, data.body);
        }
        case "mass-text.day": {
          const data = job.data as { message: string; dateIso?: string };
          const day = data.dateIso
            ? DateTime.fromISO(data.dateIso, { zone: SHOP_TIME_ZONE })
            : DateTime.now().setZone(SHOP_TIME_ZONE);
          const start = day.startOf("day").toJSDate();
          const end = day.endOf("day").toJSDate();
          const appointments = await prisma.appointment.findMany({
            where: {
              startAt: { gte: start, lte: end },
              status: { in: ["BOOKED", "CHECKED_IN", "IN_CHAIR"] },
            },
            include: { client: true },
          });
          let sent = 0;
          for (const a of appointments) {
            if (!a.client.phone) continue;
            await sendSms(a.client.phone, data.message);
            sent += 1;
          }
          return { ok: true, sent };
        }
        case "waitlist.notifyTop3": {
          return notifyTop3Waitlist(
            job.data as {
              barberId?: string;
              serviceId?: string;
              windowStartIso: string;
              windowEndIso: string;
              reason: "cancellation" | "late_forfeit";
            },
          );
        }
        case "waitlist.promote": {
          log("waitlist.promote", job.id);
          return { ok: true };
        }
        case "late.enforce": {
          const data = job.data as { appointmentId?: string };
          return enforceLateOne(data.appointmentId);
        }
        case "review.harvest": {
          const twoHoursAgo = DateTime.now()
            .setZone(SHOP_TIME_ZONE)
            .minus({ hours: 2 })
            .toJSDate();
          const oneHourWindowAgo = DateTime.now()
            .setZone(SHOP_TIME_ZONE)
            .minus({ hours: 3 })
            .toJSDate();
          const appts = await prisma.appointment.findMany({
            where: {
              status: "COMPLETED",
              endAt: { gte: oneHourWindowAgo, lte: twoHoursAgo },
            },
            include: { client: true },
            take: 200,
          });
          let sent = 0;
          for (const a of appts) {
            if (!a.client.phone) continue;
            await sendSms(
              a.client.phone,
              "Thanks for visiting Barber OS. Tap to leave a quick Google review.",
            );
            sent += 1;
          }
          return { ok: true, sent };
        }
        case "rebook.harvest": {
          const cutoff = DateTime.now().setZone(SHOP_TIME_ZONE).minus({ weeks: 4 }).toJSDate();
          const clients = await prisma.client.findMany({
            where: { appointments: { none: { startAt: { gte: cutoff } } } },
            take: 200,
          });
          let sent = 0;
          for (const c of clients) {
            if (!c.phone) continue;
            await sendSms(
              c.phone,
              "We miss you. Tap once to rebook at your preferred time.",
            );
            sent += 1;
          }
          return { ok: true, sent };
        }
        case "product.reup": {
          const cutoff = DateTime.now().setZone(SHOP_TIME_ZONE).minus({ days: 45 }).toJSDate();
          const tx = await prisma.transaction.findMany({
            where: {
              type: "PRODUCT_SALE",
              createdAt: { lte: cutoff },
            },
            include: { appointment: { include: { client: true } } },
            take: 200,
          });
          let sent = 0;
          for (const t of tx) {
            const phone = t.appointment?.client.phone;
            if (!phone) continue;
            await sendSms(
              phone,
              "Your product may be running low. Reply REUP and we’ll prep pickup.",
            );
            sent += 1;
          }
          return { ok: true, sent };
        }
        case "retention.sweep": {
          return runRetentionSweep();
        }
        case "calendar.sync.pull": {
          log("calendar.sync.pull", job.id);
          return { ok: true };
        }
        case "calendar.sync.push": {
          log("calendar.sync.push", job.id);
          return { ok: true };
        }
        default: {
          // Exhaustive guard
          throw new Error(`Unknown job: ${job.name}`);
        }
      }
    },
    { connection: conn },
  );

  worker.on("completed", (job) => log("completed", job.id, job.name));
  worker.on("failed", (job, err) => log("failed", job?.id, job?.name, err?.message));

  const port = optionalEnv("PORT") || "3000";
  log(`running (web app likely on :${port})`);

  const seedling = new SeedlingController();
  let lastSweepDate = "";
  async function autoRunRevenueEngine() {
    const today = DateTime.now().setZone(SHOP_TIME_ZONE).toISODate() || "";
    if (!today || today === lastSweepDate) return;
    lastSweepDate = today;
    await seedling.enqueueGrowthLoops({ dateIso: today });
    await seedling.enqueueRetentionSweep({ dateIso: today });
    log("auto.revenue.engine", today);
  }

  void autoRunRevenueEngine();
  const sweepTimer = setInterval(() => {
    void autoRunRevenueEngine();
  }, 60 * 60 * 1000);
  sweepTimer.unref?.();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
