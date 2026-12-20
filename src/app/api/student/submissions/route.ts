import { NextRequest, NextResponse } from "next/server";
import { addSubmission, getSettings, getUnitById } from "@/lib/storage";
import { StudentSubmission, SubmissionDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const unitId = String(body?.unitId || "").trim();
    if (!unitId) {
      return NextResponse.json({ error: "Ünite bilgisi eksik." }, { status: 400 });
    }

    const [unit, settings] = await Promise.all([
      getUnitById(unitId),
      getSettings(),
    ]);

    if (!unit || !unit.published) {
      return NextResponse.json({ error: "Ünite bulunamadı." }, { status: 404 });
    }

    const rawDetails = Array.isArray(body?.details) ? body.details : [];
    const details: SubmissionDetail[] = rawDetails
      .slice(0, 100)
      .map((d: Record<string, unknown>) => ({
        section:
          d.section === "fillBlank" ||
          d.section === "multipleChoice" ||
          d.section === "readingTF" ||
          d.section === "readingQ"
            ? d.section
            : "fillBlank",
        questionId: String(d.questionId || ""),
        prompt: String(d.prompt || "").slice(0, 300),
        studentAnswer: String(d.studentAnswer || "").slice(0, 300),
        correctAnswer: String(d.correctAnswer || "").slice(0, 300),
        isCorrect: Boolean(d.isCorrect),
      }));

    const totalQuestions = details.length;
    const correctCount = details.filter((d) => d.isCorrect).length;
    const scorePercent =
      totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

    const submission: StudentSubmission = {
      id: `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      unitId: unit.id,
      unitTitle: unit.title,
      studentName: settings.studentName,
      submittedAt: new Date().toISOString(),
      totalQuestions,
      correctCount,
      scorePercent,
      details,
    };

    await addSubmission(submission);
    return NextResponse.json({ ok: true, submission });
  } catch (err) {
    console.error("POST /api/student/submissions error:", err);
    return NextResponse.json(
      { error: "Sonuç kaydedilirken hata oluştu." },
      { status: 500 }
    );
  }
}
