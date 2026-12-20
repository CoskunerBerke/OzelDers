import { NextRequest } from "next/server";
import {
  createSessionToken,
  formatRetryWaitTr,
  getClientIpHash,
  getSessionCookieOptions,
  noStoreJson,
  readJsonBody,
  SESSION_COOKIE_NAME,
  verifyPassword,
  verifySameOrigin,
} from "@/lib/auth";
import {
  checkRateLimit,
  clearRateLimit,
  recordRateLimitHit,
} from "@/lib/storage";

export const dynamic = "force-dynamic";

const LOGIN_MAX_FAILURES = 5;
const LOGIN_WINDOW_SECONDS = 15 * 60; // 15 minutes
const MAX_LOGIN_BODY_BYTES = 4_096;

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return noStoreJson({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }

  const bucket = `login:${getClientIpHash(req)}`;
  const preCheck = await checkRateLimit(
    bucket,
    LOGIN_MAX_FAILURES,
    LOGIN_WINDOW_SECONDS
  );
  if (!preCheck.allowed) {
    return noStoreJson(
      {
        error: `Çok fazla hatalı giriş denemesi yapıldı. Lütfen ${formatRetryWaitTr(
          preCheck.retryAfterSeconds
        )} sonra tekrar dene.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(preCheck.retryAfterSeconds) },
      }
    );
  }

  const parsed = await readJsonBody(req, MAX_LOGIN_BODY_BYTES);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }

  const password = parsed.data.password;
  if (typeof password !== "string" || !password.trim()) {
    return noStoreJson({ error: "Lütfen şifreni gir." }, { status: 400 });
  }

  if (!verifyPassword(password)) {
    const hit = await recordRateLimitHit(
      bucket,
      LOGIN_MAX_FAILURES,
      LOGIN_WINDOW_SECONDS
    );
    if (!hit.allowed) {
      return noStoreJson(
        {
          error: `Çok fazla hatalı giriş denemesi yapıldı. Lütfen ${formatRetryWaitTr(
            hit.retryAfterSeconds
          )} sonra tekrar dene.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(hit.retryAfterSeconds) },
        }
      );
    }

    return noStoreJson(
      { error: "Şifre hatalı. Tekrar dene." },
      { status: 401 }
    );
  }

  await clearRateLimit(bucket);
  const token = createSessionToken();
  const res = noStoreJson({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
  return res;
}
