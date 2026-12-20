import { NextRequest, NextResponse } from "next/server";
import { isTeacherAuthenticated } from "@/lib/auth";
import { saveSettings } from "@/lib/storage";
import { SiteSettings } from "@/lib/types";

export async function PUT(req: NextRequest) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<SiteSettings>;
    const saved = await saveSettings({
      studentName: String(body.studentName || ""),
      teacherName: String(body.teacherName || ""),
      gradeLabel: String(body.gradeLabel || ""),
      welcomeNote: String(body.welcomeNote || ""),
    });
    return NextResponse.json({ ok: true, settings: saved });
  } catch (err) {
    console.error("PUT /api/admin/settings error:", err);
    return NextResponse.json(
      { error: "Ayarlar kaydedilemedi." },
      { status: 500 }
    );
  }
}
