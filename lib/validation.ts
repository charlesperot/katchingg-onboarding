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

export function normalizeVat(v: string) {
  return v.replace(/[\s.-]/g, "").toUpperCase();
}

export function isVatNumber(v: string) {
  return /^[A-Z]{2}[0-9A-Z]{2,13}$/.test(normalizeVat(v));
}

export type StepKey = "contact" | "billing" | "shopify" | "googleAds" | "roas" | "creatives";

/** Renvoie les erreurs bloquantes pour une étape donnée. */
export function validateStep(step: StepKey, d: OnboardingData): Record<string, string> {
  const e: Record<string, string> = {};
  switch (step) {
    case "contact":
      if (!d.brandName.trim()) e.brandName = "Le nom de la marque est requis";
      if (!d.contactName.trim()) e.contactName = "Votre nom est requis";
      if (!isEmail(d.contactEmail)) e.contactEmail = "Email invalide";
      break;
    case "billing":
      if (!d.billingCompany.trim()) e.billingCompany = "Raison sociale requise";
      if (!d.billingAddress.trim()) e.billingAddress = "Adresse requise";
      if (!d.billingPostalCode.trim()) e.billingPostalCode = "Code postal requis";
      if (!d.billingCity.trim()) e.billingCity = "Ville requise";
      if (!d.billingCountry) e.billingCountry = "Pays requis";
      if (d.billingCountry === "OTHER" && !d.billingCountryOther?.trim()) e.billingCountryOther = "Précisez le pays";
      if (!isEmail(d.billingEmail)) e.billingEmail = "Email invalide";
      if (d.billingVatNumber && !isVatNumber(d.billingVatNumber))
        e.billingVatNumber = "Format attendu : code pays + numéro (ex : FR12345678901)";
      break;
    case "shopify":
      if (d.shopifyLater) break;
      if (!isMyshopifyDomain(d.shopifyDomain)) e.shopifyDomain = "Format attendu : votre-boutique.myshopify.com";
      if (!/^\d{4}$/.test(d.shopifyCollabCode)) e.shopifyCollabCode = "Le code collaborateur fait 4 chiffres";
      break;
    case "googleAds":
      if (!d.googleAdsHasAccount) e.googleAdsHasAccount = "Choisissez une option";
      if (d.googleAdsHasAccount === "yes" && !isGoogleAdsId(d.googleAdsCustomerId ?? ""))
        e.googleAdsCustomerId = "Format attendu : 123-456-7890";
      if (d.googleAdsHasAccount === "no") {
        if (!d.googleAdsCountry) e.googleAdsCountry = "Choisissez le pays de facturation";
        if (d.googleAdsCountry === "OTHER" && !d.googleAdsCountryOther?.trim())
          e.googleAdsCountryOther = "Précisez le pays";
        if (!d.googleAdsCurrency) e.googleAdsCurrency = "Choisissez une devise";
        if (!d.googleAdsBillingCompany?.trim()) e.googleAdsBillingCompany = "Raison sociale requise";
        if (!isEmail(d.googleAdsAdminEmail ?? "")) e.googleAdsAdminEmail = "Email invalide";
      }
      break;
    case "roas":
      if (d.roasUnknown) break;
      if (!d.roasBreakeven || d.roasBreakeven <= 0) e.roasBreakeven = "Indiquez votre ROAS breakeven (ou cochez « je ne sais pas »)";
      if (d.roasTarget !== undefined && d.roasTarget <= 0) e.roasTarget = "ROAS cible invalide";
      break;
    case "creatives":
      if (d.creativesNone) break;
      if (!d.creativeLinks.some((l) => l.url.trim())) e.creativeLinks = "Ajoutez au moins un lien (ou cochez « pas encore de créas »)";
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
  const steps: StepKey[] = ["contact", "billing", "shopify", "googleAds", "roas", "creatives"];
  return steps.reduce<Record<string, string>>((acc, s) => ({ ...acc, ...validateStep(s, d) }), {});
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
