import "server-only";
import { randomBytes, timingSafeEqual } from "crypto";
import type { Onboarding, OnboardingData } from "./types";
import { normalizeGoogleAdsId, normalizeShopifyDomain, normalizeVat } from "./validation";
import { COUNTRIES } from "./geo";
import { runGoogleAdsAutomation } from "./google-ads";

const str = (v: unknown, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);

const roundOrUndef = (v: unknown) => {
  const n = num(v);
  return n > 0 ? Math.round(n * 100) / 100 : undefined;
};

/** Ne garde que les champs connus, normalisés. */
export function sanitize(input: Record<string, unknown>): OnboardingData {
  const links = Array.isArray(input.creativeLinks) ? input.creativeLinks : [];
  const country = str(input.googleAdsCountry, 10);
  const tzAllowed = COUNTRIES.find((c) => c.code === country)?.timezones ?? [];
  const tz = str(input.googleAdsTimezone, 60);
  return {
    brandName: str(input.brandName, 120),
    contactName: str(input.contactName, 120),
    contactEmail: str(input.contactEmail, 200).toLowerCase(),
    contactPhone: str(input.contactPhone, 40),
    website: str(input.website, 300),
    shopifyDomain: input.shopifyLater ? "" : normalizeShopifyDomain(str(input.shopifyDomain, 200)),
    shopifyCollabCode: input.shopifyLater ? "" : str(input.shopifyCollabCode, 10).replace(/\D/g, ""),
    shopifyLater: !!input.shopifyLater,
    googleAdsHasAccount: input.googleAdsHasAccount === "yes" || input.googleAdsHasAccount === "no" ? input.googleAdsHasAccount : "",
    googleAdsCustomerId: input.googleAdsHasAccount === "yes" ? normalizeGoogleAdsId(str(input.googleAdsCustomerId, 20)) : "",
    googleAdsCountry: input.googleAdsHasAccount === "no" ? country : "",
    googleAdsCountryOther: input.googleAdsHasAccount === "no" ? str(input.googleAdsCountryOther, 80) : "",
    googleAdsCurrency: input.googleAdsHasAccount === "no" ? str(input.googleAdsCurrency, 3).toUpperCase() : "",
    googleAdsTimezone: input.googleAdsHasAccount === "no" ? (country === "OTHER" || tzAllowed.includes(tz) ? tz : tzAllowed[0]) : "",
    googleAdsBillingCompany: input.googleAdsHasAccount === "no" ? str(input.googleAdsBillingCompany, 200) : "",
    googleAdsAdminEmail: input.googleAdsHasAccount === "no" ? str(input.googleAdsAdminEmail, 200).toLowerCase() : "",
    billingCompany: str(input.billingCompany, 200),
    billingAddress: str(input.billingAddress, 300),
    billingPostalCode: str(input.billingPostalCode, 20),
    billingCity: str(input.billingCity, 120),
    billingCountry: str(input.billingCountry, 10),
    billingCountryOther: input.billingCountry === "OTHER" ? str(input.billingCountryOther, 80) : "",
    billingVatNumber: normalizeVat(str(input.billingVatNumber, 30)),
    billingRegistrationNumber: str(input.billingRegistrationNumber, 40),
    billingEmail: str(input.billingEmail, 200).toLowerCase(),
    billingContactName: str(input.billingContactName, 120),
    roasUnknown: !!input.roasUnknown,
    roasBreakeven: input.roasUnknown ? undefined : roundOrUndef(input.roasBreakeven),
    roasTarget: input.roasUnknown ? undefined : roundOrUndef(input.roasTarget),
    creativesNone: !!input.creativesNone,
    creativesShared: !!input.creativesShared,
    creativeLinks: input.creativesNone
      ? []
      : links
          .slice(0, 20)
          .map((l) => ({ url: str((l as { url?: unknown }).url, 1000), label: str((l as { label?: unknown }).label, 120) }))
          .filter((l) => l.url),
    brandNotes: str(input.brandNotes, 4000),
  };
}

function googleAdsChanged(a: OnboardingData, b: OnboardingData) {
  const keys: (keyof OnboardingData)[] = [
    "googleAdsHasAccount",
    "googleAdsCustomerId",
    "googleAdsCurrency",
    "googleAdsTimezone",
    "googleAdsAdminEmail",
  ];
  return keys.some((k) => a[k] !== b[k]);
}

function googleAdsTaskFrom(a: Onboarding["googleAdsAutomation"]): Onboarding["tasks"]["googleAds"] {
  if (a?.status === "ok") return a.action === "invite" ? "waiting_client" : "in_progress";
  if (a?.status === "error") return "error";
  return "todo";
}

function shopifyChanged(a: OnboardingData, b: OnboardingData) {
  return a.shopifyLater !== b.shopifyLater || a.shopifyDomain !== b.shopifyDomain || a.shopifyCollabCode !== b.shopifyCollabCode;
}

export async function createOnboarding(data: OnboardingData): Promise<Onboarding> {
  const now = new Date().toISOString();
  const googleAdsAutomation = await runGoogleAdsAutomation(data);
  return {
    id: randomBytes(6).toString("base64url"),
    token: randomBytes(18).toString("base64url"),
    createdAt: now,
    updatedAt: now,
    data,
    googleAdsAutomation,
    tasks: {
      billing: "todo",
      shopify: data.shopifyLater ? "waiting_client" : "todo",
      googleAds: googleAdsTaskFrom(googleAdsAutomation),
      roas: data.roasUnknown ? "todo" : "done",
      creatives: data.creativesNone ? "waiting_client" : "todo",
    },
  };
}

/** Le client revient compléter / corriger : on ne réinitialise que ce qui a changé. */
export async function updateOnboarding(prev: Onboarding, data: OnboardingData): Promise<Onboarding> {
  const o: Onboarding = { ...prev, data, tasks: { ...prev.tasks, billing: prev.tasks.billing ?? "todo" }, updatedAt: new Date().toISOString() };

  if (shopifyChanged(prev.data, data)) o.tasks.shopify = data.shopifyLater ? "waiting_client" : "todo";

  if (googleAdsChanged(prev.data, data) || prev.googleAdsAutomation?.status === "error") {
    o.googleAdsAutomation = await runGoogleAdsAutomation(data);
    o.tasks.googleAds = googleAdsTaskFrom(o.googleAdsAutomation);
  }

  const billingKeys = Object.keys(data).filter((k) => k.startsWith("billing")) as (keyof OnboardingData)[];
  if (billingKeys.some((k) => prev.data[k] !== data[k])) o.tasks.billing = "todo";

  if (prev.tasks.roas !== "done" || prev.data.roasUnknown !== data.roasUnknown)
    o.tasks.roas = data.roasUnknown ? "todo" : "done";

  const linksChanged = JSON.stringify(prev.data.creativeLinks) !== JSON.stringify(data.creativeLinks);
  if (linksChanged || prev.data.creativesNone !== data.creativesNone)
    o.tasks.creatives = data.creativesNone ? "waiting_client" : "todo";

  return o;
}

/** Vue « client » : sans le token ni les notes internes. */
export function publicView(o: Onboarding) {
  const { token: _t, internalNotes: _n, ...rest } = o;
  return rest;
}

export function tokenOk(expected: string, given: string | null | undefined) {
  if (!given) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}
