import crypto from "crypto";
import { Redis } from "@upstash/redis";
import { promises as fs } from "fs";
import path from "path";
import {
  FillBlankItem,
  GrammarSection,
  HomeworkUnit,
  MultipleChoiceItem,
  ReadingPassage,
  ReadingQuestionItem,
  ReadingTrueFalseItem,
  SiteSettings,
  StorageMode,
  StudentSubmission,
  SubmissionDetail,
  VocabItem,
} from "./types";
import { DEFAULT_SETTINGS } from "./seed";
import { CATALOG_UNITS } from "./catalog";

const KEYS = {
  initialized: "ozelders:v1:initialized",
  syncedCatalogIds: "ozelders:v1:syncedCatalogIds",
  settings: "ozelders:v1:settings",
  units: "ozelders:v1:units",
  submissions: "ozelders:v1:submissions",
  rateLimitPrefix: "ozelders:v1:rl:",
};

interface LocalStoreData {
  initialized: boolean;
  syncedCatalogIds: string[];
  settings: SiteSettings;
  units: HomeworkUnit[];
  submissions: StudentSubmission[];
}

export interface RateLimitResult {
  allowed: boolean;
  count: number;
  retryAfterSeconds: number;
}

function getRedisCredentials(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    process.env.STORAGE_REST_API_URL ||
    ""
  ).trim();
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    process.env.STORAGE_REST_API_TOKEN ||
    ""
  ).trim();

  if (url && token && (url.startsWith("https://") || url.startsWith("http://"))) {
    return { url, token };
  }
  return null;
}

let cachedRedis: Redis | null = null;
let cachedRedisKey = "";

function getRedisClient(): Redis | null {
  const creds = getRedisCredentials();
  if (!creds) {
    cachedRedis = null;
    cachedRedisKey = "";
    return null;
  }
  const sig = `${creds.url}::${creds.token.length}`;
  if (cachedRedis && cachedRedisKey === sig) {
    return cachedRedis;
  }
  cachedRedis = new Redis({ url: creds.url, token: creds.token });
  cachedRedisKey = sig;
  return cachedRedis;
}

const globalState = globalThis as unknown as {
  __ozeldersMemoryStore?: LocalStoreData;
  __ozeldersLocalLock?: Promise<void>;
  __ozeldersRedisSyncPromise?: Promise<void> | null;
  __ozeldersRateLimits?: Map<string, number[]>;
};

function cloneData<T>(value: T): T {
  return structuredClone(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asTrimmedString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}

function sanitizeStringArray(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const item of raw) {
    if (typeof item === "string") {
      const trimmed = item.trim();
      if (trimmed) result.push(trimmed);
    }
  }
  return result;
}

function sanitizeSettings(raw: unknown): SiteSettings {
  if (!isPlainObject(raw)) {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    studentName: asTrimmedString(raw.studentName) || DEFAULT_SETTINGS.studentName,
    teacherName: asTrimmedString(raw.teacherName) || DEFAULT_SETTINGS.teacherName,
    gradeLabel: asTrimmedString(raw.gradeLabel) || DEFAULT_SETTINGS.gradeLabel,
    welcomeNote: asTrimmedString(raw.welcomeNote) || DEFAULT_SETTINGS.welcomeNote,
  };
}

function sanitizeVocabList(raw: unknown): VocabItem[] {
  if (!Array.isArray(raw)) return [];
  const items: VocabItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) continue;
    const word = asTrimmedString(entry.word);
    const meaning = asTrimmedString(entry.meaning);
    if (!word && !meaning) continue;
    items.push({
      id: asTrimmedString(entry.id) || `v-${i + 1}`,
      word,
      meaning,
      example: asTrimmedString(entry.example),
      exampleTr: asTrimmedString(entry.exampleTr) || undefined,
      note: asTrimmedString(entry.note) || undefined,
    });
  }
  return items;
}

