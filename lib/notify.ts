import "server-only";
import type { Onboarding } from "./types";
import { countryLabel } from "./geo";

export async function notifySlack(o: Onboarding, kind: "new" | "update") {
  const url = process.env.SLACK_WEBHOOK_URL;
  if (!url) return;
  const d = o.data;
  const appUrl = process.env.APP_URL || "";
  const gads =
    d.googleAdsHasAccount === "yes"
      ? `Compte existant ${d.googleAdsCustomerId}`
      : d.googleAdsHasAccount === "no"
        ? `À créer — ${countryLabel(d.googleAdsCountry, d.googleAdsCountryOther)} / ${d.googleAdsCurrency}`
        : "—";
  const auto = o.googleAdsAutomation ? ` _(${o.googleAdsAutomation.status} : ${o.googleAdsAutomation.message})_` : "";
  const lines = [
    `*${kind === "new" ? "🆕 Nouvel onboarding" : "✏️ Onboarding mis à jour"} : ${d.brandName}* — ${d.contactName} (${d.contactEmail})`,
    `• *Shopify* : ${d.shopifyLater ? "plus tard" : `${d.shopifyDomain} · code \`${d.shopifyCollabCode}\``}`,
    `• *Google Ads* : ${gads}${auto}`,
    `• *Facturation* : ${d.billingCompany} — ${d.billingCity}, ${countryLabel(d.billingCountry, d.billingCountryOther)} · ${d.billingEmail}${d.billingVatNumber ? ` · TVA ${d.billingVatNumber}` : ""}`,
    `• *ROAS* : ${d.roasUnknown ? "inconnu" : `breakeven ${d.roasBreakeven ?? "—"} · cible ${d.roasTarget ?? "—"}`}`,
    `• *Créas* : ${d.creativesNone ? "aucune pour l'instant" : d.creativeLinks.map((l) => l.url).join(" · ")}`,
    appUrl ? `<${appUrl}/admin#${o.id}|Ouvrir dans le dashboard>` : "",
  ].filter(Boolean);
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: lines.join("\n") }),
    });
  } catch (err) {
    console.error("Slack notification failed", err);
  }
}
