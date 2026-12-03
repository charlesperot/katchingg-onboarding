import { NextResponse } from "next/server";
import { createOnboarding, sanitize } from "@/lib/onboarding";
import { saveOnboarding } from "@/lib/store";
import { notifySlack } from "@/lib/notify";
import { validateAll } from "@/lib/validation";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Requête invalide" }, { status: 400 });
  const data = sanitize(body);
  const errors = validateAll(data);
  if (Object.keys(errors).length) return NextResponse.json({ error: "Champs invalides", errors }, { status: 422 });

  const o = await createOnboarding(data);
  await saveOnboarding(o);
  await notifySlack(o, "new");
  return NextResponse.json({ id: o.id, token: o.token });
}