function sanitizeGrammarList(raw: unknown): GrammarSection[] {
  if (!Array.isArray(raw)) return [];
  const items: GrammarSection[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) continue;
    const title = asTrimmedString(entry.title);
    const summary = asTrimmedString(entry.summary);
    if (!title && !summary) continue;

    let table: GrammarSection["table"] | undefined;
    if (isPlainObject(entry.table) && Array.isArray(entry.table.headers)) {
      const headers = entry.table.headers.map((h) => asTrimmedString(h));
      const rows = Array.isArray(entry.table.rows)
        ? entry.table.rows
            .filter(Array.isArray)
            .map((r) => (r as unknown[]).map((c) => asTrimmedString(c)))
        : [];
      if (headers.length > 0) {
        table = { headers, rows };
      }
    }

    const examples = Array.isArray(entry.examples)
      ? entry.examples
          .filter(isPlainObject)
          .map((ex) => ({
            en: asTrimmedString(ex.en),
            tr: asTrimmedString(ex.tr),
          }))
          .filter((ex) => ex.en || ex.tr)
      : [];

    items.push({
      id: asTrimmedString(entry.id) || `g-${i + 1}`,
      title,
      summary,
      formula: asTrimmedString(entry.formula) || undefined,
      table,
      examples,
      tip: asTrimmedString(entry.tip) || undefined,
    });
  }
  return items;
}

function sanitizeFillBlanks(raw: unknown): FillBlankItem[] {
  if (!Array.isArray(raw)) return [];
  const items: FillBlankItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) continue;
    const sentence = asTrimmedString(entry.sentence);
    const answers = sanitizeStringArray(entry.answers);
    if (!sentence || answers.length === 0) continue;
    items.push({
      id: asTrimmedString(entry.id) || `fb-${i + 1}`,
      sentence,
      hint: asTrimmedString(entry.hint) || undefined,
      answers,
      explanation: asTrimmedString(entry.explanation) || undefined,
    });
  }
  return items;
}

function sanitizeMultipleChoice(raw: unknown): MultipleChoiceItem[] {
  if (!Array.isArray(raw)) return [];
  const items: MultipleChoiceItem[] = [];
  for (let i = 0; i < raw.length; i++) {
    const entry = raw[i];
    if (!isPlainObject(entry)) continue;
    const question = asTrimmedString(entry.question);
    const options = sanitizeStringArray(entry.options);
    if (!question || options.length < 2) continue;
    const rawIdx = typeof entry.correctIndex === "number" ? Math.trunc(entry.correctIndex) : 0;
    const correctIndex = rawIdx >= 0 && rawIdx < options.length ? rawIdx : 0;
    items.push({
      id: asTrimmedString(entry.id) || `mc-${i + 1}`,
      question,
      options,
      correctIndex,
      explanation: asTrimmedString(entry.explanation) || undefined,
    });
  }
  return items;
}

