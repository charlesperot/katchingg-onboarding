import "server-only";
import { promises as fs } from "fs";
import path from "path";
import type { Onboarding } from "./types";

/**
 * Stockage minimaliste :
 * - Upstash Redis (REST) si UPSTASH_REDIS_REST_URL / TOKEN sont définis (prod, Vercel)
 * - sinon un fichier JSON local (dev uniquement, non persistant sur Vercel)
 */
const REDIS_URL = process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;
const IDS_KEY = "onboarding:ids";
const key = (id: string) => `onboarding:${id}`;

async function redis<T = unknown>(command: (string | number)[]): Promise<T> {
  const res = await fetch(REDIS_URL!, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(command),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Redis error ${res.status}: ${await res.text()}`);
  const json = (await res.json()) as { result: T; error?: string };
  if (json.error) throw new Error(json.error);
  return json.result;
}

const FILE = path.join(process.cwd(), "data", "onboardings.json");

async function readFile(): Promise<Record<string, Onboarding>> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return {};
  }
}

async function writeFile(all: Record<string, Onboarding>) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(all, null, 2));
}

export async function saveOnboarding(o: Onboarding) {
  if (REDIS_URL && REDIS_TOKEN) {
    await redis(["SET", key(o.id), JSON.stringify(o)]);
    await redis(["SADD", IDS_KEY, o.id]);
    return;
  }
  const all = await readFile();
  all[o.id] = o;
  await writeFile(all);
}

export async function getOnboarding(id: string): Promise<Onboarding | null> {
  if (REDIS_URL && REDIS_TOKEN) {
    const raw = await redis<string | null>(["GET", key(id)]);
    return raw ? (JSON.parse(raw) as Onboarding) : null;
  }
  return (await readFile())[id] ?? null;
}

export async function listOnboardings(): Promise<Onboarding[]> {
  let items: Onboarding[];
  if (REDIS_URL && REDIS_TOKEN) {
    const ids = await redis<string[]>(["SMEMBERS", IDS_KEY]);
    if (!ids.length) return [];
    const raws = await redis<(string | null)[]>(["MGET", ...ids.map(key)]);
    items = raws.filter((r): r is string => !!r).map((r) => JSON.parse(r));
  } else {
    items = Object.values(await readFile());
  }
  return items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function deleteOnboarding(id: string) {
  if (REDIS_URL && REDIS_TOKEN) {
    await redis(["DEL", key(id)]);
    await redis(["SREM", IDS_KEY, id]);
    return;
  }
  const all = await readFile();
  delete all[id];
  await writeFile(all);
}
