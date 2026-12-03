import "server-only";
import type { GoogleAdsAutomation, OnboardingData } from "./types";

/**
 * Automatisation Google Ads via l'API (REST) depuis le MCC de l'agence :
 * - compte existant  → CustomerClientLinkService : envoie une demande d'association au MCC
 *                       (le client doit l'accepter dans Google Ads → Admin → Accès et sécurité → Gestionnaires)
 * - nouveau compte   → CustomerService.CreateCustomerClient : crée le compte sous le MCC
 *                       avec la devise et le fuseau choisis, et invite l'email du client en admin
 *                       (le client devra ensuite ajouter son moyen de paiement).
 */
const env = {
  devToken: process.env.GOOGLE_ADS_DEVELOPER_TOKEN,
  mcc: process.env.GOOGLE_ADS_MCC_ID?.replace(/\D/g, ""),
  clientId: process.env.GOOGLE_ADS_CLIENT_ID,
  clientSecret: process.env.GOOGLE_ADS_CLIENT_SECRET,
  refreshToken: process.env.GOOGLE_ADS_REFRESH_TOKEN,
  version: process.env.GOOGLE_ADS_API_VERSION || "v26",
};

export function googleAdsConfigured() {
  return !!(env.devToken && env.mcc && env.clientId && env.clientSecret && env.refreshToken);
}

async function accessToken(): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: env.clientId!,
      client_secret: env.clientSecret!,
      refresh_token: env.refreshToken!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`OAuth: ${res.status} ${await res.text()}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

async function call(path: string, body: unknown) {
  const token = await accessToken();
  const res = await fetch(`https://googleads.googleapis.com/${env.version}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "developer-token": env.devToken!,
      "login-customer-id": env.mcc!,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    try {
      const j = JSON.parse(text);
      msg = j?.error?.details?.[0]?.errors?.[0]?.message || j?.error?.message || text;
    } catch {}
    throw new Error(`Google Ads API ${res.status}: ${msg}`);
  }
  return text ? JSON.parse(text) : {};
}

export async function runGoogleAdsAutomation(d: OnboardingData): Promise<GoogleAdsAutomation> {
  const at = new Date().toISOString();
  const action = d.googleAdsHasAccount === "no" ? "create" : "invite";
  if (!googleAdsConfigured()) {
    return { action, status: "skipped", message: "API Google Ads non configurée — action manuelle depuis le MCC.", at };
  }
  try {
    if (action === "invite") {
      const clientId = d.googleAdsCustomerId!.replace(/\D/g, "");
      await call(`customers/${env.mcc}/customerClientLinks:mutate`, {
        operation: { create: { clientCustomer: `customers/${clientId}`, status: "PENDING" } },
      });
      return {
        action,
        status: "ok",
        message: `Invitation envoyée au compte ${d.googleAdsCustomerId} — en attente d'acceptation par le client.`,
        at,
      };
    }
    const res = await call(`customers/${env.mcc}:createCustomerClient`, {
      customerClient: {
        descriptiveName: `${d.brandName}${d.googleAdsBillingCompany ? ` (${d.googleAdsBillingCompany})` : ""}`,
        currencyCode: d.googleAdsCurrency,
        timeZone: d.googleAdsTimezone,
      },
      emailAddress: d.googleAdsAdminEmail,
      accessRole: "ADMIN",
    });
    const resourceName: string = res.resourceName ?? "";
    const raw = resourceName.split("/")[1] ?? "";
    const created = raw.length === 10 ? `${raw.slice(0, 3)}-${raw.slice(3, 6)}-${raw.slice(6)}` : raw;
    return {
      action,
      status: "ok",
      message: `Compte créé (${created}) en ${d.googleAdsCurrency} / ${d.googleAdsTimezone}. Invitation admin envoyée à ${d.googleAdsAdminEmail}. Reste : configurer la facturation.`,
      createdCustomerId: created,
      at,
    };
  } catch (err) {
    return { action, status: "error", message: (err as Error).message, at };
  }
}
