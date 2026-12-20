import { NextRequest, NextResponse } from "next/server";
import { isTeacherAuthenticated } from "@/lib/auth";
import { generateHomeworkWithGemini, GenerateHomeworkInput } from "@/lib/gemini";

export async function POST(req: NextRequest) {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Partial<GenerateHomeworkInput>;
    const topic = String(body.topic || "").trim();
    const wordsRaw = String(body.wordsRaw || "").trim();

    if (!topic && !wordsRaw) {
      return NextResponse.json(
        { error: "Lütfen en az bir konu adı veya kelime listesi gir." },
        { status: 400 }
      );
    }

    const input: GenerateHomeworkInput = {
      mode:
        body.mode === "vocabulary" || body.mode === "grammar" || body.mode === "mixed"
          ? body.mode
          : wordsRaw && topic
            ? "mixed"
            : wordsRaw
              ? "vocabulary"
              : "grammar",
      gradeLevel: String(body.gradeLevel || "5. Sınıf İngilizce").trim(),
      topic,
      wordsRaw,
      customInstructions: body.customInstructions
        ? String(body.customInstructions).trim()
        : undefined,
      includeGrammar: body.includeGrammar !== false,
      includeFillBlanks: body.includeFillBlanks !== false,
      includeMultipleChoice: body.includeMultipleChoice !== false,
      includeReading: body.includeReading !== false,
    };

    const draft = await generateHomeworkWithGemini(input);
    return NextResponse.json({ ok: true, unit: draft });
  } catch (err) {
    console.error("POST /api/admin/generate error:", err);
    const message =
      err instanceof Error ? err.message : "Ödev taslağı üretilemedi.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
