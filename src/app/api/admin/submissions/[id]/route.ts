import { NextRequest, NextResponse } from "next/server";
import { isTeacherAuthenticated } from "@/lib/auth";
import { deleteSubmission } from "@/lib/storage";

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const deleted = await deleteSubmission(id);
  if (!deleted) {
    return NextResponse.json({ error: "Kayıt bulunamadı." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
