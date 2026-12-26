import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  formatRetryWaitTr,
  getClientIpHash,
  isSafeId,
  readJsonBody,
  verifySameOrigin,
} from "@/lib/auth";
import {
  checkBlankAnswer,
  checkShortTextAnswer,
  countBlanks,
  formatPrimaryAnswer,
  normalizeAnswer,
} from "@/lib/grading";
import {
  addSubmission,
  checkRateLimit,
  getSettings,
  getUnitById,
  recordRateLimitHit,
} from "@/lib/storage";
import { HomeworkUnit, StudentSubmission, SubmissionDetail } from "@/lib/types";

export const dynamic = "force-dynamic";

const MAX_SUBMISSION_BODY_BYTES = 128_000;
const SUBMISSION_MAX_PER_WINDOW = 20;
const SUBMISSION_WINDOW_SECONDS = 10 * 60; // 10 minutes

const EMPTY_LABEL = "(Boş)";

function jsonNoStore(body: unknown, init?: ResponseInit): NextResponse {
  const headers = new Headers(init?.headers);
  headers.set("Cache-Control", "no-store, no-cache, must-revalidate");
  headers.set("Pragma", "no-cache");
  return NextResponse.json(body, { ...init, headers });
}

function cleanStudentAnswer(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim().slice(0, 300);
  if (!trimmed || trimmed === EMPTY_LABEL) return "";
  return trimmed;
}

function parseTrueFalseAnswer(answer: string): boolean | undefined {
  if (!answer) return undefined;
  const norm = normalizeAnswer(answer)
    .replace(/ğ/g, "g")
    .replace(/ş/g, "s");
  if (norm === "dogru true" || norm === "true" || norm === "dogru") {
    return true;
  }
  if (norm === "yanlis false" || norm === "false" || norm === "yanlis") {
    return false;
  }
  return undefined;
}

/**
 * Authoritatively grades student-submitted answers against the canonical stored HomeworkUnit.
 * Never trusts client-supplied isCorrect, correctAnswer, prompt, or question counts.
 */
