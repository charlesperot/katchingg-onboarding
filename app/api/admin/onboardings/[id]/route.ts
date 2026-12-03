import { NextResponse } from "next/server";
import { deleteOnboarding, getOnboarding, saveOnboarding } from "@/lib/store";
import type { TaskKey, TaskStatus } from "@/lib/types";

const TASKS: TaskKey[] = ["billing", "shopify", "googleAds", "roas", "creatives"];
const STATUSES: TaskStatus[] = ["todo", "in_progress", "done", "error", "waiting_client"];

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const o = await getOnboarding(id);
  if (!o) return NextResponse.json({ error: "Introuvable" }, { status: 404 });
  const body = (await req.json().catch(() => ({}))) as {
    task?: string;
    status?: string;
    internalNotes?: string;
  };
  if (body.task && body.status) {
    if (!TASKS.includes(body.task as TaskKey) || !STATUSES.includes(body.status as TaskStatus))
      return NextResponse.json({ error: "Valeur invalide" }, { status: 400 });
    o.tasks[body.task as TaskKey] = body.status as TaskStatus;
  }
  if (typeof body.internalNotes === "string") o.internalNotes = body.internalNotes.slice(0, 5000);
  o.updatedAt = new Date().toISOString();
  await saveOnboarding(o);
  return NextResponse.json({ ok: true, tasks: o.tasks });
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await deleteOnboarding(id);
  return NextResponse.json({ ok: true });
}
