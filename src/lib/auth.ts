import crypto from "crypto";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const SESSION_COOKIE_NAME = "ozelders_teacher_session";
const DEFAULT_ADMIN_PASSWORD = "berke2026";
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 14; // 14 days
const MAX_PASSWORD_LENGTH = 256;
const MAX_TOKEN_LENGTH = 256;

const COMPARE_KEY = crypto.randomBytes(32);

function getAdminPassword(): string {
  return process.env.ADMIN_PASSWORD?.trim() || DEFAULT_ADMIN_PASSWORD;
}

export function isUsingDefaultPassword(): boolean {
  return !process.env.ADMIN_PASSWORD?.trim();
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET?.trim() ||
    `ozelders-session-${getAdminPassword()}-v1`
  );
}

/**
 * Constant-time string comparison that does not leak input length.
 */
function safeEqual(a: string, b: string): boolean {
  const macA = crypto.createHmac("sha256", COMPARE_KEY).update(a, "utf8").digest();
  const macB = crypto.createHmac("sha256", COMPARE_KEY).update(b, "utf8").digest();
  return crypto.timingSafeEqual(macA, macB);
}

export function verifyPassword(input: unknown): boolean {
  if (typeof input !== "string") return false;
  if (input.length === 0 || input.length > MAX_PASSWORD_LENGTH) return false;
  const trimmed = input.trim();
  if (!trimmed) return false;
  return safeEqual(trimmed, getAdminPassword());
}

export function createSessionToken(): string {
  const exp = Date.now() + SESSION_MAX_AGE_SECONDS * 1000;
  const nonce = crypto.randomBytes(12).toString("hex");
  const payload = `teacher:${exp}:${nonce}`;
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: unknown): boolean {
  if (typeof token !== "string") return false;
  if (token.length === 0 || token.length > MAX_TOKEN_LENGTH) return false;

  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === token.length - 1) return false;

  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);

  if (!/^[0-9a-f]{64}$/.test(sig)) return false;

  // Support both current format ("teacher:<exp>:<nonce>") and legacy ("teacher:<exp>")
  const match = /^teacher:(\d{10,16})(?::([0-9a-f]{16,64}))?$/.exec(payload);
  if (!match) return false;

  const exp = Number(match[1]);
  const now = Date.now();
  const maxAllowedExp = now + (SESSION_MAX_AGE_SECONDS + 3600) * 1000;
  if (!Number.isSafeInteger(exp) || exp <= now || exp > maxAllowedExp) {
    return false;
  }

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("hex");

  return safeEqual(sig, expectedSig);
}

export async function isTeacherAuthenticated(): Promise<boolean> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function getClearSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  };
}

/**
 * Verifies same-origin CSRF protection for state-changing endpoints.
 * Rejects cross-site Fetch metadata and mismatched Origin/Referer hosts,
 * while allowing normal same-origin browser calls and headerless direct requests.
 */
export function verifySameOrigin(req: NextRequest): boolean {
  const secFetchSite = req.headers.get("sec-fetch-site")?.trim().toLowerCase();
  if (secFetchSite === "cross-site") {
    return false;
  }

  const allowedHosts = new Set<string>();
  const rawHosts = [
    req.headers.get("x-forwarded-host")?.split(",")[0],
    req.headers.get("host"),
    req.nextUrl.host,
  ];
  for (const h of rawHosts) {
    const clean = h?.trim().toLowerCase();
    if (clean) {
      allowedHosts.add(clean);
      allowedHosts.add(clean.replace(/:(80|443)$/, ""));
    }
  }

  if (allowedHosts.size === 0) {
    return false;
  }

  const origin = req.headers.get("origin")?.trim();
  if (origin !== undefined) {
    if (!origin || origin === "null") return false;
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return false;
      }
      return allowedHosts.has(parsed.host.toLowerCase());
    } catch {
      return false;
    }
  }

  const referer = req.headers.get("referer")?.trim();
  if (referer !== undefined && referer !== "") {
    try {
      const parsed = new URL(referer);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return false;
      }
      return allowedHosts.has(parsed.host.toLowerCase());
    } catch {
      return false;
    }
  }

  return true;
}

export function getClientIpHash(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = req.headers.get("x-real-ip")?.trim();
  const cfIp = req.headers.get("cf-connecting-ip")?.trim();
  const rawIp = (forwarded || realIp || cfIp || "unknown").slice(0, 128);
  return crypto.createHash("sha256").update(rawIp).digest("hex").slice(0, 24);
}

export type JsonBodyResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: number; error: string };

/**
 * Safely reads and parses a JSON object body with a hard byte size ceiling.
 */
export async function readJsonBody(
  req: NextRequest,
  maxBytes: number
): Promise<JsonBodyResult> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: "İstek boyutu çok büyük." };
    }
  }

  let text = "";
  try {
    if (req.body) {
      const reader = req.body.getReader();
      const chunks: Uint8Array[] = [];
      let totalBytes = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel().catch(() => {});
          return { ok: false, status: 413, error: "İstek boyutu çok büyük." };
        }
        chunks.push(value);
      }

      const combined = new Uint8Array(totalBytes);
      let offset = 0;
      for (const chunk of chunks) {
        combined.set(chunk, offset);
        offset += chunk.byteLength;
      }
      text = new TextDecoder("utf-8", { fatal: false }).decode(combined);
    } else {
      text = await req.text();
      if (Buffer.byteLength(text, "utf8") > maxBytes) {
        return { ok: false, status: 413, error: "İstek boyutu çok büyük." };
      }
    }
  } catch {
    return { ok: false, status: 400, error: "İstek gövdesi okunamadı." };
  }

  if (!text.trim()) {
    return { ok: false, status: 400, error: "Boş istek gönderildi." };
  }

  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return { ok: false, status: 400, error: "Geçersiz veri formatı." };
    }
    return { ok: true, data: parsed as Record<string, unknown> };
  } catch {
    return { ok: false, status: 400, error: "Geçersiz JSON formatı." };
  }
}

/**
 * Validates safe URL/storage IDs (prevents path traversal, slashes, control chars).
 */
export function isSafeId(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (value.length === 0 || value.length > 120) return false;
  if (value.includes("..")) return false;
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$/.test(value);
}

/**
 * Creates a JSON response with strict no-store caching headers for sensitive routes.
 */
export function noStoreJson(body: unknown, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate, private");
  headers.set("Pragma", "no-cache");
  headers.set("Vary", "Cookie");
  return NextResponse.json(body, { ...init, headers });
}

export function formatRetryWaitTr(seconds: number): string {
  const safe = Math.max(1, Math.ceil(seconds));
  if (safe < 60) {
    return `${safe} saniye`;
  }
  const minutes = Math.ceil(safe / 60);
  return `${minutes} dakika`;
}