function sanitizeReading(raw: unknown): ReadingPassage | undefined {
  if (!isPlainObject(raw)) return undefined;
  const text = asTrimmedString(raw.text);
  if (!text) return undefined;

  const vocabularyHelp = Array.isArray(raw.vocabularyHelp)
    ? raw.vocabularyHelp
        .filter(isPlainObject)
        .map((v) => ({
          word: asTrimmedString(v.word),
          meaning: asTrimmedString(v.meaning),
        }))
        .filter((v) => v.word || v.meaning)
    : undefined;

  const trueFalse: ReadingTrueFalseItem[] = Array.isArray(raw.trueFalse)
    ? raw.trueFalse
        .filter(isPlainObject)
        .map((tf, idx) => ({
          id: asTrimmedString(tf.id) || `tf-${idx + 1}`,
          statement: asTrimmedString(tf.statement),
          answer: Boolean(tf.answer),
          explanation: asTrimmedString(tf.explanation) || undefined,
        }))
        .filter((tf) => tf.statement.length > 0)
    : [];

  const questions: ReadingQuestionItem[] = Array.isArray(raw.questions)
    ? raw.questions
        .filter(isPlainObject)
        .map((q, idx) => {
          const options = sanitizeStringArray(q.options);
          const hasMc = options.length >= 2 && typeof q.correctIndex === "number";
          const safeIdx = hasMc
            ? Math.max(0, Math.min(options.length - 1, Math.trunc(q.correctIndex as number)))
            : undefined;
          const acceptedKeywords = sanitizeStringArray(q.acceptedKeywords);
          return {
            id: asTrimmedString(q.id) || `rq-${idx + 1}`,
            question: asTrimmedString(q.question),
            options: hasMc ? options : undefined,
            correctIndex: hasMc ? safeIdx : undefined,
            sampleAnswer: asTrimmedString(q.sampleAnswer) || undefined,
            acceptedKeywords: acceptedKeywords.length > 0 ? acceptedKeywords : undefined,
          };
        })
        .filter((q) => q.question.length > 0)
    : [];

  return {
    id: asTrimmedString(raw.id) || "read-1",
    title: asTrimmedString(raw.title) || "Okuma Parçası",
    text,
    vocabularyHelp: vocabularyHelp && vocabularyHelp.length > 0 ? vocabularyHelp : undefined,
    trueFalse,
    questions,
  };
}

function sanitizeUnit(raw: unknown): HomeworkUnit | null {
  if (!isPlainObject(raw)) return null;
  const id = asTrimmedString(raw.id);
  const title = asTrimmedString(raw.title);
  if (!id || !title) return null;

  const now = new Date().toISOString();
  const wordBank = sanitizeStringArray(raw.wordBankForBlanks);

  return {
    id,
    title,
    subtitle: asTrimmedString(raw.subtitle),
    topicTag: asTrimmedString(raw.topicTag) || "Çalışma",
    language: raw.language === "tr" ? "tr" : raw.language === "en" ? "en" : undefined,
    published: Boolean(raw.published),
    createdAt: asTrimmedString(raw.createdAt) || now,
    updatedAt: asTrimmedString(raw.updatedAt) || now,
    dueDate: asTrimmedString(raw.dueDate) || undefined,
    teacherNote: asTrimmedString(raw.teacherNote) || undefined,
    vocabulary: sanitizeVocabList(raw.vocabulary),
    wordBankForBlanks: wordBank.length > 0 ? wordBank : undefined,
    grammar: sanitizeGrammarList(raw.grammar),
    fillBlanks: sanitizeFillBlanks(raw.fillBlanks),
    multipleChoice: sanitizeMultipleChoice(raw.multipleChoice),
    reading: sanitizeReading(raw.reading),
  };
}

function sanitizeUnits(raw: unknown): HomeworkUnit[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const units: HomeworkUnit[] = [];
  for (const item of raw) {
    const clean = sanitizeUnit(item);
    if (clean && !seen.has(clean.id)) {
      seen.add(clean.id);
      units.push(clean);
    }
  }
  return units;
}

