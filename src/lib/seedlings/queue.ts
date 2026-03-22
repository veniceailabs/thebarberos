import "server-only";

import { Queue } from "bullmq";
import IORedis from "ioredis";

import { optionalEnv } from "@/lib/env";
import type { SeedlingJobName } from "@/lib/seedlings/types";

const redisUrl = optionalEnv("REDIS_URL");

export function seedlingConnection() {
  if (typeof window !== "undefined") return null;
  if (!redisUrl) return null;
  return new IORedis(redisUrl, { maxRetriesPerRequest: null });
}

export function seedlingQueue() {
  if (typeof window !== "undefined") return null;
  const conn = seedlingConnection();
  if (!conn) return null;
  return new Queue<unknown, unknown, SeedlingJobName>("hom-seedlings", {
    connection: conn,
    defaultJobOptions: {
      attempts: 5,
      backoff: { type: "exponential", delay: 2500 },
      removeOnComplete: { age: 60 * 60 * 24, count: 5000 },
      removeOnFail: { age: 60 * 60 * 24 * 7, count: 10000 },
    },
  });
}
