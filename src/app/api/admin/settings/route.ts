import { NextRequest } from "next/server";
import {
  isTeacherAuthenticated,
  noStoreJson,
  readJsonBody,
  verifySameOrigin,
} from "@/lib/auth";
import { saveSettings } from "@/lib/storage";

export const dynamic = "force-dynamic";

const MAX_SETTINGS_BODY_BYTES = 16_384;

function readOptionalBoundedString(
  obj: Record<string, unknown>,
  key: string,
  label: string,
  maxLen: number
): { ok: true; value: string } | { ok: false; error: string } {
  const raw = obj[key];
  if (raw === undefined || raw === null) {
    return { ok: true, value: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: `${label} alanı metin olmalıdır.` };
  }
  const trimmed = raw.trim();
  if (trimmed.length > maxLen) {
    return {
      ok: false,
      error: `${label} en fazla ${maxLen} karakter olabilir.`,
    };
  }
  return { ok: true, value: trimmed };
}

export async function PUT(req: NextRequest) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return noStoreJson({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!verifySameOrigin(req)) {
    return noStoreJson({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }

  const parsed = await readJsonBody(req, MAX_SETTINGS_BODY_BYTES);
  if (!parsed.ok) {
    return noStoreJson({ error: parsed.error }, { status: parsed.status });
  }

  const studentName = readOptionalBoundedString(
    parsed.data,
    "studentName",
    "Öğrenci adı",
    80
  );
  if (!studentName.ok) {
    return noStoreJson({ error: studentName.error }, { status: 400 });
  }

  const teacherName = readOptionalBoundedString(
    parsed.data,
    "teacherName",
    "Öğretmen adı",
    80
  );
  if (!teacherName.ok) {
    return noStoreJson({ error: teacherName.error }, { status: 400 });
  }

  const gradeLabel = readOptionalBoundedString(
    parsed.data,
    "gradeLabel",
    "Sınıf / ders etiketi",
    100
  );
  if (!gradeLabel.ok) {
    return noStoreJson({ error: gradeLabel.error }, { status: 400 });
  }

  const welcomeNote = readOptionalBoundedString(
    parsed.data,
    "welcomeNote",
    "Karşılama notu",
    1000
  );
  if (!welcomeNote.ok) {
    return noStoreJson({ error: welcomeNote.error }, { status: 400 });
  }

  try {
    const saved = await saveSettings({
      studentName: studentName.value,
      teacherName: teacherName.value,
      gradeLabel: gradeLabel.value,
      welcomeNote: welcomeNote.value,
    });
    return noStoreJson({ ok: true, settings: saved });
  } catch (err) {
    console.error("PUT /api/admin/settings error:", err);
    return noStoreJson(
      { error: "Ayarlar kaydedilemedi." },
      { status: 500 }
    );
  }
}