function sanitizeSubmission(raw: unknown): StudentSubmission | null {
  if (!isPlainObject(raw)) return null;
  const id = asTrimmedString(raw.id);
  const unitId = asTrimmedString(raw.unitId);
  if (!id || !unitId) return null;

  const details: SubmissionDetail[] = Array.isArray(raw.details)
    ? raw.details
        .filter(isPlainObject)
        .slice(0, 200)
        .map((d) => ({
          section:
            d.section === "fillBlank" ||
            d.section === "multipleChoice" ||
            d.section === "readingTF" ||
            d.section === "readingQ"
              ? d.section
              : "fillBlank",
          questionId: asTrimmedString(d.questionId),
          prompt: asTrimmedString(d.prompt).slice(0, 300),
          studentAnswer: asTrimmedString(d.studentAnswer).slice(0, 300) || "(Boş)",
          correctAnswer: asTrimmedString(d.correctAnswer).slice(0, 300),
          isCorrect: Boolean(d.isCorrect),
        }))
    : [];

  const totalQuestions =
    typeof raw.totalQuestions === "number" && Number.isFinite(raw.totalQuestions)
      ? Math.max(0, Math.trunc(raw.totalQuestions))
      : details.length;
  const correctCount =
    typeof raw.correctCount === "number" && Number.isFinite(raw.correctCount)
      ? Math.max(0, Math.min(totalQuestions, Math.trunc(raw.correctCount)))
      : details.filter((d) => d.isCorrect).length;
  const scorePercent =
    typeof raw.scorePercent === "number" && Number.isFinite(raw.scorePercent)
      ? Math.max(0, Math.min(100, Math.round(raw.scorePercent)))
      : totalQuestions > 0
        ? Math.round((correctCount / totalQuestions) * 100)
        : 0;

  return {
    id,
    unitId,
    unitTitle: asTrimmedString(raw.unitTitle) || unitId,
    studentName: asTrimmedString(raw.studentName) || DEFAULT_SETTINGS.studentName,
    submittedAt: asTrimmedString(raw.submittedAt) || new Date().toISOString(),
    totalQuestions,
    correctCount,
    scorePercent,
    details,
  };
}

function sanitizeSubmissions(raw: unknown): StudentSubmission[] {
  if (!Array.isArray(raw)) return [];
  const results: StudentSubmission[] = [];
  for (const item of raw) {
    const clean = sanitizeSubmission(item);
    if (clean) results.push(clean);
  }
  return results;
}

