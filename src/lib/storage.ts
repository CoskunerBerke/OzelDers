import { Redis } from "@upstash/redis";
import { promises as fs } from "fs";
import path from "path";
import {
  HomeworkUnit,
  SiteSettings,
  StorageMode,
  StudentSubmission,
} from "./types";
import { DEFAULT_SETTINGS, DEMO_UNIT } from "./seed";

const KEYS = {
  initialized: "ozelders:v1:initialized",
  settings: "ozelders:v1:settings",
  units: "ozelders:v1:units",
  submissions: "ozelders:v1:submissions",
};

interface LocalStoreData {
  initialized: boolean;
  settings: SiteSettings;
  units: HomeworkUnit[];
  submissions: StudentSubmission[];
}

function getRedisCredentials(): { url: string; token: string } | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    process.env.STORAGE_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    process.env.STORAGE_REST_API_TOKEN ||
    "";

  if (url && token) {
    return { url, token };
  }
  return null;
}

let cachedRedis: Redis | null = null;

function getRedisClient(): Redis | null {
  if (cachedRedis) return cachedRedis;
  const creds = getRedisCredentials();
  if (!creds) return null;
  cachedRedis = new Redis({ url: creds.url, token: creds.token });
  return cachedRedis;
}

// Fallback in-memory store (used only if running on read-only serverless without Redis connected)
const globalMemory = globalThis as unknown as {
  __ozeldersMemoryStore?: LocalStoreData;
};

function getInitialStore(): LocalStoreData {
  return {
    initialized: true,
    settings: { ...DEFAULT_SETTINGS },
    units: [DEMO_UNIT],
    submissions: [],
  };
}

const LOCAL_FILE_PATH = path.join(process.cwd(), ".local-data", "store.json");

function canUseLocalFile(): boolean {
  return process.env.VERCEL !== "1";
}

export function getStorageMode(): StorageMode {
  if (getRedisCredentials()) return "upstash-redis";
  if (canUseLocalFile()) return "local-file";
  return "memory-ephemeral";
}

async function readLocalStore(): Promise<LocalStoreData> {
  if (!canUseLocalFile()) {
    if (!globalMemory.__ozeldersMemoryStore) {
      globalMemory.__ozeldersMemoryStore = getInitialStore();
    }
    return globalMemory.__ozeldersMemoryStore;
  }

  try {
    const raw = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as LocalStoreData;
    return {
      initialized: true,
      settings: parsed.settings ?? { ...DEFAULT_SETTINGS },
      units: Array.isArray(parsed.units) ? parsed.units : [DEMO_UNIT],
      submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
    };
  } catch {
    const initial = getInitialStore();
    await writeLocalStore(initial);
    return initial;
  }
}

async function writeLocalStore(data: LocalStoreData): Promise<void> {
  if (!canUseLocalFile()) {
    globalMemory.__ozeldersMemoryStore = data;
    return;
  }
  const dir = path.dirname(LOCAL_FILE_PATH);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(LOCAL_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
}

async function ensureRedisSeeded(redis: Redis): Promise<void> {
  const initialized = await redis.get<boolean>(KEYS.initialized);
  if (initialized) return;

  await Promise.all([
    redis.set(KEYS.settings, DEFAULT_SETTINGS),
    redis.set(KEYS.units, [DEMO_UNIT]),
    redis.set(KEYS.submissions, []),
    redis.set(KEYS.initialized, true),
  ]);
}

export async function getSettings(): Promise<SiteSettings> {
  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    const data = await redis.get<SiteSettings>(KEYS.settings);
    return data ?? { ...DEFAULT_SETTINGS };
  }
  const store = await readLocalStore();
  return store.settings;
}

export async function saveSettings(settings: SiteSettings): Promise<SiteSettings> {
  const clean: SiteSettings = {
    studentName: settings.studentName.trim() || "Bulut",
    teacherName: settings.teacherName.trim() || "Berke Hoca",
    gradeLabel: settings.gradeLabel.trim() || "5. Sınıf İngilizce",
    welcomeNote: settings.welcomeNote.trim() || DEFAULT_SETTINGS.welcomeNote,
  };

  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    await redis.set(KEYS.settings, clean);
    return clean;
  }
  const store = await readLocalStore();
  store.settings = clean;
  await writeLocalStore(store);
  return clean;
}

export async function getAllUnits(): Promise<HomeworkUnit[]> {
  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    const data = await redis.get<HomeworkUnit[]>(KEYS.units);
    return Array.isArray(data) ? data : [];
  }
  const store = await readLocalStore();
  return store.units;
}

export async function getPublishedUnits(): Promise<HomeworkUnit[]> {
  const units = await getAllUnits();
  return units.filter((u) => u.published);
}

export async function getUnitById(id: string): Promise<HomeworkUnit | null> {
  const units = await getAllUnits();
  return units.find((u) => u.id === id) ?? null;
}

export async function upsertUnit(unit: HomeworkUnit): Promise<HomeworkUnit> {
  const now = new Date().toISOString();
  const units = await getAllUnits();
  const existingIndex = units.findIndex((u) => u.id === unit.id);

  const normalized: HomeworkUnit = {
    ...unit,
    createdAt: existingIndex >= 0 ? units[existingIndex].createdAt : unit.createdAt || now,
    updatedAt: now,
  };

  let nextUnits: HomeworkUnit[];
  if (existingIndex >= 0) {
    nextUnits = units.map((u, idx) => (idx === existingIndex ? normalized : u));
  } else {
    nextUnits = [normalized, ...units];
  }

  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    await redis.set(KEYS.units, nextUnits);
    return normalized;
  }
  const store = await readLocalStore();
  store.units = nextUnits;
  await writeLocalStore(store);
  return normalized;
}

export async function deleteUnit(id: string): Promise<boolean> {
  const units = await getAllUnits();
  const nextUnits = units.filter((u) => u.id !== id);
  if (nextUnits.length === units.length) return false;

  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    await redis.set(KEYS.units, nextUnits);
    return true;
  }
  const store = await readLocalStore();
  store.units = nextUnits;
  await writeLocalStore(store);
  return true;
}

export async function getSubmissions(): Promise<StudentSubmission[]> {
  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    const data = await redis.get<StudentSubmission[]>(KEYS.submissions);
    return Array.isArray(data) ? data : [];
  }
  const store = await readLocalStore();
  return store.submissions;
}

export async function addSubmission(
  submission: StudentSubmission
): Promise<StudentSubmission> {
  const submissions = await getSubmissions();
  // Keep latest 100 submissions so Redis stays tiny and fast
  const next = [submission, ...submissions].slice(0, 100);

  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    await redis.set(KEYS.submissions, next);
    return submission;
  }
  const store = await readLocalStore();
  store.submissions = next;
  await writeLocalStore(store);
  return submission;
}

export async function deleteSubmission(id: string): Promise<boolean> {
  const submissions = await getSubmissions();
  const next = submissions.filter((s) => s.id !== id);
  if (next.length === submissions.length) return false;

  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSeeded(redis);
    await redis.set(KEYS.submissions, next);
    return true;
  }
  const store = await readLocalStore();
  store.submissions = next;
  await writeLocalStore(store);
  return true;
}
