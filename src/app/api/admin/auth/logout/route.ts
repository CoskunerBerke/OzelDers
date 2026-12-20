import { NextRequest } from "next/server";
import {
  getClearSessionCookieOptions,
  noStoreJson,
  SESSION_COOKIE_NAME,
  verifySameOrigin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return noStoreJson({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }

  const res = noStoreJson({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, "", getClearSessionCookieOptions());
  return res;
}
