import { NextRequest, NextResponse } from "next/server";
import { isTeacherAuthenticated } from "@/lib/auth";
import { upsertUnit } from "@/lib/storage";
import { HomeworkUnit } from "@/lib/types";

export async function POST(req: NextRequest) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as HomeworkUnit;
    if (!body || !body.title?.trim()) {
      return NextResponse.json(
        { error: "Ünite başlığı boş olamaz." },
        { status: 400 }
      );
    }

    const id =
      body.id?.trim() ||
      `unit-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

    const unit: HomeworkUnit = {
      id,
      title: body.title.trim(),
      subtitle: (body.subtitle || "").trim(),
      topicTag: (body.topicTag || "Çalışma").trim(),
      published: Boolean(body.published),
      createdAt: body.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      dueDate: body.dueDate?.trim() || undefined,
      teacherNote: body.teacherNote?.trim() || undefined,
      vocabulary: Array.isArray(body.vocabulary) ? body.vocabulary : [],
      wordBankForBlanks: Array.isArray(body.wordBankForBlanks)
        ? body.wordBankForBlanks.filter(Boolean)
        : undefined,
      grammar: Array.isArray(body.grammar) ? body.grammar : [],
      fillBlanks: Array.isArray(body.fillBlanks) ? body.fillBlanks : [],
      multipleChoice: Array.isArray(body.multipleChoice) ? body.multipleChoice : [],
      reading: body.reading && body.reading.text?.trim() ? body.reading : undefined,
    };

    const saved = await upsertUnit(unit);
    return NextResponse.json({ ok: true, unit: saved });
  } catch (err) {
    console.error("POST /api/admin/units error:", err);
    return NextResponse.json(
      { error: "Ödev kaydedilirken hata oluştu." },
      { status: 500 }
    );
  }
}
