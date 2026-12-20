"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, CheckCircle2, Calendar } from "lucide-react";
import { HomeworkUnit, SiteSettings } from "@/lib/types";

interface LocalCompletion {
  scorePercent: number;
  correctCount: number;
  totalQuestions: number;
  completedAt: string;
}

function formatDateTr(iso?: string): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("tr-TR", { day: "numeric", month: "long" });
}

function getUnitSummaryParts(unit: HomeworkUnit): string[] {
  const parts: string[] = [];
  if (unit.vocabulary.length > 0) parts.push(`${unit.vocabulary.length} Kelime`);
  if (unit.grammar.length > 0) parts.push("Konu Özeti");
  if (unit.fillBlanks.length > 0) parts.push(`${unit.fillBlanks.length} Boşluk`);
  if (unit.multipleChoice.length > 0) parts.push(`${unit.multipleChoice.length} Test`);
  if (unit.reading) parts.push("Okuma");
  return parts;
}

export default function StudentHome({
  settings,
  units,
}: {
  settings: SiteSettings;
  units: HomeworkUnit[];
}) {
  const [completions, setCompletions] = useState<Record<string, LocalCompletion>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem("ozelders_completions_v1");
      if (raw) {
        setCompletions(JSON.parse(raw));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const completedCount = units.filter((u) => Boolean(completions[u.id])).length;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Clean single-row student header — ZERO admin links */}
      <header className="sticky top-0 z-20 bg-[#F8F7F4]/95 backdrop-blur-sm border-b border-stone-200/80">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link
            href="/"
            className="flex items-center gap-2.5 min-w-0 shrink-0 focus:outline-none"
          >
            <span className="w-9 h-9 rounded-lg bg-[#0F6B6E] text-white flex items-center justify-center shrink-0">
              <BookOpen className="w-4 h-4" strokeWidth={2.2} />
            </span>
            <span className="font-bold text-base sm:text-lg tracking-tight text-[#1C2422] whitespace-nowrap">
              {settings.studentName}
              <span className="text-stone-400 font-normal mx-1.5">/</span>
              <span className="font-semibold text-[#0F6B6E]">İngilizce</span>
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
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#1C2422]">
            Merhaba {settings.studentName},
          </h1>
          <p className="mt-2 text-base text-[#5A6562] leading-relaxed max-w-xl">
            {settings.welcomeNote}
          </p>

          {units.length > 0 && (
            <div className="mt-5 pt-4 border-t border-stone-200/90 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-[#5A6562]">
              <span>
                Toplam <strong className="text-[#1C2422] font-semibold">{units.length}</strong> çalışma
              </span>
              <span>
                Tamamlanan{" "}
                <strong className="text-[#0F6B6E] font-semibold">
                  {completedCount} / {units.length}
                </strong>
              </span>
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
            <div className="bg-white border border-stone-200 rounded-xl p-8 sm:p-10 text-center">
              <p className="text-base font-semibold text-[#1C2422]">
                Şu an bekleyen bir ödev yok.
              </p>
              <p className="mt-1.5 text-sm text-[#5A6562]">
                {settings.teacherName} yeni bir çalışma eklediğinde burada görünecek.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {units.map((unit, index) => {
                const summaryParts = getUnitSummaryParts(unit);
                const completion = completions[unit.id];
                const dueLabel = formatDateTr(unit.dueDate);
                const num = String(index + 1).padStart(2, "0");

                return (
                  <Link
                    key={unit.id}
                    href={`/calisma/${unit.id}`}
                    className="group block bg-white border border-stone-200 hover:border-[#0F6B6E]/60 rounded-xl p-5 sm:p-6 transition-colors active:bg-stone-50"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#5A6562] mb-1.5">
                          <span className="font-bold text-[#0F6B6E] tabular-nums">
                            {num}
                          </span>
                          <span>{unit.topicTag}</span>
                          {dueLabel && (
                            <span className="inline-flex items-center gap-1 text-[#B45309]">
                              <Calendar className="w-3.5 h-3.5" />
                              Son gün: {dueLabel}
                            </span>
                          )}
                          {completion && (
                            <span className="inline-flex items-center gap-1 text-[#1E7A4C] font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Tamamlandı (%{completion.scorePercent})
                            </span>
                          )}
                        </div>

                        <h3 className="text-lg sm:text-xl font-bold text-[#1C2422] group-hover:text-[#0F6B6E] transition-colors leading-snug">
                          {unit.title}
                        </h3>

                        {unit.subtitle && (
                          <p className="mt-1 text-sm sm:text-[15px] text-[#5A6562] leading-relaxed">
                            {unit.subtitle}
                          </p>
                        )}

                        {summaryParts.length > 0 && (
                          <p className="mt-3 text-xs sm:text-sm text-[#5A6562]">
                            {summaryParts.join("  ·  ")}
                          </p>
                        )}
                      </div>

                      <div className="sm:shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                        <span className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] group-hover:bg-[#0B5558] text-white text-sm font-semibold transition-colors whitespace-nowrap">
                          {completion ? "Tekrar Çöz" : "Başla"}
                          <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </main>

      <footer className="max-w-3xl w-full mx-auto px-4 sm:px-6 py-6 border-t border-stone-200/70 text-xs text-[#5A6562] flex items-center justify-between gap-4">
        <span>{settings.teacherName} • Özel Ders Çalışma Defteri</span>
        <span className="whitespace-nowrap">{settings.gradeLabel}</span>
      </footer>
    </div>
  );
}