function gradeUnitOnServer(
  unit: HomeworkUnit,
  submittedMap: Map<string, string>
): SubmissionDetail[] {
  const details: SubmissionDetail[] = [];

  // 1. Fill in the blanks
  for (const item of unit.fillBlanks) {
    const rawStudent = submittedMap.get(`fillBlank::${item.id}`) ?? "";
    const blanks = countBlanks(item.sentence);
    const correctParts = Array.from({ length: blanks }, (_, i) =>
      formatPrimaryAnswer(item.answers[i] || item.answers[0] || "")
    );

    let isCorrect = false;
    if (blanks <= 1) {
      isCorrect = checkBlankAnswer(rawStudent, item.answers[0] || "");
    } else if (rawStudent) {
      const parts = rawStudent.split(" / ").map((p) => p.trim());
      isCorrect =
        parts.length === blanks &&
        Array.from({ length: blanks }, (_, i) =>
          checkBlankAnswer(parts[i] || "", item.answers[i] || item.answers[0] || "")
        ).every(Boolean);
    }

    details.push({
      section: "fillBlank",
      questionId: item.id,
      prompt: item.sentence.slice(0, 300),
      studentAnswer: rawStudent || EMPTY_LABEL,
      correctAnswer: correctParts.join(" / ").slice(0, 300),
      isCorrect,
    });
  }

  // 2. Multiple choice
  for (const item of unit.multipleChoice) {
    const rawStudent = submittedMap.get(`multipleChoice::${item.id}`) ?? "";
    const correctAnswer = item.options[item.correctIndex] || "";
    const isCorrect =
      rawStudent.length > 0 &&
      correctAnswer.length > 0 &&
      rawStudent === correctAnswer;

    details.push({
      section: "multipleChoice",
      questionId: item.id,
      prompt: item.question.slice(0, 300),
      studentAnswer: rawStudent || EMPTY_LABEL,
      correctAnswer: correctAnswer.slice(0, 300),
      isCorrect,
    });
  }

  // 3. Reading True/False & Comprehension Questions
  if (unit.reading) {
    for (const tf of unit.reading.trueFalse) {
      const rawStudent = submittedMap.get(`readingTF::${tf.id}`) ?? "";
      const parsedBool = parseTrueFalseAnswer(rawStudent);
      const isTr = unit.language === "tr";
      const correctAnswer = tf.answer
        ? isTr
          ? "Doğru"
          : "Doğru (True)"
        : isTr
          ? "Yanlış"
          : "Yanlış (False)";
      const isCorrect = parsedBool !== undefined && parsedBool === tf.answer;

      details.push({
        section: "readingTF",
        questionId: tf.id,
        prompt: tf.statement.slice(0, 300),
        studentAnswer: rawStudent || EMPTY_LABEL,
        correctAnswer,
        isCorrect,
      });
    }

    for (const q of unit.reading.questions) {
      const rawStudent = submittedMap.get(`readingQ::${q.id}`) ?? "";
      if (q.options && q.options.length > 0 && typeof q.correctIndex === "number") {
        const correctText = q.options[q.correctIndex] || "";
        const isCorrect =
          rawStudent.length > 0 &&
          correctText.length > 0 &&
          rawStudent === correctText;

        details.push({
          section: "readingQ",
          questionId: q.id,
          prompt: q.question.slice(0, 300),
          studentAnswer: rawStudent || EMPTY_LABEL,
          correctAnswer: correctText.slice(0, 300),
          isCorrect,
        });
      } else {
        const isCorrect = checkShortTextAnswer(
          rawStudent,
          q.sampleAnswer,
          q.acceptedKeywords
        );
        const correctAnswer = q.sampleAnswer || (q.acceptedKeywords?.[0] ?? "");

        details.push({
          section: "readingQ",
          questionId: q.id,
          prompt: q.question.slice(0, 300),
          studentAnswer: rawStudent || EMPTY_LABEL,
          correctAnswer: correctAnswer.slice(0, 300),
          isCorrect,
        });
      }
    }
  }

  return details;
}

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return jsonNoStore({ error: "Geçersiz istek kaynağı." }, { status: 403 });
  }

  const bucket = `sub:${getClientIpHash(req)}`;
  const rateCheck = await checkRateLimit(
    bucket,
    SUBMISSION_MAX_PER_WINDOW,
    SUBMISSION_WINDOW_SECONDS
  );
  if (!rateCheck.allowed) {
    return jsonNoStore(
      {
        error: `Çok sık sonuç gönderildi. Lütfen ${formatRetryWaitTr(
          rateCheck.retryAfterSeconds
        )} sonra tekrar dene.`,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateCheck.retryAfterSeconds) },
      }
    );
  }

  const parsed = await readJsonBody(req, MAX_SUBMISSION_BODY_BYTES);
  if (!parsed.ok) {
    return jsonNoStore({ error: parsed.error }, { status: parsed.status });
  }

  const rawUnitId = parsed.data.unitId;
  const unitId = typeof rawUnitId === "string" ? rawUnitId.trim() : "";
  if (!unitId) {
    return jsonNoStore({ error: "Ünite bilgisi eksik." }, { status: 400 });
  }
  if (!isSafeId(unitId)) {
    return jsonNoStore({ error: "Geçersiz ünite kimliği." }, { status: 400 });
  }

  const rawDetails = parsed.data.details;
  if (!Array.isArray(rawDetails)) {
    return jsonNoStore({ error: "Cevap listesi geçersiz." }, { status: 400 });
  }
  if (rawDetails.length > 200) {
    return jsonNoStore({ error: "Cevap listesi çok uzun." }, { status: 400 });
  }

  try {
    const [unit, settings] = await Promise.all([
      getUnitById(unitId),
      getSettings(),
    ]);

    if (!unit || !unit.published) {
      return jsonNoStore({ error: "Ünite bulunamadı." }, { status: 404 });
    }

    // Build deduplicated map of student answers by canonical section + questionId
    const submittedMap = new Map<string, string>();
    for (const item of rawDetails) {
      if (typeof item !== "object" || item === null || Array.isArray(item)) {
        continue;
      }
      const d = item as Record<string, unknown>;
      const section = d.section;
      if (
        section !== "fillBlank" &&
        section !== "multipleChoice" &&
        section !== "readingTF" &&
        section !== "readingQ"
      ) {
        continue;
      }
      const questionId =
        typeof d.questionId === "string" ? d.questionId.trim() : "";
      if (!questionId || questionId.length > 120) continue;

      const key = `${section}::${questionId}`;
      if (!submittedMap.has(key)) {
        submittedMap.set(key, cleanStudentAnswer(d.studentAnswer));
      }
    }

    const details = gradeUnitOnServer(unit, submittedMap);
    const totalQuestions = details.length;
    if (totalQuestions === 0) {
      return jsonNoStore(
        { error: "Bu ünitede değerlendirilecek soru bulunmuyor." },
        { status: 400 }
      );
    }

    await recordRateLimitHit(
      bucket,
      SUBMISSION_MAX_PER_WINDOW,
      SUBMISSION_WINDOW_SECONDS
    );

    const correctCount = details.filter((d) => d.isCorrect).length;
    const scorePercent = Math.round((correctCount / totalQuestions) * 100);

    const submission: StudentSubmission = {
      id: `sub-${Date.now().toString(36)}-${crypto.randomBytes(6).toString("hex")}`,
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
    return jsonNoStore({ ok: true, submission });
  } catch (err) {
    console.error("POST /api/student/submissions error:", err);
    return jsonNoStore(
      { error: "Sonuç kaydedilirken hata oluştu." },
      { status: 500 }
    );
  }
}