function getInitialStore(): LocalStoreData {
  return {
    initialized: true,
    syncedCatalogIds: CATALOG_UNITS.map((u) => u.id),
    settings: { ...DEFAULT_SETTINGS },
    units: cloneData(CATALOG_UNITS),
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

function withLocalLock<T>(operation: () => Promise<T>): Promise<T> {
  const prev = globalState.__ozeldersLocalLock ?? Promise.resolve();
  let release: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  globalState.__ozeldersLocalLock = prev.then(() => next);

  return prev
    .then(operation)
    .finally(() => {
      release!();
    });
}

function mergeNewCatalogUnits(
  existingUnits: HomeworkUnit[],
  syncedIds: string[]
): { units: HomeworkUnit[]; syncedIds: string[]; changed: boolean } {
  const syncedSet = new Set(syncedIds);
  const existingIds = new Set(existingUnits.map((u) => u.id));
  const newlyAdded: HomeworkUnit[] = [];

  for (const catalogUnit of CATALOG_UNITS) {
    if (!syncedSet.has(catalogUnit.id)) {
      syncedSet.add(catalogUnit.id);
      if (!existingIds.has(catalogUnit.id)) {
        newlyAdded.push(cloneData(catalogUnit));
      }
    }
  }

  if (newlyAdded.length === 0 && syncedSet.size === syncedIds.length) {
    return { units: existingUnits, syncedIds, changed: false };
  }

  return {
    units: [...newlyAdded, ...existingUnits],
    syncedIds: Array.from(syncedSet),
    changed: true,
  };
}

async function writeLocalStoreUnlocked(data: LocalStoreData): Promise<void> {
  if (!canUseLocalFile()) {
    globalState.__ozeldersMemoryStore = cloneData(data);
    return;
  }
  const dir = path.dirname(LOCAL_FILE_PATH);
  await fs.mkdir(dir, { recursive: true });
  const payload = JSON.stringify(data, null, 2);
  const tmpPath = `${LOCAL_FILE_PATH}.${process.pid}.${crypto.randomBytes(6).toString("hex")}.tmp`;
  await fs.writeFile(tmpPath, payload, "utf-8");
  try {
    await fs.rename(tmpPath, LOCAL_FILE_PATH);
  } catch {
    // Fallback on Windows when destination file is briefly locked by AV/indexer
    try {
      await fs.writeFile(LOCAL_FILE_PATH, payload, "utf-8");
    } finally {
      await fs.unlink(tmpPath).catch(() => {});
    }
  }
}

async function readLocalStoreUnlocked(): Promise<LocalStoreData> {
  if (!canUseLocalFile()) {
    if (!globalState.__ozeldersMemoryStore) {
      globalState.__ozeldersMemoryStore = getInitialStore();
    } else {
      const merged = mergeNewCatalogUnits(
        globalState.__ozeldersMemoryStore.units,
        globalState.__ozeldersMemoryStore.syncedCatalogIds || []
      );
      if (merged.changed) {
        globalState.__ozeldersMemoryStore.units = merged.units;
        globalState.__ozeldersMemoryStore.syncedCatalogIds = merged.syncedIds;
      }
    }
    return cloneData(globalState.__ozeldersMemoryStore);
  }

  try {
    const raw = await fs.readFile(LOCAL_FILE_PATH, "utf-8");
    const parsed = JSON.parse(raw) as unknown;
    if (!isPlainObject(parsed)) {
      throw new Error("Local store root is not a JSON object");
    }

    const units = Array.isArray(parsed.units)
      ? sanitizeUnits(parsed.units)
      : cloneData(CATALOG_UNITS);
    const hasSyncedList = Array.isArray(parsed.syncedCatalogIds);
    const syncedIds = hasSyncedList
      ? sanitizeStringArray(parsed.syncedCatalogIds)
      : units.map((u) => u.id);

    const merged = mergeNewCatalogUnits(units, syncedIds);
    const data: LocalStoreData = {
      initialized: true,
      syncedCatalogIds: merged.syncedIds,
      settings: sanitizeSettings(parsed.settings),
      units: merged.units,
      submissions: sanitizeSubmissions(parsed.submissions),
    };
    if (merged.changed || !hasSyncedList) {
      await writeLocalStoreUnlocked(data);
    }
    return data;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException | null)?.code;
    if (code !== "ENOENT") {
      console.error("Local store read/parse failed; backing up and recovering:", err);
      const backupPath = `${LOCAL_FILE_PATH}.corrupt.${Date.now()}`;
      await fs.copyFile(LOCAL_FILE_PATH, backupPath).catch(() => {});
    }
    const initial = getInitialStore();
    await writeLocalStoreUnlocked(initial);
    return initial;
  }
}

async function runRedisSync(redis: Redis): Promise<void> {
  const initialized = await redis.get<unknown>(KEYS.initialized);
  if (!initialized) {
    // Use NX writes so concurrent cold starts can never clobber existing data
    await Promise.all([
      redis.set(KEYS.settings, DEFAULT_SETTINGS, { nx: true }),
      redis.set(KEYS.units, CATALOG_UNITS, { nx: true }),
      redis.set(
        KEYS.syncedCatalogIds,
        CATALOG_UNITS.map((u) => u.id),
        { nx: true }
      ),
      redis.set(KEYS.submissions, [], { nx: true }),
    ]);
    await redis.set(KEYS.initialized, true);
    return;
  }

  const rawSynced = await redis.get<unknown>(KEYS.syncedCatalogIds);
  const syncedIds = sanitizeStringArray(rawSynced);
  const hasUnseen = CATALOG_UNITS.some((u) => !syncedIds.includes(u.id));
  if (!hasUnseen) return;

  const rawExistingUnits = await redis.get<unknown>(KEYS.units);
  const existingUnits = sanitizeUnits(rawExistingUnits);

  // If KEYS.syncedCatalogIds didn't exist (legacy v1), preserve any deletions of older units
  // while still treating existing units as already synced.
  const baselineIds =
    rawSynced !== null
      ? syncedIds
      : Array.from(new Set([...existingUnits.map((u) => u.id)]));

  const merged = mergeNewCatalogUnits(existingUnits, baselineIds);

  if (merged.changed || rawSynced === null) {
    await Promise.all([
      redis.set(KEYS.units, merged.units),
      redis.set(KEYS.syncedCatalogIds, merged.syncedIds),
    ]);
  }
}

async function ensureRedisSynced(redis: Redis): Promise<void> {
  if (globalState.__ozeldersRedisSyncPromise) {
    return globalState.__ozeldersRedisSyncPromise;
  }
  const promise = runRedisSync(redis).finally(() => {
    if (globalState.__ozeldersRedisSyncPromise === promise) {
      globalState.__ozeldersRedisSyncPromise = null;
    }
  });
  globalState.__ozeldersRedisSyncPromise = promise;
  return promise;
}

export async function getSettings(): Promise<SiteSettings> {
  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSynced(redis);
    const data = await redis.get<unknown>(KEYS.settings);
    return sanitizeSettings(data);
  }
  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    return store.settings;
  });
}

