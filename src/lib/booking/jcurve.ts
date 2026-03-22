import { DateTime } from "luxon";

import { BOOKING_INCREMENT_MIN, BUFFER_MIN, LEAD_TIME_MIN } from "@/lib/booking/config";
import { barberWorkingWindowFromDb, busyIntervalsFromDb } from "@/lib/booking/db";
import type { AvailabilitySlot, BusyInterval } from "@/lib/booking/types";
import { enumerateStarts, intervalOverlaps, nowInShopTz } from "@/lib/booking/time";

type ComputeAvailabilityArgs = {
  windowStart: DateTime;
  windowEnd: DateTime;
  serviceDurationMin: number;
  bufferMin?: number;
  leadTimeMin?: number;
  minBookableBlockMin: number;
  busy: BusyInterval[];
};

function mergeBusy(busy: BusyInterval[]) {
  const sorted = [...busy].sort((a, b) => a.startMs - b.startMs);
  const out: BusyInterval[] = [];
  for (const cur of sorted) {
    const last = out[out.length - 1];
    if (!last || cur.startMs > last.endMs) {
      out.push({ ...cur });
    } else {
      last.endMs = Math.max(last.endMs, cur.endMs);
    }
  }
  return out;
}

function computeFreeWindows(windowStartMs: number, windowEndMs: number, busy: BusyInterval[]) {
  const merged = mergeBusy(
    busy
      .map((b) => ({
        startMs: Math.max(b.startMs, windowStartMs),
        endMs: Math.min(b.endMs, windowEndMs),
      }))
      .filter((b) => b.endMs > b.startMs),
  );

  const free: Array<{ startMs: number; endMs: number }> = [];
  let cursor = windowStartMs;
  for (const b of merged) {
    if (b.startMs > cursor) free.push({ startMs: cursor, endMs: b.startMs });
    cursor = Math.max(cursor, b.endMs);
  }
  if (cursor < windowEndMs) free.push({ startMs: cursor, endMs: windowEndMs });
  return free;
}

function scoreStart(args: {
  startMs: number;
  blockMs: number;
  freeStartMs: number;
  freeEndMs: number;
  minBookableBlockMs: number;
  // Busy boundaries (for stacking preference)
  boundariesMs: number[];
}) {
  const { startMs, blockMs, freeStartMs, freeEndMs, minBookableBlockMs, boundariesMs } =
    args;

  const endMs = startMs + blockMs;
  const gapBefore = startMs - freeStartMs;
  const gapAfter = freeEndMs - endMs;

  let score = 0;

  // Prefer perfect stacking against a boundary.
  if (gapBefore === 0) score += 60;
  if (gapAfter === 0) score += 60;

  // Penalize creation of dead gaps (a.k.a. "15 minute unbookable gaps").
  // We generalize: any positive remainder gap smaller than the smallest bookable service block.
  if (gapBefore > 0 && gapBefore < minBookableBlockMs) score -= 1200 + gapBefore / 60000;
  if (gapAfter > 0 && gapAfter < minBookableBlockMs) score -= 1200 + gapAfter / 60000;

  // Encourage slots that make remaining gaps align to the 15-min grid.
  // (Usually true already, but helps if window starts off-grid due to lead time.)
  const incMs = BOOKING_INCREMENT_MIN * 60_000;
  score -= (gapBefore % incMs) ? 20 : 0;
  score -= (gapAfter % incMs) ? 20 : 0;

  // Stacking preference: be close to an existing appointment boundary
  // to reduce fragmentation across the day.
  // Bonus decays over 90 minutes.
  let nearest = Infinity;
  for (const b of boundariesMs) {
    nearest = Math.min(nearest, Math.abs(startMs - b), Math.abs(endMs - b));
  }
  if (Number.isFinite(nearest)) {
    const nearestMin = nearest / 60_000;
    const bonus = Math.max(0, 90 - nearestMin);
    score += bonus;
  }

  // Tie-breaker: slightly prefer earlier options (keeps browsing snappy).
  score -= (startMs - freeStartMs) / 60_000 / 1000;

  return score;
}

export function computeAvailabilityJCurve({
  windowStart,
  windowEnd,
  serviceDurationMin,
  bufferMin = BUFFER_MIN,
  leadTimeMin = LEAD_TIME_MIN,
  minBookableBlockMin,
  busy,
}: ComputeAvailabilityArgs): AvailabilitySlot[] {
  const leadGate = nowInShopTz().plus({ minutes: leadTimeMin });
  const gateStart = windowStart.toMillis() < leadGate.toMillis() ? leadGate : windowStart;

  const windowStartMs = gateStart.toMillis();
  const windowEndMs = windowEnd.toMillis();

  const blockMs = (serviceDurationMin + bufferMin) * 60_000;
  const minBookableBlockMs = minBookableBlockMin * 60_000;

  // Busy intervals should include their own buffer already. If your source does not,
  // extend them before passing in.
  const freeWindows = computeFreeWindows(windowStartMs, windowEndMs, busy);
  const boundariesMs = mergeBusy(busy).flatMap((b) => [b.startMs, b.endMs]);

  const slots: AvailabilitySlot[] = [];

  for (const free of freeWindows) {
    // Candidate starts must allow the full block (service + buffer) inside free window.
    const zone = windowStart.zoneName || "UTC";
    const freeStart = DateTime.fromMillis(free.startMs, { zone });
    const freeEnd = DateTime.fromMillis(free.endMs, { zone });
    const starts = enumerateStarts(freeStart, freeEnd, BOOKING_INCREMENT_MIN);

    for (const s of starts) {
      const startMs = s.toMillis();
      const endMs = startMs + blockMs;
      if (endMs > free.endMs) continue;

      // Double-check overlap with busy (defensive).
      let overlaps = false;
      for (const b of busy) {
        if (intervalOverlaps(startMs, endMs, b.startMs, b.endMs)) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const score = scoreStart({
        startMs,
        blockMs,
        freeStartMs: free.startMs,
        freeEndMs: free.endMs,
        minBookableBlockMs,
        boundariesMs,
      });
      slots.push({ startIso: s.toISO()!, score });
    }
  }

  // Sort by J-curve score (best first), then time asc.
  slots.sort((a, b) => b.score - a.score || a.startIso.localeCompare(b.startIso));
  return slots;
}

export async function computeAvailabilityForBarberFromDb(args: {
  barberSlug: string;
  isoDate: string;
  shopId?: string | null;
  serviceDurationMin: number;
  minBookableBlockMin: number;
  bufferMin?: number;
  leadTimeMin?: number;
}) {
  const window = await barberWorkingWindowFromDb(args.barberSlug, args.isoDate, args.shopId);
  if (!window) return null;

  const busy = await busyIntervalsFromDb({
    barberId: window.barberId,
    windowStartIso: window.start.toISO()!,
    windowEndIso: window.end.toISO()!,
  });

  const slots = computeAvailabilityJCurve({
    windowStart: window.start,
    windowEnd: window.end,
    serviceDurationMin: args.serviceDurationMin,
    bufferMin: args.bufferMin,
    leadTimeMin: args.leadTimeMin,
    minBookableBlockMin: args.minBookableBlockMin,
    busy,
  });

  return {
    window,
    slots,
  };
}
