"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Calendar, CheckCircle2, Clock } from "lucide-react";
import { HomeworkUnit, SiteSettings } from "@/lib/types";
import { countBlanks } from "@/lib/grading";

interface LocalCompletion {
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  completedAt: string;
}

interface UnitProgressSummary {
  answeredCount: number;
  totalGradable: number;
  hasPartialInput: boolean;
  submitted?: boolean;
  inRetry?: boolean;
  updatedAt?: string;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatDateTr(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

function getUnitSummaryParts(unit: HomeworkUnit): string[] {
  const parts: string[] = [];
  const vocabLabel = unit.language === "tr" ? "Kavram" : "Kelime";
  if (unit.vocabulary.length > 0) parts.push(`${unit.vocabulary.length} ${vocabLabel}`);
  if (unit.grammar.length > 0) parts.push("Konu Özeti");
  if (unit.fillBlanks.length > 0) parts.push(`${unit.fillBlanks.length} Boşluk`);
  if (unit.multipleChoice.length > 0) parts.push(`${unit.multipleChoice.length} Test`);
  if (unit.reading) parts.push("Okuma");
  return parts;
}

function getTotalGradable(unit: HomeworkUnit): number {
  let total = unit.fillBlanks.length + unit.multipleChoice.length;
  if (unit.reading) {
    total += unit.reading.trueFalse.length + unit.reading.questions.length;
  }
  return total;
}

function safeReadCompletions(): Record<string, LocalCompletion> {
  try {
    const raw = localStorage.getItem("ozelders_completions_v1");
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return {};

    const clean: Record<string, LocalCompletion> = {};
    for (const [id, entry] of Object.entries(parsed)) {
      if (!isPlainObject(entry)) continue;
      const score = entry.scorePercent;
      if (typeof score !== "number" || !Number.isFinite(score)) continue;
      clean[id] = {
        scorePercent: Math.max(0, Math.min(100, Math.round(score))),
        correctCount:
          typeof entry.correctCount === "number" && Number.isFinite(entry.correctCount)
            ? Math.max(0, Math.round(entry.correctCount))
            : 0,
        totalQuestions:
          typeof entry.totalQuestions === "number" && Number.isFinite(entry.totalQuestions)
            ? Math.max(0, Math.round(entry.totalQuestions))
            : 0,
        completedAt: typeof entry.completedAt === "string" ? entry.completedAt : "",
      };
    }
    return clean;
  } catch {
    return {};
  }
}

function safeReadUnitProgress(unit: HomeworkUnit): UnitProgressSummary | null {
  const totalGradable = getTotalGradable(unit);
  if (totalGradable === 0) return null;

  try {
    const raw = localStorage.getItem(`ozelders_progress_${unit.id}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return null;

    const fillAnswers = isPlainObject(parsed.fillAnswers) ? parsed.fillAnswers : {};
    const mcAnswers = isPlainObject(parsed.mcAnswers) ? parsed.mcAnswers : {};
    const tfAnswers = isPlainObject(parsed.tfAnswers) ? parsed.tfAnswers : {};
    const rqAnswers = isPlainObject(parsed.rqAnswers) ? parsed.rqAnswers : {};

    let answeredCount = 0;
    let hasPartialInput = false;

    for (const item of unit.fillBlanks) {
      const rawVals = fillAnswers[item.id];
      const vals = Array.isArray(rawVals)
        ? rawVals.map((v) => (typeof v === "string" ? v : ""))
        : [];
      const blanks = countBlanks(item.sentence);
      const slice = vals.slice(0, blanks);
      if (slice.some((v) => v.trim().length > 0)) {
        hasPartialInput = true;
      }
      if (slice.length >= blanks && slice.every((v) => v.trim().length > 0)) {
        answeredCount++;
      }
    }

    for (const item of unit.multipleChoice) {
      const chosen = mcAnswers[item.id];
      if (typeof chosen === "number" && Number.isInteger(chosen) && chosen >= 0) {
        answeredCount++;
      }
    }

    if (unit.reading) {
      for (const tf of unit.reading.trueFalse) {
        if (typeof tfAnswers[tf.id] === "boolean") {
          answeredCount++;
        }
      }
      for (const q of unit.reading.questions) {
        const ans = rqAnswers[q.id];
        if (typeof ans === "string" && ans.trim().length > 0) {
          answeredCount++;
        }
      }
    }

    return {
      answeredCount,
      totalGradable,
      hasPartialInput,
      submitted: parsed.submitted === true,
      inRetry: parsed.inRetry === true,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
    };
  } catch {
    return null;
  }
}

export default function StudentHome({
  settings,
  units,
}: {
  settings: SiteSettings;
  units: HomeworkUnit[];
}) {
  const [completions, setCompletions] = useState<Record<string, LocalCompletion>>({});
  const [progressMap, setProgressMap] = useState<Record<string, UnitProgressSummary>>({});

  const refreshLocalState = useCallback(() => {
    setCompletions(safeReadCompletions());
    const nextProgress: Record<string, UnitProgressSummary> = {};
    for (const unit of units) {
      const summary = safeReadUnitProgress(unit);
      if (summary) {
        nextProgress[unit.id] = summary;
      }
    }
    setProgressMap(nextProgress);
  }, [units]);

  useEffect(() => {
    refreshLocalState();
    const onFocus = () => refreshLocalState();
    window.addEventListener("focus", onFocus);
    window.addEventListener("pageshow", onFocus);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("pageshow", onFocus);
    };
  }, [refreshLocalState]);

  function getUnitStatus(unit: HomeworkUnit) {
    const completion = completions[unit.id];
    const saved = progressMap[unit.id];
    const hasWork = Boolean(saved && (saved.answeredCount > 0 || saved.hasPartialInput));

    if (completion) {
      const isActiveRetry =
        hasWork &&
        !saved?.submitted &&
        (saved?.inRetry === true ||
          Boolean(
            saved?.updatedAt &&
              completion.completedAt &&
              saved.updatedAt > completion.completedAt
          ));

      if (isActiveRetry && saved) {
        return { kind: "in_progress" as const, completion, saved };
      }
      return { kind: "completed" as const, completion, saved: undefined };
    }

    if (hasWork && saved) {
      return { kind: "in_progress" as const, completion: undefined, saved };
    }

    return { kind: "not_started" as const, completion: undefined, saved: undefined };
  }

  const completedCount = units.filter((u) => Boolean(completions[u.id])).length;
  const inProgressCount = units.filter((u) => getUnitStatus(u).kind === "in_progress").length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4]">
      {/* Clean single-row student header — ZERO admin links */}
      <header className="sticky top-0 z-20 bg-[#F8F7F4]/95 backdrop-blur-sm border-b border-[#E6E4DD]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 min-h-[44px] py-1 focus:outline-none rounded-lg"
          >
            <span className="w-9 h-9 rounded-lg bg-[#0F6B6E] text-white flex items-center justify-center shrink-0 shadow-[0_1px_2px_rgba(15,107,110,0.2)]">
              <BookOpen className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <span className="font-bold text-base sm:text-lg tracking-tight text-[#1C2422] truncate">
              {settings.studentName}
              <span className="text-[#B8B4A8] font-normal mx-1.5">/</span>
              <span className="font-semibold text-[#0F6B6E]">Çalışma Defteri</span>
            </span>
          </Link>

          <span className="text-xs sm:text-sm font-medium text-[#5A6562] whitespace-nowrap shrink-0">
            {settings.gradeLabel}
          </span>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 sm:px-6 py-7 sm:py-10">
        {/* Calm editorial greeting */}
        <section className="mb-8 sm:mb-10">
          <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight text-[#1C2422] leading-tight">
            Merhaba {settings.studentName},
          </h1>
          <p className="mt-2.5 text-base sm:text-[17px] text-[#5A6562] leading-relaxed max-w-xl">
            {settings.welcomeNote}
          </p>

          {units.length > 0 && (
            <div className="mt-5 pt-4 border-t border-[#E6E4DD] flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#5A6562]">
              <span>
                Toplam{" "}
                <strong className="text-[#1C2422] font-semibold tabular-nums">
                  {units.length}
                </strong>{" "}
                çalışma
              </span>
              <span>
                Tamamlanan{" "}
                <strong className="text-[#1E7A4C] font-semibold tabular-nums">
                  {completedCount} / {units.length}
                </strong>
              </span>
              {inProgressCount > 0 && (
                <span>
                  Devam eden{" "}
                  <strong className="text-[#0F6B6E] font-semibold tabular-nums">
                    {inProgressCount}
                  </strong>
                </span>
              )}
            </div>
          )}
        </section>

        {/* Unit list */}
        <section aria-label="Çalışmalar">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[#5A6562]">
              Ödevlerim ve Çalışmalar
            </h2>
          </div>

          {units.length === 0 ? (
            <div className="bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-8 sm:p-10 text-center">
              <p className="text-base font-semibold text-[#1C2422]">
                Şu an bekleyen bir ödev yok.
              </p>
              <p className="mt-1.5 text-sm text-[#5A6562] leading-relaxed">
                {settings.teacherName} yeni bir çalışma eklediğinde burada görünecek.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {units.map((unit, index) => {
                const summaryParts = getUnitSummaryParts(unit);
                const status = getUnitStatus(unit);
                const dueLabel = formatDateTr(unit.dueDate);
                const num = String(index + 1).padStart(2, "0");

                const progressRatio =
                  status.kind === "in_progress" && status.saved.totalGradable > 0
                    ? Math.max(
                        status.saved.hasPartialInput && status.saved.answeredCount === 0 ? 6 : 0,
                        Math.round(
                          (status.saved.answeredCount / status.saved.totalGradable) * 100
                        )
                      )
                    : 0;

                const spineClasses =
                  status.kind === "completed"
                    ? "bg-[#1E7A4C]"
                    : status.kind === "in_progress"
                      ? "bg-[#0F6B6E]"
                      : "bg-[#DDD9CE] group-hover:bg-[#0F6B6E]";

                return (
                  <Link
                    key={unit.id}
                    href={`/calisma/${unit.id}`}
                    className="group relative overflow-hidden block bg-white border border-[#E6E4DD] hover:border-[#0F6B6E]/55 rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] hover:shadow-[0_3px_12px_rgba(15,107,110,0.07)] pl-6 pr-5 py-5 sm:pl-7 sm:pr-6 sm:py-6 transition-all duration-150 active:scale-[0.99] active:bg-[#FAF9F6]"
                  >
                    {/* Subtle workbook left bookmark spine */}
                    <span
                      aria-hidden="true"
                      className={`absolute inset-y-0 left-0 w-1 transition-colors duration-150 ${spineClasses}`}
                    />

                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#5A6562] mb-1.5">
                          <span className="font-bold text-[#0F6B6E] tabular-nums">
                            {num}
                          </span>
                          <span>{unit.topicTag}</span>
                          {dueLabel && (
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <Calendar className="w-3.5 h-3.5 shrink-0" />
                              Son gün: {dueLabel}
                            </span>
                          )}
                          {status.kind === "completed" && (
                            <span className="inline-flex items-center gap-1 text-[#1E7A4C] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              Tamamlandı
                              {status.completion.totalQuestions > 0
                                ? ` · ${status.completion.correctCount}/${status.completion.totalQuestions} doğru`
                                : ""}
                            </span>
                          )}
                          {status.kind === "in_progress" && (
                            <span className="inline-flex items-center gap-1 text-[#0F6B6E] font-semibold tabular-nums">
                              <Clock className="w-3.5 h-3.5 shrink-0" />
                              {status.saved.answeredCount > 0
                                ? `${status.saved.answeredCount} / ${status.saved.totalGradable} soru cevaplandı`
                                : "Yarım bırakılan çalışma"}
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg sm:text-xl font-bold text-[#1C2422] group-hover:text-[#0F6B6E] transition-colors leading-snug break-words">
                          {unit.title}
                        </h3>

                        {unit.subtitle && (
                          <p className="mt-1 text-sm sm:text-[15px] text-[#5A6562] leading-relaxed">
                            {unit.subtitle}
                          </p>
                        )}

                        {summaryParts.length > 0 && (
                          <p className="mt-2.5 text-xs sm:text-sm text-[#5A6562]">
                            {summaryParts.join("  ·  ")}
                          </p>
                        )}

                        {/* Calm thin progress track on cards in progress */}
                        {status.kind === "in_progress" && (
                          <div className="mt-3.5 max-w-md">
                            <div
                              className="w-full h-1.5 rounded-full bg-[#ECEAE3] overflow-hidden"
                              role="progressbar"
                              aria-valuenow={status.saved.answeredCount}
                              aria-valuemin={0}
                              aria-valuemax={status.saved.totalGradable}
                              aria-label={`${unit.title} ilerleme durumu`}
                            >
                              <div
                                className="h-full rounded-full bg-[#0F6B6E] transition-all duration-300"
                                style={{ width: `${progressRatio}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="sm:shrink-0 pt-3 sm:pt-0 border-t sm:border-t-0 border-[#ECEAE3]">
                        {status.kind === "completed" ? (
                          <span className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#0F6B6E]/30 bg-[#EDF5F5] group-hover:bg-[#0F6B6E] text-[#0F6B6E] group-hover:text-white text-sm font-semibold transition-colors whitespace-nowrap tabular-nums">
                            Tekrar Çöz (%{status.completion.scorePercent})
                            <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        ) : status.kind === "in_progress" ? (
                          <span className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] group-hover:bg-[#0B5558] text-white text-sm font-semibold transition-colors whitespace-nowrap">
                            Devam Et
                            <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        ) : (
                          <span className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] group-hover:bg-[#0B5558] text-white text-sm font-semibold transition-colors whitespace-nowrap">
                            Başla
                            <ArrowRight className="w-4 h-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-[#E6E4DD] text-xs text-[#5A6562] flex items-center justify-between gap-4">
        <span className="truncate">{settings.teacherName} · Özel Ders Çalışma Defteri</span>
        <span className="whitespace-nowrap shrink-0">{settings.gradeLabel}</span>
      </footer>
    </div>
  );
}