export async function saveSettings(settings: SiteSettings): Promise<SiteSettings> {
  const clean = sanitizeSettings(settings);

  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSynced(redis);
    await redis.set(KEYS.settings, clean);
    return clean;
  }
  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    store.settings = clean;
    await writeLocalStoreUnlocked(store);
    return clean;
  });
}

export async function getAllUnits(): Promise<HomeworkUnit[]> {
  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSynced(redis);
    const data = await redis.get<unknown>(KEYS.units);
    return sanitizeUnits(data);
  }
  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    return store.units;
  });
}

export async function getPublishedUnits(): Promise<HomeworkUnit[]> {
  const units = await getAllUnits();
  return units.filter((u) => u.published === true);
}

export async function getUnitById(id: string): Promise<HomeworkUnit | null> {
  const units = await getAllUnits();
  return units.find((u) => u.id === id) ?? null;
}

export async function upsertUnit(unit: HomeworkUnit): Promise<HomeworkUnit> {
  const now = new Date().toISOString();
  const redis = getRedisClient();

  if (redis) {
    await ensureRedisSynced(redis);
    const rawUnits = await redis.get<unknown>(KEYS.units);
    const units = sanitizeUnits(rawUnits);
    const existingIndex = units.findIndex((u) => u.id === unit.id);

    const normalized: HomeworkUnit = {
      ...unit,
      createdAt:
        existingIndex >= 0 ? units[existingIndex].createdAt : unit.createdAt || now,
      updatedAt: now,
    };

    const nextUnits =
      existingIndex >= 0
        ? units.map((u, idx) => (idx === existingIndex ? normalized : u))
        : [normalized, ...units];

    await redis.set(KEYS.units, nextUnits);
    return normalized;
  }

  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    const existingIndex = store.units.findIndex((u) => u.id === unit.id);

    const normalized: HomeworkUnit = {
      ...unit,
      createdAt:
        existingIndex >= 0
          ? store.units[existingIndex].createdAt
          : unit.createdAt || now,
      updatedAt: now,
    };

    store.units =
      existingIndex >= 0
        ? store.units.map((u, idx) => (idx === existingIndex ? normalized : u))
        : [normalized, ...store.units];

    await writeLocalStoreUnlocked(store);
    return normalized;
  });
}

