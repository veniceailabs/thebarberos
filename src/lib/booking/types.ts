export type BusyInterval = {
  startMs: number;
  endMs: number;
  meta?: Record<string, unknown>;
};

export type AvailabilitySlot = {
  startIso: string;
  score: number;
};

