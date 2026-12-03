// Pays proposés pour la création d'un compte Google Ads.
// Le pays doit être celui de la société qui paie les ads (facturation Google).
export interface CountryOption {
  code: string;
  label: string;
  currency: string;
  timezones: string[]; // la première est la valeur par défaut
}

export const COUNTRIES: CountryOption[] = [
  { code: "FR", label: "France", currency: "EUR", timezones: ["Europe/Paris"] },
  { code: "BE", label: "Belgique", currency: "EUR", timezones: ["Europe/Brussels"] },
  { code: "CH", label: "Suisse", currency: "CHF", timezones: ["Europe/Zurich"] },
  { code: "LU", label: "Luxembourg", currency: "EUR", timezones: ["Europe/Luxembourg"] },
  { code: "MC", label: "Monaco", currency: "EUR", timezones: ["Europe/Monaco"] },
  { code: "DE", label: "Allemagne", currency: "EUR", timezones: ["Europe/Berlin"] },
  { code: "ES", label: "Espagne", currency: "EUR", timezones: ["Europe/Madrid"] },
  { code: "IT", label: "Italie", currency: "EUR", timezones: ["Europe/Rome"] },
  { code: "NL", label: "Pays-Bas", currency: "EUR", timezones: ["Europe/Amsterdam"] },
  { code: "PT", label: "Portugal", currency: "EUR", timezones: ["Europe/Lisbon"] },
  { code: "IE", label: "Irlande", currency: "EUR", timezones: ["Europe/Dublin"] },
  { code: "GB", label: "Royaume-Uni", currency: "GBP", timezones: ["Europe/London"] },
  {
    code: "US",
    label: "États-Unis",
    currency: "USD",
    timezones: ["America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles"],
  },
  {
    code: "CA",
    label: "Canada",
    currency: "CAD",
    timezones: ["America/Toronto", "America/Montreal", "America/Vancouver"],
  },
  { code: "MA", label: "Maroc", currency: "MAD", timezones: ["Africa/Casablanca"] },
  { code: "TN", label: "Tunisie", currency: "TND", timezones: ["Africa/Tunis"] },
  { code: "AE", label: "Émirats arabes unis", currency: "AED", timezones: ["Asia/Dubai"] },
  { code: "OTHER", label: "Autre pays…", currency: "EUR", timezones: ["Europe/Paris"] },
];

export const CURRENCIES = ["EUR", "USD", "GBP", "CHF", "CAD", "MAD", "TND", "AED", "SEK", "DKK", "NOK", "PLN"];

export function countryLabel(code?: string, other?: string) {
  if (!code) return "";
  if (code === "OTHER") return other || "Autre";
  return COUNTRIES.find((c) => c.code === code)?.label ?? code;
}