export async function deleteUnit(id: string): Promise<boolean> {
  const redis = getRedisClient();

  if (redis) {
    await ensureRedisSynced(redis);
    const [rawUnits, rawSynced] = await Promise.all([
      redis.get<unknown>(KEYS.units),
      redis.get<unknown>(KEYS.syncedCatalogIds),
    ]);
    const units = sanitizeUnits(rawUnits);
    const nextUnits = units.filter((u) => u.id !== id);
    if (nextUnits.length === units.length) return false;

    // Permanently record deleted ID in syncedCatalogIds so catalog sync can never resurrect it
    const syncedSet = new Set(sanitizeStringArray(rawSynced));
    syncedSet.add(id);

    await Promise.all([
      redis.set(KEYS.units, nextUnits),
      redis.set(KEYS.syncedCatalogIds, Array.from(syncedSet)),
    ]);
    return true;
  }

  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    const nextUnits = store.units.filter((u) => u.id !== id);
    if (nextUnits.length === store.units.length) return false;

    const syncedSet = new Set(store.syncedCatalogIds);
    syncedSet.add(id);
    store.units = nextUnits;
    store.syncedCatalogIds = Array.from(syncedSet);
    await writeLocalStoreUnlocked(store);
    return true;
  });
}

export async function getSubmissions(): Promise<StudentSubmission[]> {
  const redis = getRedisClient();
  if (redis) {
    await ensureRedisSynced(redis);
    const data = await redis.get<unknown>(KEYS.submissions);
    return sanitizeSubmissions(data);
  }
  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    return store.submissions;
  });
}

export async function addSubmission(
  submission: StudentSubmission
): Promise<StudentSubmission> {
  const redis = getRedisClient();

  if (redis) {
    await ensureRedisSynced(redis);
    const rawSubs = await redis.get<unknown>(KEYS.submissions);
    const submissions = sanitizeSubmissions(rawSubs);
    const next = [submission, ...submissions].slice(0, 100);
    await redis.set(KEYS.submissions, next);
    return submission;
  }

  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    store.submissions = [submission, ...store.submissions].slice(0, 100);
    await writeLocalStoreUnlocked(store);
    return submission;
  });
}

export async function deleteSubmission(id: string): Promise<boolean> {
  const redis = getRedisClient();

  if (redis) {
    await ensureRedisSynced(redis);
    const rawSubs = await redis.get<unknown>(KEYS.submissions);
    const submissions = sanitizeSubmissions(rawSubs);
    const next = submissions.filter((s) => s.id !== id);
    if (next.length === submissions.length) return false;
    await redis.set(KEYS.submissions, next);
    return true;
  }

  return withLocalLock(async () => {
    const store = await readLocalStoreUnlocked();
    const next = store.submissions.filter((s) => s.id !== id);
    if (next.length === store.submissions.length) return false;
    store.submissions = next;
    await writeLocalStoreUnlocked(store);
    return true;
  });
}

// ---------------------------------------------------------------------------
// Sliding-window rate limiter (Upstash Redis with bounded in-memory fallback)
// ---------------------------------------------------------------------------

const MAX_MEMORY_RL_BUCKETS = 2000;

function getMemoryRateLimitMap(): Map<string, number[]> {
  if (!globalState.__ozeldersRateLimits) {
    globalState.__ozeldersRateLimits = new Map<string, number[]>();
  }
  return globalState.__ozeldersRateLimits;
}

function pruneMemoryBucket(
  map: Map<string, number[]>,
  bucket: string,
  cutoff: number
): number[] {
  const existing = map.get(bucket);
  if (!existing || existing.length === 0) return [];
  const active = existing.filter((ts) => ts > cutoff);
  if (active.length === 0) {
    map.delete(bucket);
  } else if (active.length !== existing.length) {
    map.set(bucket, active);
  }
  return active;
}

function trimMemoryMapIfNeeded(map: Map<string, number[]>, now: number): void {
  if (map.size <= MAX_MEMORY_RL_BUCKETS) return;
  // Drop entries with no recent hits in the last 30 minutes first
  const staleCutoff = now - 30 * 60 * 1000;
  for (const [key, timestamps] of map.entries()) {
    const last = timestamps[timestamps.length - 1] ?? 0;
    if (last <= staleCutoff) {
      map.delete(key);
    }
    if (map.size <= MAX_MEMORY_RL_BUCKETS) return;
  }
  // Still over cap: evict oldest inserted keys
  const excess = map.size - MAX_MEMORY_RL_BUCKETS;
  let removed = 0;
  for (const key of map.keys()) {
    map.delete(key);
    removed++;
    if (removed >= excess) break;
  }
}

