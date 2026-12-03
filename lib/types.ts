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

  // Société & facturation (à qui on envoie nos factures)
  billingCompany: string;
  billingAddress: string;
  billingPostalCode: string;
  billingCity: string;
  billingCountry: string; // code ISO ou OTHER
  billingCountryOther?: string;
  billingVatNumber?: string;
  billingRegistrationNumber?: string; // SIREN / SIRET / n° d'immatriculation
  billingEmail: string;
  billingContactName?: string;

  // Rentabilité
  roasBreakeven?: number;
  roasTarget?: number;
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
    billing: TaskStatus;
    shopify: TaskStatus;
    googleAds: TaskStatus;
    roas: TaskStatus;
    creatives: TaskStatus;
  };
  googleAdsAutomation?: GoogleAdsAutomation;
  internalNotes?: string;
}

export type TaskKey = keyof Onboarding["tasks"];
