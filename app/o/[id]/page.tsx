import { notFound } from "next/navigation";
import { Topbar } from "@/app/Topbar";
import { getOnboarding } from "@/lib/store";
import { tokenOk } from "@/lib/onboarding";
import { AGENCY_NAME } from "@/lib/config";
import type { Onboarding } from "@/lib/types";
import CopyLink from "./CopyLink";

export const dynamic = "force-dynamic";

type Item = { title: string; body: React.ReactNode; state: "done" | "action" | "pending" };

function buildItems(o: Onboarding): Item[] {
  const d = o.data;
  const items: Item[] = [];

  items.push({
    state: "done",
    title: "Facturation : infos reçues",
    body: (
      <>
        Nos factures seront adressées à {d.billingCompany} et envoyées à {d.billingEmail}.
      </>
    ),
  });

  // Shopify
  if (d.shopifyLater) {
    items.push({
      state: "action",
      title: "Shopify : code collaborateur à nous transmettre",
      body: <>Revenez via le bouton « Compléter » ci-dessous dès que vous avez l'accès admin.</>,
    });
  } else {
    items.push({
      state: o.tasks.shopify === "done" ? "done" : "action",
      title: o.tasks.shopify === "done" ? "Shopify : accès actif" : "Shopify : acceptez notre demande d'accès",
      body:
        o.tasks.shopify === "done" ? (
          <>C'est bon, on a la main sur {d.shopifyDomain}.</>
        ) : (
          <>
            Vous allez recevoir un email de Shopify « {AGENCY_NAME} souhaite collaborer ». Ouvrez-le (ou Paramètres →
            Utilisateurs → Collaborateurs), vérifiez les permissions et cliquez sur <strong>Accepter</strong>.
          </>
        ),
    });
  }

  // Google Ads
  const a = o.googleAdsAutomation;
  if (d.googleAdsHasAccount === "yes") {
    items.push({
      state: o.tasks.googleAds === "done" ? "done" : "action",
      title: o.tasks.googleAds === "done" ? "Google Ads : compte associé" : "Google Ads : acceptez l'invitation de notre MCC",
      body:
        o.tasks.googleAds === "done" ? (
          <>Le compte {d.googleAdsCustomerId} est bien relié à notre compte manager.</>
        ) : (
          <>
            {a?.status === "ok" ? "L'invitation est partie. " : "L'invitation arrive très vite. "}
            Dans Google Ads (compte {d.googleAdsCustomerId}) : <strong>Admin → Accès et sécurité → Comptes administrateur</strong>{" "}
            → Accepter.
          </>
        ),
    });
  } else {
    items.push({
      state: o.tasks.googleAds === "done" ? "done" : o.tasks.googleAds === "in_progress" ? "action" : "pending",
      title:
        o.tasks.googleAds === "done"
          ? "Google Ads : compte prêt"
          : o.tasks.googleAds === "in_progress"
            ? "Google Ads : acceptez l'invitation et ajoutez un moyen de paiement"
            : "Google Ads : on crée votre compte",
      body:
        o.tasks.googleAds === "in_progress" ? (
          <>
            Compte créé{a?.createdCustomerId ? <> (<strong>{a.createdCustomerId}</strong>)</> : null} en {d.googleAdsCurrency}. Une
            invitation a été envoyée à {d.googleAdsAdminEmail} : acceptez-la puis renseignez la facturation au nom de{" "}
            {d.googleAdsBillingCompany} (Facturation → Paramètres).
          </>
        ) : o.tasks.googleAds === "done" ? (
          <>Tout est en place.</>
        ) : (
          <>
            On crée le compte en {d.googleAdsCurrency}, puis {d.googleAdsAdminEmail} recevra une invitation pour ajouter le moyen
            de paiement.
          </>
        ),
    });
  }

  items.push({
    state: d.roasUnknown ? "pending" : "done",
    title: d.roasUnknown
      ? "ROAS : on le définit ensemble"
      : `ROAS : breakeven ${d.roasBreakeven}×${d.roasTarget ? ` · cible ${d.roasTarget}×` : ""}`,
    body: d.roasUnknown ? <>On en parle au kick-off.</> : <>Noté, ce sont nos repères de pilotage.</>,
  });

  items.push({
    state: d.creativesNone ? "pending" : d.creativesShared ? "done" : "action",
    title: d.creativesNone ? "Créas : on en parle au kick-off" : d.creativesShared ? "Créas : bien reçues" : "Créas : vérifiez le partage",
    body: d.creativesNone ? (
      <>Pas de souci, on vous accompagne sur la production.</>
    ) : d.creativesShared ? (
      <>{d.creativeLinks.length} lien(s) transmis.</>
    ) : (
      <>Assurez-vous que vos liens sont bien partagés avec nous, sinon on ne pourra pas y accéder.</>
    ),
  });

  return items;
}

export default async function OnboardingStatus({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ t?: string; ok?: string }>;
}) {
  const { id } = await params;
  const { t, ok } = await searchParams;
  const o = await getOnboarding(id);
  if (!o || !tokenOk(o.token, t)) notFound();

  const items = buildItems(o);
  const actions = items.filter((i) => i.state === "action").length;
  const editUrl = `/?resume=${o.id}&t=${encodeURIComponent(o.token)}`;
  const selfUrl = `/o/${o.id}?t=${encodeURIComponent(o.token)}`;

  return (
    <div className="shell">
      <Topbar />
      <main className="main">
        <div className="container">
          <div className="card fade-in">
            {ok ? <div className="eyebrow">C'est envoyé 🎉</div> : <div className="eyebrow">Suivi de votre onboarding</div>}
            <h1 className="title">
              {ok ? `Merci ${o.data.contactName.split(" ")[0]} !` : o.data.brandName}
            </h1>
            <p className="subtitle">
              {actions > 0
                ? `Il reste ${actions} action${actions > 1 ? "s" : ""} de votre côté pour qu'on puisse démarrer :`
                : "Tout est bon de votre côté, l'équipe prend le relais."}
            </p>

            <ul className="steps-list">
              {items.map((it, i) => (
                <li key={i}>
                  <span className={`steps-icon ${it.state === "done" ? "done" : it.state === "action" ? "action" : ""}`}>
                    {it.state === "done" ? "✓" : it.state === "action" ? "!" : "…"}
                  </span>
                  <div>
                    <div style={{ fontWeight: 650 }}>{it.title}</div>
                    <div className="small muted" style={{ marginTop: 2 }}>{it.body}</div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="actions">
              <a href={editUrl} className="btn btn-ghost">Compléter / modifier mes réponses</a>
              <CopyLink path={selfUrl} />
            </div>
          </div>
          <p className="small muted mt-16" style={{ textAlign: "center" }}>
            Gardez ce lien : il vous permet de suivre l'avancement et de revenir compléter vos infos.
          </p>
        </div>
      </main>
    </div>
  );
}
