import { NextRequest } from "next/server";
import {
  isSafeId,
  isTeacherAuthenticated,
  noStoreJson,
  verifySameOrigin,
} from "@/lib/auth";
import { deleteSubmission } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return noStoreJson({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  if (!verifySameOrigin(req)) {
    return noStoreJson({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }

  const { id } = await context.params;
  const trimmedId = typeof id === "string" ? id.trim() : "";
  if (!isSafeId(trimmedId)) {
    return noStoreJson({ error: "Geçersiz kayıt kimliği." }, { status: 400 });
  }

  try {
    const deleted = await deleteSubmission(trimmedId);
    if (!deleted) {
      return noStoreJson({ error: "Kayıt bulunamadı." }, { status: 404 });
    }
    return noStoreJson({ ok: true });
  } catch (err) {
    console.error("DELETE /api/admin/submissions/[id] error:", err);
    return noStoreJson({ error: "Kayıt silinemedi." }, { status: 500 });
  }
}
