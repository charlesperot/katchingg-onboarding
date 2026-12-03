"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { OnboardingData } from "@/lib/types";
import {
  computeBreakevenRoas,
  detectCreativeSource,
  normalizeGoogleAdsId,
  normalizeShopifyDomain,
  validateStep,
  type StepKey,
} from "@/lib/validation";
import { COUNTRIES, CURRENCIES, countryLabel } from "@/lib/geo";

const STEPS: { key: StepKey | "intro" | "recap"; label: string }[] = [
  { key: "intro", label: "Bienvenue" },
  { key: "contact", label: "Contact" },
  { key: "shopify", label: "Shopify" },
  { key: "googleAds", label: "Google Ads" },
  { key: "roas", label: "Rentabilité" },
  { key: "creatives", label: "Créas" },
  { key: "recap", label: "Récap" },
];

const EMPTY: OnboardingData = {
  brandName: "",
  contactName: "",
  contactEmail: "",
  contactPhone: "",
  website: "",
  shopifyDomain: "",
  shopifyCollabCode: "",
  shopifyLater: false,
  googleAdsHasAccount: "",
  googleAdsCustomerId: "",
  googleAdsCountry: "",
  googleAdsCountryOther: "",
  googleAdsCurrency: "",
  googleAdsTimezone: "",
  googleAdsBillingCompany: "",
  googleAdsAdminEmail: "",
  roasBreakeven: undefined,
  roasBasis: "ttc",
  roasUnknown: false,
  roasFromCalculator: false,
  roasCalc: { aovTtc: 0, vatRate: 20, cogs: 0, shipping: 0, paymentFeesPct: 2, otherCosts: 0 },
  creativeLinks: [{ url: "" }],
  creativesNone: false,
  creativesShared: false,
  brandNotes: "",
};

const DRAFT_KEY = "katchingg-onboarding-draft";

interface Props {
  agencyName: string;
  creasShareEmail: string;
  resume?: { id: string; token: string; data: OnboardingData };
}

