"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  Volume2,
  X,
} from "lucide-react";
import {
  HomeworkUnit,
  SiteSettings,
  SubmissionDetail,
} from "@/lib/types";
import {
  checkBlankAnswer,
  checkShortTextAnswer,
  countBlanks,
  formatPrimaryAnswer,
} from "@/lib/grading";
import { speakEnglish, stopSpeaking } from "@/lib/speech";

type SectionKey = "vocabulary" | "grammar" | "fillBlanks" | "multipleChoice" | "reading";

interface SavedProgress {
  fillAnswers: Record<string, string[]>;
  mcAnswers: Record<string, number>;
  tfAnswers: Record<string, boolean>;
  rqAnswers: Record<string, string>;
}

const EMPTY_PROGRESS: SavedProgress = {
  fillAnswers: {},
  mcAnswers: {},
  tfAnswers: {},
  rqAnswers: {},
};

export default function StudentUnitPlayer({
  unit,
  settings,
  isPreview = false,
}: {
  unit: HomeworkUnit;
  settings: SiteSettings;
  isPreview?: boolean;
}) {
  const sections = useMemo(() => {
    const list: { key: SectionKey; label: string }[] = [];
    if (unit.vocabulary.length > 0) list.push({ key: "vocabulary", label: "Kelimeler" });
    if (unit.grammar.length > 0) list.push({ key: "grammar", label: "Konu Özeti" });
    if (unit.fillBlanks.length > 0) list.push({ key: "fillBlanks", label: "Boşluk Doldurma" });
    if (unit.multipleChoice.length > 0) list.push({ key: "multipleChoice", label: "Test" });
    if (unit.reading) list.push({ key: "reading", label: "Okuma" });
    return list;
  }, [unit]);

  const [activeSection, setActiveSection] = useState<SectionKey>(
    sections[0]?.key || "vocabulary"
  );

  // Vocabulary self-quiz toggle
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Answers state
  const [progress, setProgress] = useState<SavedProgress>(EMPTY_PROGRESS);
  const [focusedBlank, setFocusedBlank] = useState<{ itemId: string; blankIdx: number } | null>(
    null
  );

  // Submission / Grading state
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [savedToTeacher, setSavedToTeacher] = useState(false);
  const [results, setResults] = useState<{
    total: number;
    correct: number;
    percent: number;
    details: SubmissionDetail[];
  } | null>(null);

  const storageKey = `ozelders_progress_${unit.id}`;

  // Load saved progress from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<SavedProgress>;
        setProgress({
          fillAnswers: parsed.fillAnswers || {},
          mcAnswers: parsed.mcAnswers || {},
          tfAnswers: parsed.tfAnswers || {},
          rqAnswers: parsed.rqAnswers || {},
        });
      }
    } catch {
      // ignore
    }
    return () => stopSpeaking();
  }, [storageKey]);

  // Persist progress locally on change
  useEffect(() => {
    if (isPreview) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(progress));
    } catch {
      // ignore
    }
  }, [progress, storageKey, isPreview]);

  // Count total gradable questions & answered questions
  const totalGradable = useMemo(() => {
    let total = 0;
    total += unit.fillBlanks.length;
    total += unit.multipleChoice.length;
    if (unit.reading) {
      total += unit.reading.trueFalse.length;
      total += unit.reading.questions.length;
    }
    return total;
  }, [unit]);

  const answeredCount = useMemo(() => {
    let count = 0;
    for (const item of unit.fillBlanks) {
      const vals = progress.fillAnswers[item.id] || [];
      const blanks = countBlanks(item.sentence);
      if (vals.length >= blanks && vals.slice(0, blanks).every((v) => v.trim().length > 0)) {
        count++;
      }
    }
    for (const item of unit.multipleChoice) {
      if (progress.mcAnswers[item.id] !== undefined) count++;
    }
    if (unit.reading) {
      for (const tf of unit.reading.trueFalse) {
        if (progress.tfAnswers[tf.id] !== undefined) count++;
      }
      for (const q of unit.reading.questions) {
        if ((progress.rqAnswers[q.id] || "").trim().length > 0) count++;
      }
    }
    return count;
  }, [unit, progress]);

  const progressPercent =
    totalGradable > 0 ? Math.round((answeredCount / totalGradable) * 100) : 0;

  const activeIdx = sections.findIndex((s) => s.key === activeSection);

  function goToSection(key: SectionKey) {
    stopSpeaking();
    setActiveSection(key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function updateFillBlank(itemId: string, blankIdx: number, value: string) {
    if (submitted) return;
    setProgress((prev) => {
      const existing = [...(prev.fillAnswers[itemId] || [])];
      existing[blankIdx] = value;
      return {
        ...prev,
        fillAnswers: { ...prev.fillAnswers, [itemId]: existing },
      };
    });
  }

  function handleWordChipTap(word: string) {
    if (submitted) return;
    // If user focused a specific blank, put the word there
    if (focusedBlank) {
      updateFillBlank(focusedBlank.itemId, focusedBlank.blankIdx, word);
      // Automatically move focus to the next empty blank
      const next = findNextEmptyBlank(focusedBlank.itemId, focusedBlank.blankIdx);
      setFocusedBlank(next);
      return;
    }
    // Otherwise fill the first empty blank
    const firstEmpty = findNextEmptyBlank();
    if (firstEmpty) {
      updateFillBlank(firstEmpty.itemId, firstEmpty.blankIdx, word);
      setFocusedBlank(findNextEmptyBlank(firstEmpty.itemId, firstEmpty.blankIdx));
    }
  }

  function findNextEmptyBlank(
    skipItemId?: string,
    skipBlankIdx?: number
  ): { itemId: string; blankIdx: number } | null {
    for (const item of unit.fillBlanks) {
      const blanks = countBlanks(item.sentence);
      const vals = progress.fillAnswers[item.id] || [];
      for (let b = 0; b < blanks; b++) {
        if (item.id === skipItemId && b === skipBlankIdx) continue;
        if (!(vals[b] || "").trim()) {
          return { itemId: item.id, blankIdx: b };
        }
      }
    }
    return null;
  }

  function evaluateAll(): SubmissionDetail[] {
    const details: SubmissionDetail[] = [];

    // 1. Fill in the blanks
    for (const item of unit.fillBlanks) {
      const blanks = countBlanks(item.sentence);
      const vals = progress.fillAnswers[item.id] || [];
      const studentParts = Array.from({ length: blanks }, (_, i) => (vals[i] || "").trim());
      const correctParts = Array.from({ length: blanks }, (_, i) =>
        formatPrimaryAnswer(item.answers[i] || item.answers[0] || "")
      );
      const isCorrect = Array.from({ length: blanks }, (_, i) =>
        checkBlankAnswer(studentParts[i], item.answers[i] || item.answers[0] || "")
      ).every(Boolean);

      details.push({
        section: "fillBlank",
        questionId: item.id,
        prompt: item.sentence,
        studentAnswer: studentParts.filter(Boolean).join(" / ") || "(Boş)",
        correctAnswer: correctParts.join(" / "),
        isCorrect,
      });
    }

    // 2. Multiple choice
    for (const item of unit.multipleChoice) {
      const chosenIdx = progress.mcAnswers[item.id];
      const studentAnswer =
        chosenIdx !== undefined ? item.options[chosenIdx] || "" : "(Boş)";
      const correctAnswer = item.options[item.correctIndex] || "";
      details.push({
        section: "multipleChoice",
        questionId: item.id,
        prompt: item.question,
        studentAnswer,
        correctAnswer,
        isCorrect: chosenIdx === item.correctIndex,
      });
    }

    // 3. Reading True/False & Questions
    if (unit.reading) {
      for (const tf of unit.reading.trueFalse) {
        const chosen = progress.tfAnswers[tf.id];
        details.push({
          section: "readingTF",
          questionId: tf.id,
          prompt: tf.statement,
          studentAnswer:
            chosen === undefined ? "(Boş)" : chosen ? "Doğru (True)" : "Yanlış (False)",
          correctAnswer: tf.answer ? "Doğru (True)" : "Yanlış (False)",
          isCorrect: chosen === tf.answer,
        });
      }

      for (const q of unit.reading.questions) {
        const rawAns = (progress.rqAnswers[q.id] || "").trim();
        if (q.options && q.options.length > 0 && q.correctIndex !== undefined) {
          const correctText = q.options[q.correctIndex] || "";
          details.push({
            section: "readingQ",
            questionId: q.id,
            prompt: q.question,
            studentAnswer: rawAns || "(Boş)",
            correctAnswer: correctText,
            isCorrect: rawAns === correctText,
          });
        } else {
          const ok = checkShortTextAnswer(rawAns, q.sampleAnswer, q.acceptedKeywords);
          details.push({
            section: "readingQ",
            questionId: q.id,
            prompt: q.question,
            studentAnswer: rawAns || "(Boş)",
            correctAnswer: q.sampleAnswer || (q.acceptedKeywords?.[0] ?? ""),
            isCorrect: ok,
          });
        }
      }
    }

    return details;
  }

  async function handleSubmit() {
    if (submitting || totalGradable === 0) return;
    setSubmitting(true);

    const details = evaluateAll();
    const correct = details.filter((d) => d.isCorrect).length;
    const total = details.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;

    setResults({ total, correct, percent, details });
    setSubmitted(true);
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (!isPreview) {
      try {
        const prevRaw = localStorage.getItem("ozelders_completions_v1");
        const prevMap = prevRaw ? JSON.parse(prevRaw) : {};
        prevMap[unit.id] = {
          scorePercent: percent,
          correctCount: correct,
          totalQuestions: total,
          completedAt: new Date().toISOString(),
        };
        localStorage.setItem("ozelders_completions_v1", JSON.stringify(prevMap));
      } catch {
        // ignore
      }

      try {
        const res = await fetch("/api/student/submissions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ unitId: unit.id, details }),
        });
        if (res.ok) {
          setSavedToTeacher(true);
        }
      } catch {
        // Offline / network issue still allows student to see their grade locally
      }
    }

    setSubmitting(false);
  }

  function handleReset() {
    setSubmitted(false);
    setResults(null);
    setSavedToTeacher(false);
    setProgress(EMPTY_PROGRESS);
    setFocusedBlank(null);
    if (!isPreview) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const detailById = useMemo(() => {
    const map: Record<string, SubmissionDetail> = {};
    if (results) {
      for (const d of results.details) {
        map[d.questionId] = d;
      }
    }
    return map;
  }, [results]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4]">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F8F7F4]/95 backdrop-blur-sm border-b border-stone-200">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href={isPreview ? "/ogretmen" : "/"}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1C2422] hover:text-[#0F6B6E] min-h-[44px] pr-2 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{isPreview ? "Panele Dön" : "Çalışmalar"}</span>
          </Link>

          <div className="flex items-center gap-3 min-w-0">
            {isPreview && (
              <span className="text-xs font-semibold text-[#B45309] bg-[#FEF7EC] border border-[#B45309]/20 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
                Önizleme
              </span>
            )}
            {totalGradable > 0 && (
              <span className="text-xs sm:text-sm font-medium text-[#5A6562] tabular-nums whitespace-nowrap shrink-0">
                {answeredCount} / {totalGradable} soru
              </span>
            )}
          </div>
        </div>

        {/* Slim progress indicator */}
        {totalGradable > 0 && (
          <div className="w-full h-[3px] bg-stone-200/80">
            <div
              className="h-full bg-[#0F6B6E] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        )}
      </header>

      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Unit Title & Teacher Note */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6B6E]">
            {unit.topicTag}
          </p>
          <h1 className="mt-1 text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C2422] leading-tight">
            {unit.title}
          </h1>
          {unit.teacherNote && (
            <div className="mt-4 bg-[#EDF5F5] border-l-4 border-[#0F6B6E] rounded-r-lg px-4 py-3 text-sm sm:text-[15px] text-[#1C2422] leading-relaxed">
              <span className="font-semibold text-[#0F6B6E]">
                {settings.teacherName} Notu:{" "}
              </span>
              {unit.teacherNote}
            </div>
          )}
        </div>

        {/* Submission Score Summary Banner */}
        {submitted && results && (
          <div className="mb-6 bg-white border-2 border-[#0F6B6E] rounded-xl p-5 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-[#0F6B6E] font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Çalışma Kontrol Edildi</span>
                </div>
                <p className="mt-1 text-2xl sm:text-3xl font-bold text-[#1C2422] tabular-nums">
                  {results.correct} / {results.total} Doğru{" "}
                  <span className="text-lg font-semibold text-[#0F6B6E]">
                    (%{results.percent})
                  </span>
                </p>
                <p className="mt-1 text-sm text-[#5A6562]">
                  {results.percent >= 85
                    ? "Harika iş çıkardın! Konuyu çok iyi kavramışsın."
                    : results.percent >= 60
                      ? "Güzel gidiyorsun! Aşağıdaki bölümlerde yanlış yaptığın soruların açıklamasına bakabilirsin."
                      : "Hiç sorun değil! Önce Konu Özeti'ne bir daha göz atıp tekrar deneyebilirsin."}
                </p>
                {savedToTeacher && (
                  <p className="mt-2 text-xs font-medium text-[#1E7A4C]">
                    Sonucun {settings.teacherName}&apos;ya iletildi.
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar Çöz
              </button>
            </div>
          </div>
        )}

        {/* Section Tabs — Clean single-row scrollable on narrow phones */}
        {sections.length > 1 && (
          <nav
            aria-label="Çalışma bölümleri"
            className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar"
          >
            <div className="flex items-center gap-2 border-b border-stone-200 min-w-max">
              {sections.map((sec, idx) => {
                const isActive = sec.key === activeSection;
                return (
                  <button
                    key={sec.key}
                    type="button"
                    onClick={() => goToSection(sec.key)}
                    className={`px-3.5 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] ${
                      isActive
                        ? "border-[#0F6B6E] text-[#0F6B6E]"
                        : "border-transparent text-[#5A6562] hover:text-[#1C2422]"
                    }`}
                  >
                    <span className="tabular-nums mr-1.5 opacity-60">{`${idx + 1}.`}</span>
                    {sec.label}
                  </button>
                );
              })}
            </div>
          </nav>
        )}

        {/* ==================== 1. VOCABULARY ==================== */}
        {activeSection === "vocabulary" && unit.vocabulary.length > 0 && (
          <section className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-[#1C2422]">
                  Kelimeler ({unit.vocabulary.length})
                </h2>
                <p className="text-sm text-[#5A6562]">
                  Dinle butonuna basarak İngilizce okunuşunu duyabilirsin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHideMeanings((v) => !v);
                  setRevealedIds({});
                }}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2 min-h-[42px] rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-medium text-[#1C2422] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hideMeanings ? (
                  <>
                    <Eye className="w-4 h-4 text-[#0F6B6E]" />
                    Anlamları Göster
                  </>
                ) : (
                  <>
                    <EyeOff className="w-4 h-4 text-[#5A6562]" />
                    Kendini Test Et
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {unit.vocabulary.map((item) => {
                const isRevealed = !hideMeanings || Boolean(revealedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-xl font-bold text-[#1C2422] tracking-tight break-words">
                          {item.word}
                        </h3>
                        <button
                          type="button"
                          onClick={() => speakEnglish(item.word)}
                          aria-label={`${item.word} okunuşunu dinle`}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[36px] rounded-lg bg-[#EDF5F5] hover:bg-[#DCEEEF] text-[#0F6B6E] text-xs font-semibold shrink-0 cursor-pointer"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          Dinle
                        </button>
                      </div>

                      {isRevealed ? (
                        <p className="mt-1 text-base font-semibold text-[#0F6B6E]">
                          {item.meaning}
                        </p>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setRevealedIds((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="mt-1.5 text-sm font-medium text-[#5A6562] underline underline-offset-4 hover:text-[#0F6B6E] cursor-pointer text-left"
                        >
                          Türkçesini görmek için dokun
                        </button>
                      )}

                      {item.example && (
                        <div className="mt-3 pt-3 border-t border-stone-100">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm sm:text-[15px] text-[#1C2422] leading-snug">
                              {item.example}
                            </p>
                            <button
                              type="button"
                              onClick={() => speakEnglish(item.example)}
                              aria-label="Örnek cümleyi dinle"
                              className="p-1.5 text-[#5A6562] hover:text-[#0F6B6E] shrink-0 cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          {item.exampleTr && isRevealed && (
                            <p className="mt-1 text-xs sm:text-sm text-[#5A6562]">
                              {item.exampleTr}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {item.note && isRevealed && (
                      <p className="mt-3 text-xs text-[#B45309] bg-[#FEF7EC] px-2.5 py-1.5 rounded">
                        {item.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== 2. GRAMMAR ==================== */}
        {activeSection === "grammar" && unit.grammar.length > 0 && (
          <section className="space-y-6">
            {unit.grammar.map((g, gIdx) => (
              <article
                key={g.id}
                className="bg-white border border-stone-200 rounded-xl p-5 sm:p-7 space-y-5"
              >
                <div>
                  <p className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                    KONU {String(gIdx + 1).padStart(2, "0")}
                  </p>
                  <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#1C2422]">
                    {g.title}
                  </h2>
                  {g.summary && (
                    <p className="mt-2 text-base text-[#5A6562] leading-relaxed">
                      {g.summary}
                    </p>
                  )}
                </div>

                {g.formula && (
                  <div className="bg-[#EDF5F5] border-l-4 border-[#0F6B6E] rounded-r-lg px-4 py-3 text-sm sm:text-base font-semibold text-[#1C2422]">
                    {g.formula}
                  </div>
                )}

                {g.table && g.table.headers.length > 0 && (
                  <div className="overflow-x-auto -mx-2 px-2">
                    <table className="w-full min-w-[420px] text-left border-collapse text-sm sm:text-[15px]">
                      <thead>
                        <tr className="bg-[#0F6B6E] text-white">
                          {g.table.headers.map((h, i) => (
                            <th
                              key={i}
                              className="py-2.5 px-3.5 font-semibold first:rounded-tl-lg last:rounded-tr-lg"
                            >
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {g.table.rows.map((row, rIdx) => (
                          <tr
                            key={rIdx}
                            className="border-b border-stone-200/80 odd:bg-white even:bg-[#F8F7F4]/70"
                          >
                            {row.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className={`py-2.5 px-3.5 ${
                                  cIdx === 0
                                    ? "font-semibold text-[#1C2422]"
                                    : "text-[#1C2422]"
                                }`}
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {g.examples.length > 0 && (
                  <div className="space-y-2.5">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-[#5A6562]">
                      Örnek Cümleler
                    </h3>
                    <div className="divide-y divide-stone-100 border border-stone-200/80 rounded-lg bg-[#FAFAF8]">
                      {g.examples.map((ex, eIdx) => (
                        <div
                          key={eIdx}
                          className="p-3.5 flex items-start justify-between gap-3"
                        >
                          <div>
                            <p className="text-base font-semibold text-[#1C2422]">
                              {ex.en}
                            </p>
                            {ex.tr && (
                              <p className="mt-0.5 text-sm text-[#5A6562]">{ex.tr}</p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => speakEnglish(ex.en)}
                            aria-label="Cümleyi dinle"
                            className="p-2 rounded-lg text-[#0F6B6E] hover:bg-[#EDF5F5] shrink-0 cursor-pointer"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {g.tip && (
                  <div className="bg-[#FEF7EC] border-l-4 border-[#B45309] rounded-r-lg px-4 py-3 text-sm sm:text-[15px] text-[#1C2422] leading-relaxed">
                    {g.tip}
                  </div>
                )}
              </article>
            ))}
          </section>
        )}

        {/* ==================== 3. FILL IN THE BLANKS ==================== */}
        {activeSection === "fillBlanks" && unit.fillBlanks.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#1C2422]">Boşluk Doldurma</h2>
              <p className="text-sm text-[#5A6562]">
                Boşluklara doğru kelimeyi yazabilir veya aşağıdaki kelimelere dokunarak
                yerleştirebilirsin.
              </p>
            </div>

            {unit.wordBankForBlanks && unit.wordBankForBlanks.length > 0 && !submitted && (
              <div className="bg-white border border-stone-200 rounded-xl p-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6562] mb-2.5">
                  Kelime Bankası (Dokunarak doldur)
                </p>
                <div className="flex flex-wrap gap-2">
                  {unit.wordBankForBlanks.map((word, idx) => (
                    <button
                      key={`${word}-${idx}`}
                      type="button"
                      onClick={() => handleWordChipTap(word)}
                      className="px-3.5 py-2 min-h-[40px] rounded-lg border border-stone-300 border-b-2 bg-[#FAFAF8] hover:bg-[#EDF5F5] hover:border-[#0F6B6E] text-sm sm:text-base font-semibold text-[#1C2422] transition-colors cursor-pointer active:translate-y-px"
                    >
                      {word}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-3">
              {unit.fillBlanks.map((item, idx) => {
                const parts = item.sentence.split(/___+/g);
                const blanksCount = Math.max(1, parts.length - 1);
                const vals = progress.fillAnswers[item.id] || [];
                const graded = detailById[item.id];

                return (
                  <div
                    key={item.id}
                    className={`bg-white border rounded-xl p-4 sm:p-5 transition-colors ${
                      graded
                        ? graded.isCorrect
                          ? "border-[#1E7A4C]/50 bg-[#ECF8F1]/40"
                          : "border-[#C2412D]/50 bg-[#FDF0EE]/40"
                        : "border-stone-200"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-2 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="text-base sm:text-[17px] text-[#1C2422] leading-[2.3] flex flex-wrap items-baseline gap-y-1">
                          {parts.map((part, pIdx) => (
                            <span key={pIdx} className="inline-flex flex-wrap items-baseline">
                              <span>{part}</span>
                              {pIdx < blanksCount && (
                                <input
                                  type="text"
                                  value={vals[pIdx] || ""}
                                  disabled={submitted}
                                  autoCapitalize="none"
                                  autoCorrect="off"
                                  spellCheck={false}
                                  placeholder="......"
                                  aria-label={`Soru ${idx + 1} boşluk ${pIdx + 1}`}
                                  onFocus={() =>
                                    setFocusedBlank({ itemId: item.id, blankIdx: pIdx })
                                  }
                                  onChange={(e) =>
                                    updateFillBlank(item.id, pIdx, e.target.value)
                                  }
                                  className={`mx-1.5 px-2.5 py-1 w-32 sm:w-40 rounded-lg border text-base font-semibold focus:outline-none transition-colors ${
                                    focusedBlank?.itemId === item.id &&
                                    focusedBlank?.blankIdx === pIdx
                                      ? "border-[#0F6B6E] ring-2 ring-[#0F6B6E]/20 bg-[#EDF5F5]/40"
                                      : "border-stone-300 bg-[#FAFAF8]"
                                  } ${
                                    graded
                                      ? graded.isCorrect
                                        ? "border-[#1E7A4C] text-[#1E7A4C] bg-white"
                                        : "border-[#C2412D] text-[#C2412D] bg-white"
                                      : "text-[#1C2422]"
                                  }`}
                                />
                              )}
                            </span>
                          ))}
                        </div>

                        {item.hint && (
                          <p className="mt-1.5 text-xs sm:text-sm text-[#5A6562]">
                            İpucu: <span className="font-medium text-[#1C2422]">{item.hint}</span>
                          </p>
                        )}

                        {graded && (
                          <div className="mt-3 pt-2.5 border-t border-stone-200/70 text-sm">
                            {graded.isCorrect ? (
                              <p className="font-semibold text-[#1E7A4C] inline-flex items-center gap-1.5">
                                <Check className="w-4 h-4" /> Doğru!
                              </p>
                            ) : (
                              <div className="space-y-1">
                                <p className="font-semibold text-[#C2412D] inline-flex items-center gap-1.5">
                                  <X className="w-4 h-4" /> Doğrusu:{" "}
                                  <span className="underline underline-offset-2">
                                    {graded.correctAnswer}
                                  </span>
                                </p>
                                {item.explanation && (
                                  <p className="text-[#5A6562]">{item.explanation}</p>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== 4. MULTIPLE CHOICE ==================== */}
        {activeSection === "multipleChoice" && unit.multipleChoice.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-[#1C2422]">Çoktan Seçmeli Test</h2>
              <p className="text-sm text-[#5A6562]">
                Her soru için doğru seçeneğe dokun.
              </p>
            </div>

            <div className="space-y-4">
              {unit.multipleChoice.map((item, idx) => {
                const selected = progress.mcAnswers[item.id];
                const graded = detailById[item.id];
                const letters = ["A", "B", "C", "D"];

                return (
                  <div
                    key={item.id}
                    className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5"
                  >
                    <div className="flex items-start gap-3 mb-3.5">
                      <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-1 shrink-0">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <p className="text-base sm:text-[17px] font-semibold text-[#1C2422] leading-snug">
                        {item.question}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:pl-7">
                      {item.options.map((opt, optIdx) => {
                        const isSelected = selected === optIdx;
                        const isCorrectOpt = optIdx === item.correctIndex;

                        let btnClasses =
                          "border-stone-200 border-b-2 bg-[#FAFAF8] hover:border-[#0F6B6E]/60 text-[#1C2422]";

                        if (!submitted && isSelected) {
                          btnClasses =
                            "border-[#0F6B6E] border-b-2 bg-[#EDF5F5] text-[#0B4F52] font-semibold";
                        } else if (submitted && isCorrectOpt) {
                          btnClasses =
                            "border-[#1E7A4C] border-b-2 bg-[#ECF8F1] text-[#1E7A4C] font-semibold";
                        } else if (submitted && isSelected && !isCorrectOpt) {
                          btnClasses =
                            "border-[#C2412D] border-b-2 bg-[#FDF0EE] text-[#C2412D] font-semibold";
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={submitted}
                            onClick={() =>
                              setProgress((prev) => ({
                                ...prev,
                                mcAnswers: { ...prev.mcAnswers, [item.id]: optIdx },
                              }))
                            }
                            className={`w-full text-left px-3.5 py-3 min-h-[48px] rounded-lg border text-sm sm:text-base flex items-center gap-2.5 transition-colors cursor-pointer disabled:cursor-default ${btnClasses}`}
                          >
                            <span className="w-6 h-6 rounded border border-current/25 flex items-center justify-center text-xs font-bold shrink-0">
                              {letters[optIdx] || optIdx + 1}
                            </span>
                            <span className="break-words">{opt}</span>
                          </button>
                        );
                      })}
                    </div>

                    {graded && !graded.isCorrect && item.explanation && (
                      <p className="mt-3 sm:ml-7 text-sm text-[#5A6562] bg-[#FDF0EE]/70 px-3 py-2 rounded-lg">
                        <strong className="text-[#C2412D]">Açıklama: </strong>
                        {item.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ==================== 5. READING ==================== */}
        {activeSection === "reading" && unit.reading && (
          <section className="space-y-6">
            {/* Story Card */}
            <article className="bg-white border border-stone-200 rounded-xl p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6B6E]">
                    Okuma Parçası
                  </p>
                  <h2 className="mt-0.5 text-xl sm:text-2xl font-bold text-[#1C2422]">
                    {unit.reading.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => speakEnglish(unit.reading!.text, 0.85)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] rounded-lg bg-[#EDF5F5] hover:bg-[#DCEEEF] text-[#0F6B6E] text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Metni Dinle
                </button>
              </div>

              <div className="text-base sm:text-[17px] text-[#1C2422] leading-[1.85] whitespace-pre-line">
                {unit.reading.text}
              </div>

              {unit.reading.vocabularyHelp && unit.reading.vocabularyHelp.length > 0 && (
                <div className="mt-5 pt-4 border-t border-stone-200/80">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6562] mb-2">
                    Metinden Yardımcı İfadeler
                  </p>
                  <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                    {unit.reading.vocabularyHelp.map((vh, i) => (
                      <span key={i} className="text-[#5A6562]">
                        <strong className="text-[#1C2422]">{vh.word}</strong> = {vh.meaning}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </article>

            {/* True / False */}
            {unit.reading.trueFalse.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#1C2422]">
                  A. Metne göre Doğru (True) veya Yanlış (False) seç
                </h3>
                {unit.reading.trueFalse.map((tf, idx) => {
                  const chosen = progress.tfAnswers[tf.id];
                  const graded = detailById[tf.id];

                  return (
                    <div
                      key={tf.id}
                      className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-1 shrink-0">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <p className="text-base text-[#1C2422] font-medium leading-snug">
                            {tf.statement}
                          </p>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:w-56 shrink-0">
                          {[
                            { val: true, label: "True" },
                            { val: false, label: "False" },
                          ].map((opt) => {
                            const isSelected = chosen === opt.val;
                            const isRightOpt = tf.answer === opt.val;

                            let cls =
                              "border-stone-200 bg-[#FAFAF8] text-[#1C2422] hover:border-[#0F6B6E]/60";
                            if (!submitted && isSelected) {
                              cls = "border-[#0F6B6E] bg-[#EDF5F5] text-[#0B4F52] font-semibold";
                            } else if (submitted && isRightOpt) {
                              cls = "border-[#1E7A4C] bg-[#ECF8F1] text-[#1E7A4C] font-semibold";
                            } else if (submitted && isSelected && !isRightOpt) {
                              cls = "border-[#C2412D] bg-[#FDF0EE] text-[#C2412D] font-semibold";
                            }

                            return (
                              <button
                                key={String(opt.val)}
                                type="button"
                                disabled={submitted}
                                onClick={() =>
                                  setProgress((prev) => ({
                                    ...prev,
                                    tfAnswers: { ...prev.tfAnswers, [tf.id]: opt.val },
                                  }))
                                }
                                className={`py-2.5 px-3 min-h-[44px] rounded-lg border border-b-2 text-sm font-medium transition-colors cursor-pointer disabled:cursor-default ${cls}`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {graded && !graded.isCorrect && tf.explanation && (
                        <p className="mt-2.5 text-sm text-[#5A6562] sm:pl-6">
                          <strong className="text-[#C2412D]">Açıklama: </strong>
                          {tf.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* Reading Comprehension Questions */}
            {unit.reading.questions.length > 0 && (
              <div className="space-y-3">
                <h3 className="text-base font-bold text-[#1C2422]">
                  B. Metne göre soruları cevapla
                </h3>
                {unit.reading.questions.map((q, idx) => {
                  const answer = progress.rqAnswers[q.id] || "";
                  const graded = detailById[q.id];

                  return (
                    <div
                      key={q.id}
                      className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-1 shrink-0">
                          {String(idx + 1).padStart(2, "0")}
                        </span>
                        <p className="text-base font-semibold text-[#1C2422] leading-snug">
                          {q.question}
                        </p>
                      </div>

                      {q.options && q.options.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:pl-6">
                          {q.options.map((opt, oIdx) => {
                            const isSelected = answer === opt;
                            const isRightOpt = oIdx === q.correctIndex;
                            let cls =
                              "border-stone-200 bg-[#FAFAF8] text-[#1C2422] hover:border-[#0F6B6E]/60";
                            if (!submitted && isSelected) {
                              cls = "border-[#0F6B6E] bg-[#EDF5F5] text-[#0B4F52] font-semibold";
                            } else if (submitted && isRightOpt) {
                              cls = "border-[#1E7A4C] bg-[#ECF8F1] text-[#1E7A4C] font-semibold";
                            } else if (submitted && isSelected && !isRightOpt) {
                              cls = "border-[#C2412D] bg-[#FDF0EE] text-[#C2412D] font-semibold";
                            }

                            return (
                              <button
                                key={oIdx}
                                type="button"
                                disabled={submitted}
                                onClick={() =>
                                  setProgress((prev) => ({
                                    ...prev,
                                    rqAnswers: { ...prev.rqAnswers, [q.id]: opt },
                                  }))
                                }
                                className={`px-3.5 py-2.5 min-h-[44px] rounded-lg border border-b-2 text-sm sm:text-base text-left cursor-pointer disabled:cursor-default ${cls}`}
                              >
                                {opt}
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="sm:pl-6">
                          <input
                            type="text"
                            value={answer}
                            disabled={submitted}
                            placeholder="Cevabını buraya yaz..."
                            autoCapitalize="sentences"
                            onChange={(e) =>
                              setProgress((prev) => ({
                                ...prev,
                                rqAnswers: { ...prev.rqAnswers, [q.id]: e.target.value },
                              }))
                            }
                            className="w-full px-3.5 py-2.5 min-h-[46px] rounded-lg border border-stone-300 bg-[#FAFAF8] text-base text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/20"
                          />
                          {graded && (
                            <p
                              className={`mt-2 text-sm font-medium ${
                                graded.isCorrect ? "text-[#1E7A4C]" : "text-[#C2412D]"
                              }`}
                            >
                              {graded.isCorrect
                                ? "Doğru!"
                                : `Örnek doğru cevap: ${graded.correctAnswer}`}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Bottom Section Navigation & Submit Action */}
        <div className="mt-8 pt-6 border-t border-stone-200 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            {activeIdx > 0 && (
              <button
                type="button"
                onClick={() => goToSection(sections[activeIdx - 1].key)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                {sections[activeIdx - 1].label}
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            {activeIdx < sections.length - 1 && (
              <button
                type="button"
                onClick={() => goToSection(sections[activeIdx + 1].key)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold cursor-pointer"
              >
                Sonraki: {sections[activeIdx + 1].label}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}

            {!submitted &&
              totalGradable > 0 &&
              (activeIdx === sections.length - 1 || answeredCount === totalGradable) && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-lg bg-[#1E7A4C] hover:bg-[#16603B] disabled:opacity-60 text-white text-sm sm:text-base font-semibold cursor-pointer"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  {submitting ? "Kontrol ediliyor..." : "Ödevi Kontrol Et ve Gönder"}
                </button>
              )}
          </div>
        </div>
      </main>
    </div>
  );
}
