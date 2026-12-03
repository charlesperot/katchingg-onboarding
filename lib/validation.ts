import type { OnboardingData } from "./types";

export function normalizeShopifyDomain(input: string): string {
  let v = input.trim().toLowerCase();
  v = v.replace(/^https?:\/\//, "").replace(/\/.*$/, "");
  // Lien admin type admin.shopify.com/store/<handle>
  const adminMatch = input.match(/admin\.shopify\.com\/store\/([a-z0-9-]+)/i);
  if (adminMatch) return `${adminMatch[1].toLowerCase()}.myshopify.com`;
  if (v && !v.includes(".")) v = `${v}.myshopify.com`;
  return v;
}

export function isMyshopifyDomain(v: string) {
  return /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/.test(v);
}

export function normalizeGoogleAdsId(input: string): string {
  const digits = input.replace(/\D/g, "");
  if (digits.length !== 10) return input.trim();
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}

export function isGoogleAdsId(v: string) {
  return /^\d{3}-\d{3}-\d{4}$/.test(v);
}

export function isEmail(v: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());
}

export type StepKey = "contact" | "shopify" | "googleAds" | "roas" | "creatives";

/** Renvoie les erreurs bloquantes pour une étape donnée. */
export function validateStep(step: StepKey, d: OnboardingData): Record<string, string> {
  const e: Record<string, string> = {};
  switch (step) {
    case "contact":
      if (!d.brandName.trim()) e.brandName = "Le nom de la marque est requis";
      if (!d.contactName.trim()) e.contactName = "Ton nom est requis";
      if (!isEmail(d.contactEmail)) e.contactEmail = "Email invalide";
      break;
    case "shopify":
      if (d.shopifyLater) break;
      if (!isMyshopifyDomain(d.shopifyDomain)) e.shopifyDomain = "Format attendu : ta-boutique.myshopify.com";
      if (!/^\d{4}$/.test(d.shopifyCollabCode)) e.shopifyCollabCode = "Le code collaborateur fait 4 chiffres";
      break;
    case "googleAds":
      if (!d.googleAdsHasAccount) e.googleAdsHasAccount = "Choisis une option";
      if (d.googleAdsHasAccount === "yes" && !isGoogleAdsId(d.googleAdsCustomerId ?? ""))
        e.googleAdsCustomerId = "Format attendu : 123-456-7890";
      if (d.googleAdsHasAccount === "no") {
        if (!d.googleAdsCountry) e.googleAdsCountry = "Choisis le pays de facturation";
        if (d.googleAdsCountry === "OTHER" && !d.googleAdsCountryOther?.trim())
          e.googleAdsCountryOther = "Précise le pays";
        if (!d.googleAdsCurrency) e.googleAdsCurrency = "Choisis une devise";
        if (!d.googleAdsBillingCompany?.trim()) e.googleAdsBillingCompany = "Raison sociale requise";
        if (!isEmail(d.googleAdsAdminEmail ?? "")) e.googleAdsAdminEmail = "Email invalide";
      }
      break;
    case "roas":
      if (d.roasUnknown) break;
      if (!d.roasBreakeven || d.roasBreakeven <= 0) e.roasBreakeven = "Indique un ROAS ou utilise le calculateur";
      break;
    case "creatives":
      if (d.creativesNone) break;
      if (!d.creativeLinks.some((l) => l.url.trim())) e.creativeLinks = "Ajoute au moins un lien (ou coche « pas encore de créas »)";
      for (const l of d.creativeLinks) {
        if (l.url.trim() && !/^https?:\/\//i.test(l.url.trim())) {
          e.creativeLinks = "Les liens doivent commencer par https://";
        }
      }
      break;
  }
  return e;
}

export function validateAll(d: OnboardingData) {
  const steps: StepKey[] = ["contact", "shopify", "googleAds", "roas", "creatives"];
  return steps.reduce<Record<string, string>>((acc, s) => ({ ...acc, ...validateStep(s, d) }), {});
}

/** Calcul du ROAS breakeven à partir de la marge unitaire. */
export function computeBreakevenRoas(c: NonNullable<OnboardingData["roasCalc"]>) {
  const aovHt = c.aovTtc / (1 + c.vatRate / 100);
  const fees = (c.aovTtc * c.paymentFeesPct) / 100;
  const margin = aovHt - c.cogs - c.shipping - fees - c.otherCosts;
  if (!(c.aovTtc > 0) || margin <= 0) return { margin, aovHt, roasTtc: null, roasHt: null };
  return {
    margin,
    aovHt,
    roasTtc: c.aovTtc / margin,
    roasHt: aovHt / margin,
  };
}

/** Détecte l'outil derrière un lien de créas, pour l'afficher joliment. */
export function detectCreativeSource(url: string): string {
  const u = url.toLowerCase();
  if (u.includes("drive.google.com") || u.includes("docs.google.com")) return "Google Drive";
  if (u.includes("dropbox.com")) return "Dropbox";
  if (u.includes("frame.io") || u.includes("f.io")) return "Frame.io";
  if (u.includes("notion.so") || u.includes("notion.site")) return "Notion";
  if (u.includes("figma.com")) return "Figma";
  if (u.includes("canva.com")) return "Canva";
  if (u.includes("wetransfer.com") || u.includes("we.tl")) return "WeTransfer";
  if (u.includes("sharepoint.com") || u.includes("onedrive")) return "OneDrive";
  if (u.includes("box.com")) return "Box";
  if (u.includes("air.inc")) return "Air";
  return "Lien";
}