export default function Wizard({ agencyName, creasShareEmail, resume }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(resume ? STEPS.length - 1 : 0);
  const [maxStep, setMaxStep] = useState(resume ? STEPS.length - 1 : 0);
  const [d, setD] = useState<OnboardingData>(() => ({ ...EMPTY, ...(resume?.data ?? {}) }));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [showCalc, setShowCalc] = useState(!!resume?.data.roasFromCalculator);
  const loaded = useRef(false);

  // Brouillon local : le client peut fermer l'onglet et revenir plus tard.
  useEffect(() => {
    if (resume || loaded.current) return;
    loaded.current = true;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const draft = JSON.parse(raw);
        setD({ ...EMPTY, ...draft.data });
        setStep(draft.step ?? 0);
        setMaxStep(draft.maxStep ?? 0);
        if (draft.data?.roasFromCalculator) setShowCalc(true);
      }
    } catch {}
  }, [resume]);

  useEffect(() => {
    if (resume || !loaded.current) return;
    localStorage.setItem(DRAFT_KEY, JSON.stringify({ data: d, step, maxStep }));
  }, [d, step, maxStep, resume]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  const set = <K extends keyof OnboardingData>(k: K, v: OnboardingData[K]) => {
    setD((prev) => ({ ...prev, [k]: v }));
    setErrors((e) => {
      if (!e[k as string]) return e;
      const { [k as string]: _, ...rest } = e;
      return rest;
    });
  };

  const current = STEPS[step].key;

  const next = () => {
    if (current !== "intro" && current !== "recap") {
      const e = validateStep(current, d);
      setErrors(e);
      if (Object.keys(e).length) return;
    }
    const n = Math.min(step + 1, STEPS.length - 1);
    setStep(n);
    setMaxStep((m) => Math.max(m, n));
  };
  const prev = () => setStep((s) => Math.max(0, s - 1));
  const goTo = (i: number) => {
    if (i <= maxStep) setStep(i);
  };

  // Entrée = suivant (sauf dans un textarea)
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !(e.target instanceof HTMLTextAreaElement) && current !== "recap") {
      e.preventDefault();
      next();
    }
  };

  const calc = d.roasCalc ?? EMPTY.roasCalc!;
  const calcResult = useMemo(() => computeBreakevenRoas(calc), [calc]);

  // Garde le ROAS synchronisé avec le calculateur s'il est ouvert
  useEffect(() => {
    if (!showCalc) return;
    const r = d.roasBasis === "ht" ? calcResult.roasHt : calcResult.roasTtc;
    setD((p) => ({ ...p, roasBreakeven: r ? Math.round(r * 100) / 100 : undefined, roasFromCalculator: true }));
  }, [showCalc, calcResult, d.roasBasis]);

  const submit = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const url = resume ? `/api/onboardings/${resume.id}?t=${encodeURIComponent(resume.token)}` : "/api/onboardings";
      const res = await fetch(url, {
        method: resume ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(d),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.errors) {
          setErrors(json.errors);
          const firstBad = STEPS.findIndex(
            (s) => s.key !== "intro" && s.key !== "recap" && Object.keys(validateStep(s.key, d)).length,
          );
          if (firstBad >= 0) setStep(firstBad);
        }
        throw new Error(json.error || "Erreur");
      }
      localStorage.removeItem(DRAFT_KEY);
      router.push(`/o/${json.id}?t=${encodeURIComponent(json.token)}&ok=1`);
    } catch (err) {
      setSubmitError((err as Error).message);
      setSubmitting(false);
    }
  };

  const err = (k: string) => (errors[k] ? <div className="error-text">{errors[k]}</div> : null);
  const cls = (base: string, k: string) => `${base}${errors[k] ? " invalid" : ""}`;

  const country = COUNTRIES.find((c) => c.code === d.googleAdsCountry);

  return (
    <div className="container" onKeyDown={onKeyDown}>
      <nav className="progress" aria-label="Étapes">
        {STEPS.map((s, i) => (
          <button
            key={s.key}
            type="button"
            className={`progress-step ${i < step ? "done" : ""} ${i === step ? "current" : ""} ${i <= maxStep ? "clickable" : ""}`}
            onClick={() => goTo(i)}
            disabled={i > maxStep}
          >
            <span className="progress-bar" />
            <span className="progress-label">{s.label}</span>
          </button>
        ))}
      </nav>

      <div className="card fade-in" key={current}>
        {/* ------------------------------------------------ INTRO */}
        {current === "intro" && (
          <>
            <div className="eyebrow">Onboarding</div>
            <h1 className="title">Bienvenue chez {agencyName} 👋</h1>
            <p className="subtitle">
              Quelques minutes pour nous donner les accès et les infos dont on a besoin pour lancer vos campagnes. Vos
              réponses sont sauvegardées au fur et à mesure : vous pouvez fermer la page et revenir.
            </p>
            <div className="callout">
              <strong>Gardez sous la main :</strong>
              <ul>
                <li>
                  Un accès <strong>admin à votre Shopify</strong> (pour récupérer le code collaborateur)
                </li>
                <li>
                  Votre <strong>numéro de compte Google Ads</strong> si vous en avez un
                </li>
                <li>Une idée de vos marges (sinon on vous aide à calculer le ROAS breakeven)</li>
                <li>Le lien vers vos créas (Drive, Frame.io, Dropbox…)</li>
              </ul>
            </div>
            <p className="small muted">Durée : ~5 minutes. Vous ne savez pas répondre à une question ? Il y a toujours une option « plus tard ».</p>
          </>
        )}

        {/* ------------------------------------------------ CONTACT */}
        {current === "contact" && (
          <>
            <div className="eyebrow">Étape 1</div>
            <h2 className="title">Faisons connaissance</h2>
            <p className="subtitle">Qui est notre interlocuteur principal ?</p>
            <div className="field">
              <label className="label" htmlFor="brandName">Nom de la marque</label>
              <input id="brandName" className={cls("input", "brandName")} value={d.brandName} autoFocus
                onChange={(e) => set("brandName", e.target.value)} placeholder="Ex : Maison Lumière" />
              {err("brandName")}
            </div>
            <div className="row">
              <div className="field">
                <label className="label" htmlFor="contactName">Votre prénom et nom</label>
                <input id="contactName" className={cls("input", "contactName")} value={d.contactName}
                  onChange={(e) => set("contactName", e.target.value)} autoComplete="name" />
                {err("contactName")}
              </div>
              <div className="field">
                <label className="label" htmlFor="contactEmail">Email</label>
                <input id="contactEmail" type="email" className={cls("input", "contactEmail")} value={d.contactEmail}
                  onChange={(e) => set("contactEmail", e.target.value)} autoComplete="email" />
                {err("contactEmail")}
              </div>
            </div>
            <div className="row">
              <div className="field">
                <label className="label" htmlFor="contactPhone">Téléphone <span className="muted">(optionnel)</span></label>
                <input id="contactPhone" className="input" value={d.contactPhone}
                  onChange={(e) => set("contactPhone", e.target.value)} autoComplete="tel" />
              </div>
              <div className="field">
                <label className="label" htmlFor="website">Site web</label>
                <input id="website" className="input" value={d.website}
                  onChange={(e) => set("website", e.target.value)} placeholder="www.votremarque.com" />
              </div>
            </div>
          </>
        )}

        {/* ------------------------------------------------ SHOPIFY */}
        {current === "shopify" && (
          <>
            <div className="eyebrow">Étape 2</div>
            <h2 className="title">Accès Shopify</h2>
            <p className="subtitle">
              On demande un accès <strong>collaborateur</strong> : ça ne prend pas de siège staff sur votre abonnement, et
              vous validez les permissions avant d'accepter.
            </p>

            {!d.shopifyLater && (
              <>
                <div className="field">
                  <label className="label" htmlFor="shopifyDomain">Adresse .myshopify.com de votre boutique</label>
                  <input id="shopifyDomain" className={cls("input", "shopifyDomain")} value={d.shopifyDomain} autoFocus
                    onChange={(e) => set("shopifyDomain", e.target.value)}
                    onBlur={(e) => e.target.value && set("shopifyDomain", normalizeShopifyDomain(e.target.value))}
                    placeholder="votre-boutique.myshopify.com" />
                  {err("shopifyDomain")}
                  <div className="hint">Vous pouvez aussi coller l'URL de votre admin (admin.shopify.com/store/…), on s'occupe du reste.</div>
                </div>

                <div className="field">
                  <label className="label" htmlFor="shopifyCollabCode">Code de demande collaborateur</label>
                  <input id="shopifyCollabCode" className={cls("input code", "shopifyCollabCode")} inputMode="numeric"
                    value={d.shopifyCollabCode} placeholder="0000"
                    onChange={(e) => set("shopifyCollabCode", e.target.value.replace(/\D/g, "").slice(0, 4))} />
                  {err("shopifyCollabCode")}
                  <details className="help">
                    <summary>Où trouver ce code ?</summary>
                    <ol>
                      <li>Dans votre admin Shopify, cliquez sur <strong>Paramètres</strong> (en bas à gauche)</li>
                      <li>Ouvrez <strong>Utilisateurs</strong> (ou « Utilisateurs et autorisations »)</li>
                      <li>Section <strong>Collaborateurs</strong> → copiez le <strong>code de demande de collaborateur</strong> (4 chiffres)</li>
                      <li>Si l'option « Exiger un code » n'est pas activée, laissez-la telle quelle et collez simplement le code</li>
                    </ol>
                    <p className="small muted">Ensuite, vous recevrez notre demande d'accès par email : il suffira de l'accepter.</p>
                  </details>
                </div>
              </>
            )}

            <label className="check">
              <input type="checkbox" checked={!!d.shopifyLater} onChange={(e) => set("shopifyLater", e.target.checked)} />
              <span>Je n'ai pas l'accès admin sous la main — je compléterai plus tard (vous recevrez un lien pour revenir)</span>
            </label>
          </>
        )}

        {/* ------------------------------------------------ GOOGLE ADS */}
        {current === "googleAds" && (
          <>
            <div className="eyebrow">Étape 3</div>
            <h2 className="title">Google Ads</h2>
            <p className="subtitle">Vous avez déjà un compte Google Ads pour cette marque ?</p>

            <div className="choices">
              <button type="button" className={`choice ${d.googleAdsHasAccount === "yes" ? "selected" : ""}`}
                onClick={() => set("googleAdsHasAccount", "yes")}>
                <span className="choice-title">Oui, on a un compte</span>
                <span className="choice-desc">On vous envoie une invitation depuis notre compte manager (MCC)</span>
              </button>
              <button type="button" className={`choice ${d.googleAdsHasAccount === "no" ? "selected" : ""}`}
                onClick={() => {
                  set("googleAdsHasAccount", "no");
                  if (!d.googleAdsAdminEmail) set("googleAdsAdminEmail", d.contactEmail);
                }}>
                <span className="choice-title">Non, pas encore</span>
                <span className="choice-desc">On le crée pour vous, vous restez propriétaire</span>
              </button>
            </div>
            {err("googleAdsHasAccount")}

            {d.googleAdsHasAccount === "yes" && (
              <div className="mt-24 fade-in">
                <div className="field">
                  <label className="label" htmlFor="gadsId">Numéro de client Google Ads</label>
                  <input id="gadsId" className={cls("input big", "googleAdsCustomerId")} value={d.googleAdsCustomerId}
                    inputMode="numeric" placeholder="123-456-7890" autoFocus
                    onChange={(e) => set("googleAdsCustomerId", normalizeGoogleAdsId(e.target.value))} />
                  {err("googleAdsCustomerId")}
                  <details className="help">
                    <summary>Où le trouver ?</summary>
                    <ol>
                      <li>Connectez-vous sur <strong>ads.google.com</strong></li>
                      <li>Le numéro est affiché <strong>en haut à droite</strong>, à côté du nom du compte (format 123-456-7890)</li>
                      <li>Attention à prendre le compte de la marque, pas celui d'un éventuel compte manager</li>
                    </ol>
                  </details>
                </div>
                <div className="callout">
                  <strong>Ce qui va se passer :</strong> vous recevrez une demande d'association de notre MCC. Pour
                  l'accepter : Google Ads → <strong>Admin</strong> → <strong>Accès et sécurité</strong> → onglet{" "}
                  <strong>Comptes administrateur</strong> → Accepter. Vous gardez la propriété du compte et la facturation.
                </div>
              </div>
            )}

            {d.googleAdsHasAccount === "no" && (
              <div className="mt-24 fade-in">
                <div className="callout warn">
                  <strong>Important :</strong> le pays doit être celui de <strong>la société qui paie les publicités</strong>{" "}
                  (celle qui recevra les factures Google). La devise et le fuseau horaire{" "}
                  <strong>ne peuvent plus être modifiés</strong> après la création du compte.
                </div>
                <div className="field">
                  <label className="label" htmlFor="billingCompany">Raison sociale de la société qui paie les ads</label>
                  <input id="billingCompany" className={cls("input", "googleAdsBillingCompany")} value={d.googleAdsBillingCompany}
                    onChange={(e) => set("googleAdsBillingCompany", e.target.value)} placeholder="Ex : Maison Lumière SAS" />
                  {err("googleAdsBillingCompany")}
                </div>
                <div className="row">
                  <div className="field">
                    <label className="label" htmlFor="country">Pays de cette société</label>
                    <select id="country" className={cls("select", "googleAdsCountry")} value={d.googleAdsCountry}
                      onChange={(e) => {
                        const c = COUNTRIES.find((x) => x.code === e.target.value);
                        setD((p) => ({
                          ...p,
                          googleAdsCountry: e.target.value,
                          googleAdsCurrency: c?.currency ?? p.googleAdsCurrency,
                          googleAdsTimezone: c?.timezones[0] ?? p.googleAdsTimezone,
                        }));
                        setErrors(({ googleAdsCountry: _a, googleAdsCurrency: _b, ...rest }) => rest);
                      }}>
                      <option value="">Choisir…</option>
                      {COUNTRIES.map((c) => (
                        <option key={c.code} value={c.code}>{c.label}</option>
                      ))}
                    </select>
                    {err("googleAdsCountry")}
                  </div>
                  <div className="field">
                    <label className="label" htmlFor="currency">Devise de paiement des ads</label>
                    <select id="currency" className={cls("select", "googleAdsCurrency")} value={d.googleAdsCurrency}
                      onChange={(e) => set("googleAdsCurrency", e.target.value)}>
                      <option value="">Choisir…</option>
                      {CURRENCIES.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                    {err("googleAdsCurrency")}
                    {country && d.googleAdsCurrency && country.code !== "OTHER" && d.googleAdsCurrency !== country.currency && (
                      <div className="hint" style={{ color: "var(--warn)" }}>
                        Inhabituel : la devise locale de ce pays est {country.currency}. Vérifiez avec votre compta.
                      </div>
                    )}
                  </div>
                </div>
                {d.googleAdsCountry === "OTHER" && (
                  <div className="field">
                    <label className="label" htmlFor="countryOther">Quel pays ?</label>
                    <input id="countryOther" className={cls("input", "googleAdsCountryOther")} value={d.googleAdsCountryOther}
                      onChange={(e) => set("googleAdsCountryOther", e.target.value)} />
                    {err("googleAdsCountryOther")}
                  </div>
                )}
                {country && country.timezones.length > 1 && (
                  <div className="field">
                    <label className="label" htmlFor="tz">Fuseau horaire du compte</label>
                    <select id="tz" className="select" value={d.googleAdsTimezone}
                      onChange={(e) => set("googleAdsTimezone", e.target.value)}>
                      {country.timezones.map((t) => (
                        <option key={t} value={t}>{t.replace("_", " ")}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="field">
                  <label className="label" htmlFor="adminEmail">Email Google qui sera administrateur du compte</label>
                  <input id="adminEmail" type="email" className={cls("input", "googleAdsAdminEmail")} value={d.googleAdsAdminEmail}
                    onChange={(e) => set("googleAdsAdminEmail", e.target.value)} />
                  {err("googleAdsAdminEmail")}
                  <div className="hint">
                    Vous recevrez une invitation pour devenir admin et ajouter votre moyen de paiement. Idéalement un compte
                    Google (Gmail ou Google Workspace).
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* ------------------------------------------------ ROAS */}
        {current === "roas" && (
          <>
            <div className="eyebrow">Étape 4</div>
            <h2 className="title">Votre ROAS breakeven</h2>
            <p className="subtitle">
              Le ROAS à partir duquel une vente pub couvre ses coûts (ni gain, ni perte). C'est notre garde-fou pour piloter
              les enchères.
            </p>

            {!d.roasUnknown && (
              <>
                <div className="row">
                  <div className="field">
                    <label className="label" htmlFor="roas">ROAS breakeven</label>
                    <div className="input-suffix">
                      <input id="roas" type="number" step="0.01" min="0" className={cls("input big", "roasBreakeven")}
                        value={d.roasBreakeven ?? ""} readOnly={showCalc} placeholder="2.5"
                        onChange={(e) => {
                          set("roasBreakeven", e.target.value === "" ? undefined : Number(e.target.value));
                          set("roasFromCalculator", false);
                        }} />
                      <span className="suffix">×</span>
                    </div>
                    {err("roasBreakeven")}
                  </div>
                  <div className="field">
                    <label className="label">Calculé sur un chiffre d'affaires…</label>
                    <div className="choices" style={{ gridTemplateColumns: "1fr 1fr" }}>
                      <button type="button" className={`choice ${d.roasBasis !== "ht" ? "selected" : ""}`}
                        onClick={() => set("roasBasis", "ttc")}>
                        <span className="choice-title">TTC</span>
                      </button>
                      <button type="button" className={`choice ${d.roasBasis === "ht" ? "selected" : ""}`}
                        onClick={() => set("roasBasis", "ht")}>
                        <span className="choice-title">HT</span>
                      </button>
                    </div>
                  </div>
                </div>

                {!showCalc ? (
                  <button type="button" className="btn-link" onClick={() => setShowCalc(true)}>
                    🧮 Je ne le connais pas — le calculer à partir de mes marges
                  </button>
                ) : (
                  <div className="calc fade-in">
                    <div className="flex" style={{ marginBottom: 12 }}>
                      <strong>Calculateur</strong>
                      <span className="spacer" />
                      <button type="button" className="btn-link small" onClick={() => setShowCalc(false)}>Saisir à la main</button>
                    </div>
                    <div className="row-3">
                      <NumField label="Panier moyen TTC" suffix="€" value={calc.aovTtc} onChange={(v) => set("roasCalc", { ...calc, aovTtc: v })} />
                      <NumField label="TVA" suffix="%" value={calc.vatRate} onChange={(v) => set("roasCalc", { ...calc, vatRate: v })} />
                      <NumField label="Coût produits HT / commande" suffix="€" value={calc.cogs} onChange={(v) => set("roasCalc", { ...calc, cogs: v })} hint="Prix d'achat / fabrication" />
                      <NumField label="Livraison & logistique / commande" suffix="€" value={calc.shipping} onChange={(v) => set("roasCalc", { ...calc, shipping: v })} hint="Ce que vous payez, pas le client" />
                      <NumField label="Frais de paiement" suffix="%" value={calc.paymentFeesPct} onChange={(v) => set("roasCalc", { ...calc, paymentFeesPct: v })} hint="Shopify Payments, Stripe…" />
                      <NumField label="Autres coûts / commande" suffix="€" value={calc.otherCosts} onChange={(v) => set("roasCalc", { ...calc, otherCosts: v })} hint="Packaging, apps, retours…" />
                    </div>
                    {calc.aovTtc > 0 && (
                      <div className="calc-breakdown">
                        <span>Panier moyen HT</span><span>{fmt(calcResult.aovHt)} €</span>
                        <span>− Coûts produits, livraison, frais, autres</span>
                        <span>{fmt(calcResult.aovHt - calcResult.margin)} €</span>
                        <span className="total">Marge par commande (avant pub)</span>
                        <span className="total">{fmt(calcResult.margin)} €</span>
                      </div>
                    )}
                    {calc.aovTtc > 0 && calcResult.margin <= 0 && (
                      <div className="callout err">Avec ces chiffres, la marge par commande est négative : aucune pub ne peut être rentable. Vérifiez vos montants.</div>
                    )}
                    {calcResult.roasTtc && (
                      <div className="roas-result">
                        <span className="roas-value">{fmt(d.roasBasis === "ht" ? calcResult.roasHt! : calcResult.roasTtc)}×</span>
                        <span className="muted small">
                          ROAS breakeven ({d.roasBasis === "ht" ? "HT" : "TTC"}) · soit max.{" "}
                          {fmt(calcResult.margin)} € de pub par commande
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="mt-16">
              <label className="check">
                <input type="checkbox" checked={!!d.roasUnknown}
                  onChange={(e) => {
                    set("roasUnknown", e.target.checked);
                    if (e.target.checked) setShowCalc(false);
                  }} />
                <span>Je ne sais pas — on en parlera ensemble au kick-off</span>
              </label>
            </div>
          </>
        )}

        {/* ------------------------------------------------ CRÉAS */}
        {current === "creatives" && (
          <>
            <div className="eyebrow">Étape 5</div>
            <h2 className="title">Où trouver vos créas ?</h2>
            <p className="subtitle">Photos produits, vidéos, UGC, logos, charte… Collez un ou plusieurs liens.</p>

            {!d.creativesNone && (
              <>
                {d.creativeLinks.map((l, i) => (
                  <div className="link-row" key={i}>
                    <span className={`tag ${l.url ? "" : "grey"}`}>{l.url ? detectCreativeSource(l.url) : "Lien"}</span>
                    <input className={cls("input", "creativeLinks")} value={l.url} placeholder="https://drive.google.com/…"
                      autoFocus={i === d.creativeLinks.length - 1 && i > 0}
                      onChange={(e) => {
                        const links = [...d.creativeLinks];
                        links[i] = { ...links[i], url: e.target.value.trim() };
                        set("creativeLinks", links);
                      }} />
                    <button type="button" className="btn btn-ghost btn-sm" aria-label="Supprimer ce lien"
                      disabled={d.creativeLinks.length === 1}
                      onClick={() => set("creativeLinks", d.creativeLinks.filter((_, j) => j !== i))}>✕</button>
                  </div>
                ))}
                {err("creativeLinks")}
                <button type="button" className="btn-link small mt-8"
                  onClick={() => set("creativeLinks", [...d.creativeLinks, { url: "" }])}>+ Ajouter un lien</button>

                {d.creativeLinks.some((l) => detectCreativeSource(l.url) === "WeTransfer") && (
                  <div className="callout warn">Les liens WeTransfer expirent au bout de quelques jours — un Drive partagé est préférable.</div>
                )}

                <div className="callout mt-16">
                  <label className="check">
                    <input type="checkbox" checked={!!d.creativesShared} onChange={(e) => set("creativesShared", e.target.checked)} />
                    <span>
                      J'ai bien partagé l'accès {creasShareEmail ? <>avec <strong>{creasShareEmail}</strong></> : "à l'équipe"}{" "}
                      (ou le lien est accessible à toute personne disposant du lien)
                    </span>
                  </label>
                </div>
              </>
            )}

            <label className="check mt-16">
              <input type="checkbox" checked={!!d.creativesNone} onChange={(e) => set("creativesNone", e.target.checked)} />
              <span>On n'a pas encore de créas exploitables</span>
            </label>

            <div className="field mt-24">
              <label className="label" htmlFor="notes">Quelque chose à savoir ? <span className="muted">(optionnel)</span></label>
              <textarea id="notes" className="textarea" value={d.brandNotes} onChange={(e) => set("brandNotes", e.target.value)}
                placeholder="Produits phares, saisonnalité, ce qui a marché / pas marché, choses à éviter dans les pubs…" />
            </div>
          </>
        )}

        {/* ------------------------------------------------ RECAP */}
        {current === "recap" && (
          <>
            <div className="eyebrow">Dernière étape</div>
            <h2 className="title">On vérifie ?</h2>
            <p className="subtitle">Cliquez sur « Modifier » pour corriger une info.</p>
            <div className="recap">
              <RecapItem label="Contact" onEdit={() => setStep(1)}>
                <strong>{d.brandName}</strong> — {d.contactName} · {d.contactEmail}
                {d.contactPhone ? ` · ${d.contactPhone}` : ""}
                {d.website ? <><br />{d.website}</> : null}
              </RecapItem>
              <RecapItem label="Shopify" onEdit={() => setStep(2)}>
                {d.shopifyLater ? <span className="status waiting_client">À compléter plus tard</span> : <>{d.shopifyDomain} · code <strong>{d.shopifyCollabCode}</strong></>}
              </RecapItem>
              <RecapItem label="Google Ads" onEdit={() => setStep(3)}>
                {d.googleAdsHasAccount === "yes" ? (
                  <>Compte existant <strong>{d.googleAdsCustomerId}</strong> → invitation MCC</>
                ) : (
                  <>
                    Création d'un compte · {countryLabel(d.googleAdsCountry, d.googleAdsCountryOther)} · <strong>{d.googleAdsCurrency}</strong>
                    {d.googleAdsTimezone ? ` · ${d.googleAdsTimezone}` : ""}
                    <br />
                    Payé par {d.googleAdsBillingCompany} · admin : {d.googleAdsAdminEmail}
                  </>
                )}
              </RecapItem>
              <RecapItem label="ROAS breakeven" onEdit={() => setStep(4)}>
                {d.roasUnknown ? <span className="status waiting_client">À définir ensemble</span> : <><strong>{d.roasBreakeven}×</strong> ({d.roasBasis === "ht" ? "HT" : "TTC"}){d.roasFromCalculator ? " · via calculateur" : ""}</>}
              </RecapItem>
              <RecapItem label="Créas" onEdit={() => setStep(5)}>
                {d.creativesNone ? (
                  "Pas encore de créas"
                ) : (
                  d.creativeLinks.filter((l) => l.url).map((l, i) => (
                    <div key={i}>
                      <span className="tag" style={{ marginRight: 6 }}>{detectCreativeSource(l.url)}</span>
                      <a href={l.url} target="_blank" rel="noreferrer">{l.url.length > 50 ? l.url.slice(0, 50) + "…" : l.url}</a>
                    </div>
                  ))
                )}
                {d.brandNotes ? <div className="muted small mt-8">« {d.brandNotes.slice(0, 160)}{d.brandNotes.length > 160 ? "…" : ""} »</div> : null}
              </RecapItem>
            </div>
            {submitError && <div className="callout err">{submitError}</div>}
          </>
        )}

        <div className="actions">
          {step > 0 ? (
            <button type="button" className="btn btn-ghost" onClick={prev}>← Retour</button>
          ) : (
            <span />
          )}
          {current === "recap" ? (
            <button type="button" className="btn btn-primary" onClick={submit} disabled={submitting}>
              {submitting ? "Envoi…" : resume ? "Mettre à jour ✓" : "Envoyer ✓"}
            </button>
          ) : (
            <div className="flex">
              <span className="kbd">Entrée ↵</span>
              <button type="button" className="btn btn-primary" onClick={next}>
                {current === "intro" ? "C'est parti →" : "Continuer →"}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function fmt(n: number) {
  return n.toLocaleString("fr-FR", { maximumFractionDigits: 2, minimumFractionDigits: 0 });
}

function NumField({ label, suffix, value, onChange, hint }: { label: string; suffix: string; value: number; onChange: (v: number) => void; hint?: string }) {
  return (
    <div className="field" style={{ marginBottom: 12 }}>
      <label className="label small">{label}</label>
      <div className="input-suffix">
        <input type="number" min="0" step="0.01" className="input" value={value || ""} placeholder="0"
          onChange={(e) => onChange(e.target.value === "" ? 0 : Number(e.target.value))} />
        <span className="suffix">{suffix}</span>
      </div>
      {hint && <div className="hint" style={{ marginTop: 3, fontSize: 12 }}>{hint}</div>}
    </div>
  );
}

function RecapItem({ label, onEdit, children }: { label: string; onEdit: () => void; children: React.ReactNode }) {
  return (
    <div className="recap-item">
      <div className="recap-key">{label}</div>
      <div className="recap-val">{children}</div>
      <button type="button" className="btn-link small" onClick={onEdit}>Modifier</button>
    </div>
  );
}
