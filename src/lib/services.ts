import Ajv2020 from "ajv/dist/2020";

import catalog from "@/data/services.json";
import schema from "@/data/services.schema.json";

export type Service = {
  id: string;
  name: string;
  description?: string;
  durationMinutes: number;
  priceCents: number;
  depositCents: number;
};

export type ServiceCategory = {
  id: string;
  label: string;
  services: Service[];
};

export type ServiceCatalog = {
  version: number;
  categories: ServiceCategory[];
};

function assertValidCatalog(data: unknown): asserts data is ServiceCatalog {
  const ajv = new Ajv2020({ allErrors: true });
  const validate = ajv.compile(schema);
  const ok = validate(data);
  if (!ok) {
    const detail = ajv.errorsText(validate.errors, { separator: "\n" });
    throw new Error(`Invalid services catalog (services.json):\n${detail}`);
  }
}

assertValidCatalog(catalog);

export const servicesCatalog = catalog as ServiceCatalog;

export function findServiceById(serviceId: string): Service | null {
  for (const category of servicesCatalog.categories) {
    const found = category.services.find((s) => s.id === serviceId);
    if (found) return found;
  }
  return null;
}
