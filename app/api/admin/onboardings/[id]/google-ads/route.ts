import { NextResponse } from "next/server";
import { getOnboarding, saveOnboarding } from "@/lib/store";
import { runGoogleAdsAutomation } from "@/lib/google-ads";

/** Relance l'invitation / la création Google Ads depuis le dashboard. */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await getOnboarding(id);
  if (!o) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  const a = await runGoogleAdsAutomation(o.data);
  o.googleAdsAutomation = a;
  o.tasks.googleAds = a.status === "ok" ? (a.action === "invite" ? "waiting_client" : "in_progress") : a.status === "error" ? "error" : o.tasks.googleAds;
  o.updatedAt = new Date().toISOString();
  await saveOnboarding(o);
  return NextResponse.json({ ok: a.status === "ok", automation: a, tasks: o.tasks });
}
