import { PrismaClient } from "@prisma/client";

import servicesCatalog from "../src/data/services.json";

const prisma = new PrismaClient();

async function seedShop() {
  return prisma.shop.upsert({
    where: { slug: "barber-os" },
    update: {
      name: "Barber OS",
      primaryColor: "#D4AF37",
      secondaryColor: "#0A0A0A",
      logoUrl: "/hom-logo.svg",
      theme: {
        obsidian: "#0A0A0A",
        primary: "#D4AF37",
        secondary: "#0A0A0A",
        white: "#FFFFFF",
        logoUrl: "/hom-logo.svg",
        name: "Barber OS",
      },
      policySettings: {
        lateGraceMinutes: 5,
        leadTimeMinutes: 60,
        bufferMinutes: 15,
        jCurveEnabled: true,
      },
      isActive: true,
    },
    create: {
      slug: "barber-os",
      name: "Barber OS",
      primaryColor: "#D4AF37",
      secondaryColor: "#0A0A0A",
      logoUrl: "/hom-logo.svg",
      theme: {
        obsidian: "#0A0A0A",
        primary: "#D4AF37",
        secondary: "#0A0A0A",
        white: "#FFFFFF",
        logoUrl: "/hom-logo.svg",
        name: "Barber OS",
      },
      policySettings: {
        lateGraceMinutes: 5,
        leadTimeMinutes: 60,
        bufferMinutes: 15,
        jCurveEnabled: true,
      },
      isActive: true,
    },
  });
}

async function seedBarbers(shopId: string) {
  const barbers = [
    {
      slug: "sean",
      name: "Sean Thompson",
      specialty: "Master Barber / NYS Proctor",
      isProctor: true,
      commissionRate: 6000,
      workingHours: [
        { dayOfWeek: 1, startMin: 10 * 60, endMin: 19 * 60 },
        { dayOfWeek: 2, startMin: 10 * 60, endMin: 19 * 60 },
        { dayOfWeek: 3, startMin: 10 * 60, endMin: 19 * 60 },
        { dayOfWeek: 4, startMin: 10 * 60, endMin: 19 * 60 },
        { dayOfWeek: 5, startMin: 10 * 60, endMin: 19 * 60 },
        { dayOfWeek: 6, startMin: 10 * 60, endMin: 17 * 60 },
      ],
    },
    {
      slug: "jake",
      name: "Jake",
      specialty: "Fades / Texture",
      commissionRate: 5000,
      workingHours: [
        { dayOfWeek: 2, startMin: 11 * 60, endMin: 19 * 60 },
        { dayOfWeek: 3, startMin: 11 * 60, endMin: 19 * 60 },
        { dayOfWeek: 4, startMin: 11 * 60, endMin: 19 * 60 },
        { dayOfWeek: 5, startMin: 11 * 60, endMin: 19 * 60 },
        { dayOfWeek: 6, startMin: 11 * 60, endMin: 17 * 60 },
      ],
    },
    {
      slug: "justin",
      name: "Justin",
      specialty: "Beard Engineering",
      commissionRate: 5000,
      workingHours: [
        { dayOfWeek: 1, startMin: 12 * 60, endMin: 20 * 60 },
        { dayOfWeek: 3, startMin: 12 * 60, endMin: 20 * 60 },
        { dayOfWeek: 4, startMin: 12 * 60, endMin: 20 * 60 },
        { dayOfWeek: 5, startMin: 12 * 60, endMin: 20 * 60 },
        { dayOfWeek: 6, startMin: 10 * 60, endMin: 16 * 60 },
      ],
    },
  ];

  for (const barber of barbers) {
    const created = await prisma.barber.upsert({
      where: { slug: barber.slug },
      update: {
        name: barber.name,
        specialty: barber.specialty,
        isProctor: barber.isProctor ?? false,
        commissionRate: barber.commissionRate,
        shopId,
        commissionFormula: {
          version: 1,
          barberServicePercent: barber.commissionRate / 100,
          barberTipPercent: 100,
          shopFixedFeeCents: 0,
          productBarberPercent: 0,
        },
        isActive: true,
      },
      create: {
        slug: barber.slug,
        name: barber.name,
        specialty: barber.specialty,
        isProctor: barber.isProctor ?? false,
        commissionRate: barber.commissionRate,
        shopId,
        commissionFormula: {
          version: 1,
          barberServicePercent: barber.commissionRate / 100,
          barberTipPercent: 100,
          shopFixedFeeCents: 0,
          productBarberPercent: 0,
        },
        isActive: true,
      },
      select: { id: true },
    });

    await prisma.workingHour.deleteMany({ where: { barberId: created.id } });
    await prisma.workingHour.createMany({
      data: barber.workingHours.map((w) => ({
        barberId: created.id,
        dayOfWeek: w.dayOfWeek,
        startMin: w.startMin,
        endMin: w.endMin,
        isActive: true,
      })),
    });
  }
}

async function seedServices(shopId: string) {
  for (const category of servicesCatalog.categories) {
    for (const service of category.services) {
      await prisma.service.upsert({
        where: { id: service.id },
        update: {
          name: service.name,
          category: category.id,
          durationMin: service.durationMinutes,
          priceCents: service.priceCents,
          depositCents: service.depositCents,
          bufferMinAfter: 15,
          shopId,
          isActive: true,
        },
        create: {
          id: service.id,
          name: service.name,
          category: category.id,
          durationMin: service.durationMinutes,
          priceCents: service.priceCents,
          depositCents: service.depositCents,
          bufferMinAfter: 15,
          shopId,
          isActive: true,
        },
      });
    }
  }
}

async function main() {
  const shop = await seedShop();
  await seedBarbers(shop.id);
  await seedServices(shop.id);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
