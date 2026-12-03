export type TaskStatus = "todo" | "in_progress" | "done" | "error" | "waiting_client";

export interface CreativeLink {
  url: string;
  label?: string;
}

export interface OnboardingData {
  // Contact
  brandName: string;
  contactName: string;
  contactEmail: string;
  contactPhone?: string;
  website?: string;

  // Shopify
  shopifyDomain: string; // xxx.myshopify.com
  shopifyCollabCode: string; // 4 chiffres
  shopifyLater?: boolean;

  // Google Ads
  googleAdsHasAccount: "yes" | "no" | "";
  googleAdsCustomerId?: string; // 123-456-7890
  googleAdsCountry?: string; // ISO code
  googleAdsCountryOther?: string;
  googleAdsCurrency?: string;
  googleAdsTimezone?: string;
  googleAdsBillingCompany?: string;
  googleAdsAdminEmail?: string;

  // Rentabilité
  roasBreakeven?: number;
  roasBasis?: "ttc" | "ht";
  roasFromCalculator?: boolean;
  roasCalc?: {
    aovTtc: number;
    vatRate: number;
    cogs: number;
    shipping: number;
    paymentFeesPct: number;
    otherCosts: number;
  };
  roasUnknown?: boolean;

  // Créas
  creativeLinks: CreativeLink[];
  creativesNone?: boolean;
  creativesShared?: boolean;
  brandNotes?: string;
}

export interface GoogleAdsAutomation {
  action: "invite" | "create";
  status: "ok" | "error" | "skipped";
  message: string;
  createdCustomerId?: string;
  at: string;
}

export interface Onboarding {
  id: string;
  token: string; // secret pour que le client puisse revenir compléter
  createdAt: string;
  updatedAt: string;
  data: OnboardingData;
  tasks: {
    shopify: TaskStatus;
    googleAds: TaskStatus;
    roas: TaskStatus;
    creatives: TaskStatus;
  };
  googleAdsAutomation?: GoogleAdsAutomation;
  internalNotes?: string;
}

export type TaskKey = keyof Onboarding["tasks"];
