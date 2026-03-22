export const DEFAULT_SHOP_SLUG = "barber-os";

export type ShopTheme = {
  obsidian: string;
  primary: string;
  secondary?: string;
  white: string;
  logoUrl?: string;
  name: string;
};

export type ShopPolicySettings = {
  lateGraceMinutes: number;
  leadTimeMinutes: number;
  bufferMinutes: number;
  jCurveEnabled: boolean;
};

export const DEFAULT_THEME: ShopTheme = {
  obsidian: "#0A0A0A",
  primary: "#D4AF37",
  secondary: "#0A0A0A",
  white: "#FFFFFF",
  logoUrl: "/hom-logo.svg",
  name: "Barber OS",
};

export const DEFAULT_POLICY_SETTINGS: ShopPolicySettings = {
  lateGraceMinutes: 5,
  leadTimeMinutes: 60,
  bufferMinutes: 15,
  jCurveEnabled: true,
};

export function normalizeLogoUrl(input?: string | null) {
  if (!input) return DEFAULT_THEME.logoUrl;
  if (input.trim() === "/hom-logo.png") return "/hom-logo.svg";
  return input;
}
