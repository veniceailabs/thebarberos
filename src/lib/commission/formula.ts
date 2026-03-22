import { z } from "zod";

export const CommissionFormulaSchema = z.object({
  version: z.literal(1),
  barberServicePercent: z.number().min(0).max(100),
  barberTipPercent: z.number().min(0).max(100).default(100),
  shopFixedFeeCents: z.number().int().min(0).default(0),
  productBarberPercent: z.number().min(0).max(100).default(0),
});

export type CommissionFormula = z.infer<typeof CommissionFormulaSchema>;

export function defaultFormulaFromRate(commissionRateBasisPoints: number): CommissionFormula {
  return {
    version: 1,
    barberServicePercent: Math.max(
      0,
      Math.min(100, Number((commissionRateBasisPoints / 100).toFixed(2))),
    ),
    barberTipPercent: 100,
    shopFixedFeeCents: 0,
    productBarberPercent: 0,
  };
}

export function resolveFormula(input: unknown, fallbackRateBp: number): CommissionFormula {
  const parsed = CommissionFormulaSchema.safeParse(input);
  if (parsed.success) return parsed.data;
  return defaultFormulaFromRate(fallbackRateBp);
}

export function computeCommission(args: {
  formula: CommissionFormula;
  serviceCents: number;
  tipCents?: number;
  productCents?: number;
}) {
  const tip = args.tipCents ?? 0;
  const product = args.productCents ?? 0;
  const { formula } = args;

  const barberService = Math.round(args.serviceCents * (formula.barberServicePercent / 100));
  const barberTip = Math.round(tip * (formula.barberTipPercent / 100));
  const barberProduct = Math.round(product * (formula.productBarberPercent / 100));

  const gross = args.serviceCents + tip + product;
  const barberTotal = barberService + barberTip + barberProduct;
  const shopFromSplits = gross - barberTotal;
  const shopTotal = shopFromSplits + formula.shopFixedFeeCents;

  return {
    grossCents: gross,
    barberCents: barberTotal,
    shopCents: shopTotal,
    breakdown: {
      barberServiceCents: barberService,
      barberTipCents: barberTip,
      barberProductCents: barberProduct,
      shopSplitCents: shopFromSplits,
      shopFixedFeeCents: formula.shopFixedFeeCents,
    },
  };
}

