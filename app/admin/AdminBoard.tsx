"use client";

import { useEffect, useMemo, useState } from "react";
import type { Onboarding, TaskKey, TaskStatus } from "@/lib/types";
import { countryLabel } from "@/lib/geo";
import { detectCreativeSource } from "@/lib/validation";

const STATUS_LABEL: Record<TaskStatus, string> = {
  todo: "À faire",
  in_progress: "En cours",
  waiting_client: "Attente client",
  done: "Fait",
  error: "Erreur",
};
const TASK_LABEL: Record<TaskKey, string> = {
  billing: "Facturation",
  shopify: "Shopify",
  googleAds: "Google Ads",
  roas: "ROAS",
  creatives: "Créas",
};
const TASKS: TaskKey[] = ["billing", "shopify", "googleAds", "roas", "creatives"];

type Filter = "all" | "agency" | "client" | "done";

function needsAgency(o: Onboarding) {
  return TASKS.some((t) => ["todo", "in_progress", "error"].includes(o.tasks[t]));
}
function needsClient(o: Onboarding) {
  return TASKS.some((t) => o.tasks[t] === "waiting_client");
}
function isDone(o: Onboarding) {
  return TASKS.every((t) => o.tasks[t] === "done");
}

export default function AdminBoard({ initial, googleAdsApi, mccId }: { initial: Onboarding[]; googleAdsApi: boolean; mccId: string }) {
  const [items, setItems] = useState(initial);
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(initial[0]?.id ?? null);
  useEffect(() => {
    const h = window.location.hash.slice(1);
    if (h) {
      setOpen(h);
      document.getElementById(h)?.scrollIntoView();
    }
  }, []);
  const [q, setQ] = useState("");

  const stats = useMemo(
    () => ({
      total: items.length,
      agency: items.filter(needsAgency).length,
      client: items.filter(needsClient).length,
      done: items.filter(isDone).length,
    }),
    [items],
  );

  const visible = items.filter((o) => {
    if (q && !`${o.data.brandName} ${o.data.contactName} ${o.data.contactEmail}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (filter === "agency") return needsAgency(o);
    if (filter === "client") return needsClient(o);
    if (filter === "done") return isDone(o);
    return true;
  });

  const patch = (id: string, fn: (o: Onboarding) => Onboarding) => setItems((all) => all.map((o) => (o.id === id ? fn(o) : o)));

  const setTask = async (id: string, task: TaskKey, status: TaskStatus) => {
    patch(id, (o) => ({ ...o, tasks: { ...o.tasks, [task]: status } }));
    await fetch(`/api/admin/onboardings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task, status }),
    });
  };

  const saveNotes = async (id: string, internalNotes: string) => {
    patch(id, (o) => ({ ...o, internalNotes }));
    await fetch(`/api/admin/onboardings/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ internalNotes }),
    });
  };

  const retryGoogleAds = async (id: string) => {
    const res = await fetch(`/api/admin/onboardings/${id}/google-ads`, { method: "POST" });
    const json = await res.json();
    if (json.automation) patch(id, (o) => ({ ...o, googleAdsAutomation: json.automation, tasks: json.tasks }));
  };

  const remove = async (id: string, name: string) => {
    if (!confirm(`Supprimer l'onboarding « ${name} » ?`)) return;
    await fetch(`/api/admin/onboardings/${id}`, { method: "DELETE" });
    setItems((all) => all.filter((o) => o.id !== id));
  };

  return (
    <>
      <div className="admin-head">
        <div>
          <div className="eyebrow">Dashboard agence</div>
          <h1 className="title" style={{ marginBottom: 0 }}>Onboardings</h1>
        </div>
        <div className="stats">
          <Stat n={stats.total} l="Total" onClick={() => setFilter("all")} active={filter === "all"} />
          <Stat n={stats.agency} l="Action agence" onClick={() => setFilter("agency")} active={filter === "agency"} />
          <Stat n={stats.client} l="Attente client" onClick={() => setFilter("client")} active={filter === "client"} />
          <Stat n={stats.done} l="Terminés" onClick={() => setFilter("done")} active={filter === "done"} />
        </div>
      </div>

      {!googleAdsApi && (
        <div className="callout warn">
          API Google Ads non configurée : les invitations MCC / créations de compte sont à faire à la main (les étapes sont
          indiquées dans chaque fiche). Voir <code>.env.example</code>.
        </div>
      )}

      <input className="input" placeholder="Rechercher une marque, un contact…" value={q} onChange={(e) => setQ(e.target.value)} style={{ marginBottom: 16 }} />

      {visible.length === 0 && <div className="card muted">Aucun onboarding ici pour l'instant.</div>}

      {visible.map((o) => {
        const d = o.data;
        const isOpen = open === o.id;
        return (
          <div className="client-card" key={o.id} id={o.id}>
            <div className="client-head" onClick={() => setOpen(isOpen ? null : o.id)}>
              <div>
                <div className="client-name">{d.brandName}</div>
                <div className="client-meta">
                  {d.contactName} · {d.contactEmail} · {new Date(o.createdAt).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })}
                </div>
              </div>
              <div className="client-pills">
                {TASKS.map((t) => (
                  <span key={t} className={`status ${o.tasks[t] ?? "todo"}`} title={STATUS_LABEL[o.tasks[t] ?? "todo"]}>{TASK_LABEL[t]}</span>
                ))}
              </div>
            </div>

            {isOpen && (
              <div className="client-body">
                {/* Facturation */}
                <Task title="Facturation" status={o.tasks.billing ?? "todo"} onStatus={(s) => setTask(o.id, "billing", s)}>
                  <div className="flex">
                    <Copy v={d.billingCompany} />
                    {d.billingVatNumber ? <>TVA <Copy v={d.billingVatNumber} /></> : <span className="small muted">pas de n° TVA</span>}
                    {d.billingRegistrationNumber ? <Copy v={d.billingRegistrationNumber} /> : null}
                  </div>
                  <div className="mt-8">
                    {d.billingAddress}, {d.billingPostalCode} {d.billingCity}, {countryLabel(d.billingCountry, d.billingCountryOther)}
                  </div>
                  <div className="mt-8">
                    Factures à <Copy v={d.billingEmail} />
                    {d.billingContactName ? ` (${d.billingContactName})` : ""}
                  </div>
                  <ol>
                    <li>Créer la fiche client dans l'outil de facturation</li>
                  </ol>
                </Task>

                {/* Shopify */}
                <Task title="Shopify" status={o.tasks.shopify} onStatus={(s) => setTask(o.id, "shopify", s)}>
                  {d.shopifyLater ? (
                    <span className="muted">Le client complétera plus tard (pas encore de code).</span>
                  ) : (
                    <>
                      <div className="flex">
                        <Copy v={d.shopifyDomain} /> code <Copy v={d.shopifyCollabCode} />
                      </div>
                      <ol>
                        <li>
                          <a href="https://partners.shopify.com" target="_blank" rel="noreferrer">Partner Dashboard</a> → Magasins →
                          Ajouter un magasin → <em>Demander l'accès à un magasin</em>
                        </li>
                        <li>Coller le domaine + le code collaborateur, choisir les permissions, envoyer</li>
                        <li>Passer en « Attente client » le temps qu'il accepte, puis « Fait »</li>
                      </ol>
                    </>
                  )}
                </Task>

                {/* Google Ads */}
                <Task title="Google Ads" status={o.tasks.googleAds} onStatus={(s) => setTask(o.id, "googleAds", s)}>
                  {d.googleAdsHasAccount === "yes" ? (
                    <>
                      Compte existant <Copy v={d.googleAdsCustomerId ?? ""} />
                      {!googleAdsApi || o.googleAdsAutomation?.status !== "ok" ? (
                        <ol>
                          <li>MCC{mccId ? ` ${mccId}` : ""} → Comptes → <strong>+</strong> → Associer un compte existant</li>
                          <li>Coller l'ID ci-dessus → Envoyer la demande</li>
                          <li>Le client accepte dans Admin → Accès et sécurité → Comptes administrateur</li>
                        </ol>
                      ) : null}
                    </>
                  ) : (
                    <>
                      <strong>À créer</strong> · {countryLabel(d.googleAdsCountry, d.googleAdsCountryOther)} · devise <Copy v={d.googleAdsCurrency ?? ""} /> · fuseau{" "}
                      <Copy v={d.googleAdsTimezone ?? ""} />
                      <div className="mt-8">
                        Payeur : {d.googleAdsBillingCompany} · admin client : <Copy v={d.googleAdsAdminEmail ?? ""} />
                      </div>
                      {!googleAdsApi || o.googleAdsAutomation?.status !== "ok" ? (
                        <ol>
                          <li>MCC → Comptes → <strong>+</strong> → Créer un compte (devise et fuseau ci-dessus — non modifiables ensuite)</li>
                          <li>Inviter l'email admin client en accès Administrateur</li>
                          <li>Le client configure la facturation au nom de {d.googleAdsBillingCompany}</li>
                        </ol>
                      ) : null}
                    </>
                  )}
                  {o.googleAdsAutomation && o.googleAdsAutomation.status !== "skipped" && (
                    <div className={`callout ${o.googleAdsAutomation.status === "ok" ? "ok" : "err"}`} style={{ margin: "10px 0 0" }}>
                      <strong>API :</strong> {o.googleAdsAutomation.message}
                    </div>
                  )}
                  {googleAdsApi && o.googleAdsAutomation?.status !== "ok" && (
                    <button type="button" className="btn btn-ghost btn-sm mt-8" onClick={() => retryGoogleAds(o.id)}>
                      {d.googleAdsHasAccount === "yes" ? "Envoyer l'invitation via l'API" : "Créer le compte via l'API"}
                    </button>
                  )}
                </Task>

                {/* ROAS */}
                <Task title="ROAS" status={o.tasks.roas} onStatus={(s) => setTask(o.id, "roas", s)}>
                  {d.roasUnknown ? (
                    <span className="muted">Inconnu — à définir au kick-off.</span>
                  ) : (
                    <>
                      Breakeven <strong style={{ fontSize: 20 }}>{d.roasBreakeven ?? "—"}×</strong>
                      <span className="muted"> · </span>
                      Cible <strong style={{ fontSize: 20 }}>{d.roasTarget ? `${d.roasTarget}×` : "—"}</strong>
                    </>
                  )}
                </Task>

                {/* Créas */}
                <Task title="Créas" status={o.tasks.creatives} onStatus={(s) => setTask(o.id, "creatives", s)}>
                  {d.creativesNone ? (
                    <span className="muted">Pas encore de créas.</span>
                  ) : (
                    <>
                      {d.creativeLinks.map((l, i) => (
                        <div key={i} className="flex" style={{ marginBottom: 4 }}>
                          <span className="tag">{detectCreativeSource(l.url)}</span>
                          <a href={l.url} target="_blank" rel="noreferrer" style={{ wordBreak: "break-all" }}>{l.url}</a>
                        </div>
                      ))}
                      {!d.creativesShared && <div className="small" style={{ color: "var(--warn)" }}>⚠ Le client n'a pas confirmé le partage</div>}
                    </>
                  )}
                  {d.brandNotes && (
                    <div className="callout" style={{ margin: "10px 0 0", whiteSpace: "pre-wrap" }}>{d.brandNotes}</div>
                  )}
                </Task>

                <div className="field mt-16">
                  <label className="label small">Notes internes</label>
                  <textarea className="textarea" defaultValue={o.internalNotes ?? ""} onBlur={(e) => e.target.value !== (o.internalNotes ?? "") && saveNotes(o.id, e.target.value)}
                    placeholder="Visible uniquement par l'équipe" style={{ minHeight: 70 }} />
                </div>

                <div className="flex mt-16 small">
                  <span className="muted">
                    {d.contactPhone ? `${d.contactPhone} · ` : ""}
                    {d.website}
                  </span>
                  <span className="spacer" />
                  <button type="button" className="btn btn-ghost btn-sm"
                    onClick={() => navigator.clipboard.writeText(`${window.location.origin}/o/${o.id}?t=${encodeURIComponent(o.token)}`)}>
                    Copier le lien client
                  </button>
                  <button type="button" className="btn btn-ghost btn-sm" style={{ color: "var(--err)" }} onClick={() => remove(o.id, d.brandName)}>
                    Supprimer
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}

function Stat({ n, l, onClick, active }: { n: number; l: string; onClick: () => void; active: boolean }) {
  return (
    <button type="button" className="stat" onClick={onClick}
      style={{ cursor: "pointer", font: "inherit", textAlign: "left", borderColor: active ? "var(--accent)" : undefined }}>
      <div className="stat-n">{n}</div>
      <div className="stat-l">{l}</div>
    </button>
  );
}

function Task({ title, status, onStatus, children }: { title: string; status: TaskStatus; onStatus: (s: TaskStatus) => void; children: React.ReactNode }) {
  return (
    <div className="task">
      <div className="task-title">{title}</div>
      <div className="task-detail">{children}</div>
      <select className="select" value={status} onChange={(e) => onStatus(e.target.value as TaskStatus)} style={{ padding: "7px 10px", fontSize: 14 }}>
        {(Object.keys(STATUS_LABEL) as TaskStatus[]).map((s) => (
          <option key={s} value={s}>{STATUS_LABEL[s]}</option>
        ))}
      </select>
    </div>
  );
}

function Copy({ v }: { v: string }) {
  const [ok, setOk] = useState(false);
  if (!v) return null;
  return (
    <button type="button" className="copy" title="Copier"
      onClick={(e) => {
        e.stopPropagation();
        navigator.clipboard.writeText(v);
        setOk(true);
        setTimeout(() => setOk(false), 1200);
      }}>
      {ok ? "copié ✓" : v}
    </button>
  );
}
