import { prisma } from "@/lib/prisma";

export async function getServiceByIdFromDb(id: string) {
  return prisma.service.findUnique({
    where: { id },
    select: {
      id: true,
      name: true,
      durationMin: true,
      priceCents: true,
      depositCents: true,
      isActive: true,
      shopId: true,
    },
  });
}

export async function minServiceDurationFromDb() {
  const row = await prisma.service.aggregate({
    _min: { durationMin: true },
    where: { isActive: true },
  });
  return row._min.durationMin ?? null;
}
