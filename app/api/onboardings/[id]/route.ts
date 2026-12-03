import { NextResponse } from "next/server";
import { getOnboarding, saveOnboarding } from "@/lib/store";
import { publicView, sanitize, tokenOk, updateOnboarding } from "@/lib/onboarding";
import { notifySlack } from "@/lib/notify";
import { validateAll } from "@/lib/validation";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = new URL(req.url).searchParams.get("t");
  const o = await getOnboarding(id);
  if (!o || !tokenOk(o.token, t)) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  return NextResponse.json(publicView(o));
}

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const t = new URL(req.url).searchParams.get("t");
  const prev = await getOnboarding(id);
  if (!prev || !tokenOk(prev.token, t)) return NextResponse.json({ error: "Introuvable" }, { status: 404 });

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const data = sanitize(body);
  const errors = validateAll(data);
  if (Object.keys(errors).length) return NextResponse.json({ error: "Champs invalides", errors }, { status: 422 });

  const o = await updateOnboarding(prev, data);
  await saveOnboarding(o);
  await notifySlack(o, "update");
  return NextResponse.json({ id: o.id, token: o.token });
}