function computeRetryAfter(
  oldestTimestamp: number | undefined,
  windowMs: number,
  now: number
): number {
  const base =
    typeof oldestTimestamp === "number" && Number.isFinite(oldestTimestamp)
      ? oldestTimestamp
      : now;
  return Math.max(1, Math.ceil((base + windowMs - now) / 1000));
}

export async function checkRateLimit(
  bucket: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const cutoff = now - windowMs;
  const redis = getRedisClient();

  if (redis) {
    try {
      const key = `${KEYS.rateLimitPrefix}${bucket}`;
      const pipe = redis.pipeline();
      pipe.zremrangebyscore(key, 0, cutoff);
      pipe.zcard(key);
      pipe.zrange(key, 0, 0, { withScores: true });
      const results = await pipe.exec<[number, number, unknown[]]>();
      const count = typeof results[1] === "number" ? results[1] : 0;
      const oldestArr = results[2];
      const oldestScore =
        Array.isArray(oldestArr) && oldestArr.length >= 2
          ? Number(oldestArr[1])
          : undefined;
      const allowed = count < limit;
      return {
        allowed,
        count,
        retryAfterSeconds: allowed ? 0 : computeRetryAfter(oldestScore, windowMs, now),
      };
    } catch (err) {
      console.error("Redis checkRateLimit fallback to memory:", err);
    }
  }

  const map = getMemoryRateLimitMap();
  const active = pruneMemoryBucket(map, bucket, cutoff);
  const count = active.length;
  const allowed = count < limit;
  return {
    allowed,
    count,
    retryAfterSeconds: allowed ? 0 : computeRetryAfter(active[0], windowMs, now),
  };
}

export async function recordRateLimitHit(
  bucket: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const cutoff = now - windowMs;
  const redis = getRedisClient();

  if (redis) {
    try {
      const key = `${KEYS.rateLimitPrefix}${bucket}`;
      const member = `${now}-${crypto.randomBytes(6).toString("hex")}`;
      const pipe = redis.pipeline();
      pipe.zremrangebyscore(key, 0, cutoff);
      pipe.zadd(key, { score: now, member });
      pipe.zcard(key);
      pipe.zrange(key, 0, 0, { withScores: true });
      pipe.expire(key, windowSeconds + 60);
      const results = await pipe.exec<[number, number, number, unknown[], number]>();
      const count = typeof results[2] === "number" ? results[2] : 1;
      const oldestArr = results[3];
      const oldestScore =
        Array.isArray(oldestArr) && oldestArr.length >= 2
          ? Number(oldestArr[1])
          : now;
      const allowed = count < limit;
      return {
        allowed,
        count,
        retryAfterSeconds: allowed ? 0 : computeRetryAfter(oldestScore, windowMs, now),
      };
    } catch (err) {
      console.error("Redis recordRateLimitHit fallback to memory:", err);
    }
  }

  const map = getMemoryRateLimitMap();
  const active = pruneMemoryBucket(map, bucket, cutoff);
  active.push(now);
  map.set(bucket, active);
  trimMemoryMapIfNeeded(map, now);

  const count = active.length;
  const allowed = count < limit;
  return {
    allowed,
    count,
    retryAfterSeconds: allowed ? 0 : computeRetryAfter(active[0], windowMs, now),
  };
}

export async function clearRateLimit(bucket: string): Promise<void> {
  const redis = getRedisClient();
  if (redis) {
    try {
      await redis.del(`${KEYS.rateLimitPrefix}${bucket}`);
    } catch (err) {
      console.error("Redis clearRateLimit failed:", err);
    }
  }
  const map = getMemoryRateLimitMap();
  map.delete(bucket);
}
