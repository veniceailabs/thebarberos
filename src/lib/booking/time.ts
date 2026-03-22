import { DateTime } from "luxon";

import { BOOKING_INCREMENT_MIN, SHOP_TIME_ZONE } from "@/lib/booking/config";

export function nowInShopTz() {
  return DateTime.now().setZone(SHOP_TIME_ZONE);
}

export function ceilToIncrement(dt: DateTime, minutes: number) {
  const m = dt.minute;
  const remainder = m % minutes;
  if (remainder === 0 && dt.second === 0 && dt.millisecond === 0) return dt;
  const add = minutes - remainder;
  return dt
    .plus({ minutes: add })
    .set({ second: 0, millisecond: 0 });
}

export function floorToIncrement(dt: DateTime, minutes: number) {
  const remainder = dt.minute % minutes;
  return dt
    .minus({ minutes: remainder, seconds: dt.second, milliseconds: dt.millisecond })
    .set({ second: 0, millisecond: 0 });
}

export function enumerateStarts(
  start: DateTime,
  endExclusive: DateTime,
  stepMin = BOOKING_INCREMENT_MIN,
) {
  const out: DateTime[] = [];
  let cur = ceilToIncrement(start, stepMin);
  const endMs = endExclusive.toMillis();
  while (cur.toMillis() < endMs) {
    out.push(cur);
    cur = cur.plus({ minutes: stepMin });
  }
  return out;
}

export function intervalOverlaps(aStart: number, aEnd: number, bStart: number, bEnd: number) {
  return aStart < bEnd && bStart < aEnd;
}

