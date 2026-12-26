"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  Square,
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
import {
  isSpeechSupported,
  speakEnglish,
  stopSpeaking,
  warmUpVoices,
} from "@/lib/speech";

type SectionKey = "vocabulary" | "grammar" | "fillBlanks" | "multipleChoice" | "reading";

interface SavedProgress {
  fillAnswers: Record<string, string[]>;
  mcAnswers: Record<string, number>;
  tfAnswers: Record<string, boolean>;
  rqAnswers: Record<string, string>;
  submitted?: boolean;
  inRetry?: boolean;
  updatedAt?: string;
}

const EMPTY_PROGRESS: SavedProgress = {
  fillAnswers: {},
  mcAnswers: {},
  tfAnswers: {},
  rqAnswers: {},
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeParseProgress(raw: string | null): SavedProgress {
  if (!raw) return EMPTY_PROGRESS;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) return EMPTY_PROGRESS;

    const fillAnswers: Record<string, string[]> = {};
    if (isPlainObject(parsed.fillAnswers)) {
      for (const [k, v] of Object.entries(parsed.fillAnswers)) {
        if (Array.isArray(v)) {
          fillAnswers[k] = v.map((item) => (typeof item === "string" ? item : ""));
        }
      }
    }

    const mcAnswers: Record<string, number> = {};
    if (isPlainObject(parsed.mcAnswers)) {
      for (const [k, v] of Object.entries(parsed.mcAnswers)) {
        if (typeof v === "number" && Number.isInteger(v) && v >= 0) {
          mcAnswers[k] = v;
        }
      }
    }

    const tfAnswers: Record<string, boolean> = {};
    if (isPlainObject(parsed.tfAnswers)) {
      for (const [k, v] of Object.entries(parsed.tfAnswers)) {
        if (typeof v === "boolean") {
          tfAnswers[k] = v;
        }
      }
    }

    const rqAnswers: Record<string, string> = {};
    if (isPlainObject(parsed.rqAnswers)) {
      for (const [k, v] of Object.entries(parsed.rqAnswers)) {
        if (typeof v === "string") {
          rqAnswers[k] = v;
        }
      }
    }

    return {
      fillAnswers,
      mcAnswers,
      tfAnswers,
      rqAnswers,
      submitted: parsed.submitted === true,
      inRetry: parsed.inRetry === true,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : undefined,
    };
  } catch {
    return EMPTY_PROGRESS;
  }
}

function hasAnyStoredAnswer(p: SavedProgress): boolean {
  const hasFill = Object.values(p.fillAnswers).some((arr) =>
    arr.some((val) => val.trim().length > 0)
  );
  if (hasFill) return true;
  if (Object.keys(p.mcAnswers).length > 0) return true;
  if (Object.keys(p.tfAnswers).length > 0) return true;
  if (Object.values(p.rqAnswers).some((val) => val.trim().length > 0)) return true;
  return false;
}

function safeSaveCompletion(
  unitId: string,
  entry: {
    scorePercent: number;
    correctCount: number;
    totalQuestions: number;
    completedAt: string;
  }
): void {
  try {
    const prevRaw = localStorage.getItem("ozelders_completions_v1");
    let prevMap: Record<string, unknown> = {};
    if (prevRaw) {
      const parsed: unknown = JSON.parse(prevRaw);
      if (isPlainObject(parsed)) {
        prevMap = parsed;
      }
    }
    prevMap[unitId] = entry;
    localStorage.setItem("ozelders_completions_v1", JSON.stringify(prevMap));
  } catch {
    // ignore storage quota or privacy-mode errors
  }
}

export default function StudentUnitPlayer({
  unit,
  settings,
  isPreview = false,
}: {
  unit: HomeworkUnit;
  settings: SiteSettings;
  isPreview?: boolean;
}) {
  const isTurkishUnit = unit.language === "tr";

  const sections = useMemo(() => {
    const list: { key: SectionKey; label: string }[] = [];
    if (unit.vocabulary.length > 0) {
      list.push({
        key: "vocabulary",
        label: isTurkishUnit ? "Kavramlar" : "Kelimeler",
      });
    }
    if (unit.grammar.length > 0) list.push({ key: "grammar", label: "Konu Özeti" });
    if (unit.fillBlanks.length > 0) list.push({ key: "fillBlanks", label: "Boşluk Doldurma" });
    if (unit.multipleChoice.length > 0) list.push({ key: "multipleChoice", label: "Test" });
    if (unit.reading) list.push({ key: "reading", label: "Okuma" });
    return list;
  }, [unit, isTurkishUnit]);

  const [activeSection, setActiveSection] = useState<SectionKey>(
    sections[0]?.key || "vocabulary"
  );

  // Audio playback state
  const [speechSupported, setSpeechSupported] = useState(false);
  const [playingId, setPlayingId] = useState<string | null>(null);

  // Vocabulary self-quiz toggle
  const [hideMeanings, setHideMeanings] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  // Answers state
  const [progress, setProgress] = useState<SavedProgress>(EMPTY_PROGRESS);
  const [focusedBlank, setFocusedBlank] = useState<{ itemId: string; blankIdx: number } | null>(
    null
  );

  // Pre-submit confirmation & Submission / Grading state
  const [showUnansweredConfirm, setShowUnansweredConfirm] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submissionSync, setSubmissionSync] = useState<"idle" | "sending" | "saved" | "failed">(
    "idle"
  );
  const [syncErrorMsg, setSyncErrorMsg] = useState<string | null>(null);
  const [results, setResults] = useState<{
    total: number;
    correct: number;
    percent: number;
    details: SubmissionDetail[];
  } | null>(null);

  const storageKey = `ozelders_progress_${unit.id}`;
  const hydratedKeyRef = useRef<string | null>(null);
  const inRetryRef = useRef(false);
  const firstSectionKeyRef = useRef<SectionKey>(sections[0]?.key || "vocabulary");
  firstSectionKeyRef.current = sections[0]?.key || "vocabulary";

  // Detect Web Speech API support on client mount (enabled for English units)
  const canUseEnglishSpeech = speechSupported && !isTurkishUnit;

  useEffect(() => {
    const supported = isSpeechSupported();
    setSpeechSupported(supported);
    if (supported) {
      warmUpVoices();
    }
    return () => {
      stopSpeaking();
    };
  }, []);

  // Reset UI & load saved progress safely whenever the unit changes
  useEffect(() => {
    stopSpeaking();
    setPlayingId(null);
    setActiveSection(firstSectionKeyRef.current);
    setHideMeanings(false);
    setRevealedIds({});
    setFocusedBlank(null);
    setShowUnansweredConfirm(false);
    setSubmitted(false);
    setSubmitting(false);
    setSubmissionSync("idle");
    setSyncErrorMsg(null);
    setResults(null);
    inRetryRef.current = false;

    hydratedKeyRef.current = null;
    if (!isPreview) {
      try {
        const raw = localStorage.getItem(storageKey);
        const loaded = safeParseProgress(raw);
        inRetryRef.current = Boolean(loaded.inRetry);
        setProgress(loaded);
      } catch {
        setProgress(EMPTY_PROGRESS);
      }
    } else {
      setProgress(EMPTY_PROGRESS);
    }
    hydratedKeyRef.current = storageKey;
  }, [storageKey, isPreview]);

  // Persist progress locally only after hydration for this unit
  useEffect(() => {
    if (isPreview || hydratedKeyRef.current !== storageKey) return;
    try {
      if (hasAnyStoredAnswer(progress)) {
        localStorage.setItem(storageKey, JSON.stringify(progress));
      } else {
        localStorage.removeItem(storageKey);
      }
    } catch {
      // ignore storage errors
    }
  }, [progress, storageKey, isPreview]);

  const effectiveSection: SectionKey = sections.some((s) => s.key === activeSection)
    ? activeSection
    : sections[0]?.key || "vocabulary";

  // Per-section progress & post-submit mistake stats
  const sectionStats = useMemo(() => {
    const stats: Record<
      SectionKey,
      { total: number; answered: number; wrongCount: number }
    > = {
      vocabulary: { total: 0, answered: 0, wrongCount: 0 },
      grammar: { total: 0, answered: 0, wrongCount: 0 },
      fillBlanks: { total: unit.fillBlanks.length, answered: 0, wrongCount: 0 },
      multipleChoice: { total: unit.multipleChoice.length, answered: 0, wrongCount: 0 },
      reading: {
        total: unit.reading
          ? unit.reading.trueFalse.length + unit.reading.questions.length
          : 0,
        answered: 0,
        wrongCount: 0,
      },
    };

    for (const item of unit.fillBlanks) {
      const vals = progress.fillAnswers[item.id] || [];
      const blanks = countBlanks(item.sentence);
      if (vals.length >= blanks && vals.slice(0, blanks).every((v) => v.trim().length > 0)) {
        stats.fillBlanks.answered++;
      }
    }

    for (const item of unit.multipleChoice) {
      if (progress.mcAnswers[item.id] !== undefined) {
        stats.multipleChoice.answered++;
      }
    }

    if (unit.reading) {
      for (const tf of unit.reading.trueFalse) {
        if (progress.tfAnswers[tf.id] !== undefined) {
          stats.reading.answered++;
        }
      }
      for (const q of unit.reading.questions) {
        if ((progress.rqAnswers[q.id] || "").trim().length > 0) {
          stats.reading.answered++;
        }
      }
    }

    if (results) {
      for (const d of results.details) {
        if (d.isCorrect) continue;
        if (d.section === "fillBlank") stats.fillBlanks.wrongCount++;
        else if (d.section === "multipleChoice") stats.multipleChoice.wrongCount++;
        else if (d.section === "readingTF" || d.section === "readingQ") {
          stats.reading.wrongCount++;
        }
      }
    }

    return stats;
  }, [unit, progress, results]);

  const totalGradable =
    sectionStats.fillBlanks.total +
    sectionStats.multipleChoice.total +
    sectionStats.reading.total;

  const answeredCount =
    sectionStats.fillBlanks.answered +
    sectionStats.multipleChoice.answered +
    sectionStats.reading.answered;

  const unansweredCount = Math.max(0, totalGradable - answeredCount);

  const progressPercent =
    totalGradable > 0 ? Math.round((answeredCount / totalGradable) * 100) : 0;

  const activeIdx = sections.findIndex((s) => s.key === effectiveSection);

  // Track which word-bank words are currently placed in blanks (frequency-aware)
  const usedWordCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of unit.fillBlanks) {
      const blanks = countBlanks(item.sentence);
      const vals = progress.fillAnswers[item.id] || [];
      for (let i = 0; i < blanks; i++) {
        const norm = (vals[i] || "").trim().toLowerCase();
        if (norm) {
          counts[norm] = (counts[norm] || 0) + 1;
        }
      }
    }
    return counts;
  }, [unit.fillBlanks, progress.fillAnswers]);

  const focusedBlankQuestionNum = useMemo(() => {
    if (!focusedBlank) return null;
    const idx = unit.fillBlanks.findIndex((item) => item.id === focusedBlank.itemId);
    return idx >= 0 ? idx + 1 : null;
  }, [focusedBlank, unit.fillBlanks]);

  const sectionsWithMistakes = useMemo(() => {
    if (!submitted || !results) return [];
    return sections
      .filter((s) => sectionStats[s.key].wrongCount > 0)
      .map((s) => ({
        key: s.key,
        label: s.label,
        wrongCount: sectionStats[s.key].wrongCount,
      }));
  }, [submitted, results, sections, sectionStats]);

  const sectionsWithUnanswered = useMemo(() => {
    return sections
      .filter((s) => sectionStats[s.key].total > sectionStats[s.key].answered)
      .map((s) => ({
        key: s.key,
        label: s.label,
        missing: sectionStats[s.key].total - sectionStats[s.key].answered,
      }));
  }, [sections, sectionStats]);

  const detailByKey = useMemo(() => {
    const map: Record<string, SubmissionDetail> = {};
    if (results) {
      for (const d of results.details) {
        map[`${d.section}:${d.questionId}`] = d;
      }
    }
    return map;
  }, [results]);

  function handleToggleSpeak(id: string, text: string, rate = 0.88) {
    if (!speechSupported) return;
    if (playingId === id) {
      stopSpeaking();
      setPlayingId(null);
      return;
    }
    setPlayingId(id);
    const started = speakEnglish(text, {
      rate,
      onEnd: () => setPlayingId((curr) => (curr === id ? null : curr)),
      onError: () => setPlayingId((curr) => (curr === id ? null : curr)),
    });
    if (!started) {
      setPlayingId(null);
    }
  }

  function goToSection(key: SectionKey) {
    stopSpeaking();
    setPlayingId(null);
    setShowUnansweredConfirm(false);
    setActiveSection(key);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function mutateProgress(updater: (prev: SavedProgress) => SavedProgress) {
    if (submitted) return;
    setShowUnansweredConfirm(false);
    setProgress((prev) => {
      const next = updater(prev);
      return {
        ...next,
        submitted: false,
        inRetry: inRetryRef.current || prev.inRetry || false,
        updatedAt: new Date().toISOString(),
      };
    });
  }

  function updateFillBlank(itemId: string, blankIdx: number, value: string) {
    mutateProgress((prev) => {
      const existing = [...(prev.fillAnswers[itemId] || [])];
      existing[blankIdx] = value;
      return {
        ...prev,
        fillAnswers: { ...prev.fillAnswers, [itemId]: existing },
      };
    });
  }

  function findNextEmptyBlank(
    fromItemId?: string,
    fromBlankIdx?: number
  ): { itemId: string; blankIdx: number } | null {
    const flat: { itemId: string; blankIdx: number }[] = [];
    for (const item of unit.fillBlanks) {
      const blanks = countBlanks(item.sentence);
      for (let b = 0; b < blanks; b++) {
        flat.push({ itemId: item.id, blankIdx: b });
      }
    }
    if (flat.length === 0) return null;

    const startIdx =
      fromItemId !== undefined && fromBlankIdx !== undefined
        ? flat.findIndex(
            (slot) => slot.itemId === fromItemId && slot.blankIdx === fromBlankIdx
          )
        : -1;

    for (let offset = 1; offset <= flat.length; offset++) {
      const candidate = flat[(startIdx + offset) % flat.length];
      if (candidate.itemId === fromItemId && candidate.blankIdx === fromBlankIdx) {
        continue;
      }
      const vals = progress.fillAnswers[candidate.itemId] || [];
      if (!(vals[candidate.blankIdx] || "").trim()) {
        return candidate;
      }
    }
    return null;
  }

  function handleWordChipTap(word: string) {
    if (submitted) return;
    if (focusedBlank) {
      updateFillBlank(focusedBlank.itemId, focusedBlank.blankIdx, word);
      const next = findNextEmptyBlank(focusedBlank.itemId, focusedBlank.blankIdx);
      setFocusedBlank(next);
      return;
    }
    const firstEmpty = findNextEmptyBlank();
    if (firstEmpty) {
      updateFillBlank(firstEmpty.itemId, firstEmpty.blankIdx, word);
      setFocusedBlank(findNextEmptyBlank(firstEmpty.itemId, firstEmpty.blankIdx));
    }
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
        const trueLabel = isTurkishUnit ? "Doğru" : "Doğru (True)";
        const falseLabel = isTurkishUnit ? "Yanlış" : "Yanlış (False)";
        details.push({
          section: "readingTF",
          questionId: tf.id,
          prompt: tf.statement,
          studentAnswer:
            chosen === undefined ? "(Boş)" : chosen ? trueLabel : falseLabel,
          correctAnswer: tf.answer ? trueLabel : falseLabel,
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
            isCorrect: rawAns === correctText.trim(),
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

  async function sendSubmissionToTeacher(details: SubmissionDetail[]) {
    if (isPreview || submissionSync === "sending") return;
    setSubmissionSync("sending");
    setSyncErrorMsg(null);
    try {
      const res = await fetch("/api/student/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unitId: unit.id, details }),
      });
      if (res.ok) {
        setSubmissionSync("saved");
      } else {
        setSubmissionSync("failed");
        setSyncErrorMsg(
          `Notun bu cihazda hesaplandı ancak ${settings.teacherName}'ya iletilemedi. Bağlantını kontrol edip tekrar gönderebilirsin.`
        );
      }
    } catch {
      setSubmissionSync("failed");
      setSyncErrorMsg(
        `İnternet bağlantısı kurulamadığı için notun şu an sadece bu cihazda görünüyor. Bağlantı geldiğinde ${settings.teacherName}'ya tekrar gönderebilirsin.`
      );
    }
  }

  function handleSubmitClick() {
    if (submitting || totalGradable === 0) return;
    if (unansweredCount > 0 && !showUnansweredConfirm) {
      setShowUnansweredConfirm(true);
      return;
    }
    void performSubmit();
  }

  async function performSubmit() {
    if (submitting || totalGradable === 0) return;
    setSubmitting(true);
    setShowUnansweredConfirm(false);
    stopSpeaking();
    setPlayingId(null);

    const details = evaluateAll();
    const correct = details.filter((d) => d.isCorrect).length;
    const total = details.length;
    const percent = total > 0 ? Math.round((correct / total) * 100) : 0;
    const completedAt = new Date().toISOString();

    setResults({ total, correct, percent, details });
    setSubmitted(true);
    inRetryRef.current = false;
    window.scrollTo({ top: 0, behavior: "smooth" });

    if (!isPreview) {
      safeSaveCompletion(unit.id, {
        scorePercent: percent,
        correctCount: correct,
        totalQuestions: total,
        completedAt,
      });

      setProgress((prev) => ({
        ...prev,
        submitted: true,
        inRetry: false,
        updatedAt: completedAt,
      }));

      await sendSubmissionToTeacher(details);
    }

    setSubmitting(false);
  }

  function handleReset() {
    stopSpeaking();
    setPlayingId(null);
    setSubmitted(false);
    setResults(null);
    setSubmissionSync("idle");
    setSyncErrorMsg(null);
    setShowUnansweredConfirm(false);
    setProgress(EMPTY_PROGRESS);
    setFocusedBlank(null);
    inRetryRef.current = true;
    if (!isPreview) {
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const backHref = isPreview ? "/ogretmen" : "/";

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4]">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-[#F8F7F4]/95 backdrop-blur-sm border-b border-[#E6E4DD]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <Link
            href={backHref}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1C2422] hover:text-[#0F6B6E] min-h-[44px] pr-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>{isPreview ? "Panele Dön" : "Çalışmalar"}</span>
          </Link>

          <div className="flex items-center gap-3 min-w-0">
            {isPreview && (
              <span className="text-xs font-semibold text-[#B45309] bg-[#FEF7EC] border border-[#B45309]/25 px-2.5 py-1 rounded whitespace-nowrap shrink-0">
                Önizleme
              </span>
            )}
            {totalGradable > 0 && (
              <span className="text-xs sm:text-sm font-medium text-[#5A6562] tabular-nums whitespace-nowrap shrink-0">
                {submitted && results ? (
                  <span className="text-[#1E7A4C] font-semibold">
                    {results.correct} / {results.total} doğru
                  </span>
                ) : (
                  <>
                    {answeredCount} / {totalGradable} soru
                  </>
                )}
              </span>
            )}
          </div>
        </div>

        {/* Slim progress indicator */}
        {totalGradable > 0 && (
          <div className="w-full h-[3px] bg-[#E6E4DD]">
            <div
              className={`h-full transition-all duration-300 ${
                submitted || progressPercent === 100 ? "bg-[#1E7A4C]" : "bg-[#0F6B6E]"
              }`}
              style={{ width: `${submitted ? 100 : progressPercent}%` }}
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
          <h1 className="mt-1 text-2xl sm:text-[28px] font-bold tracking-tight text-[#1C2422] leading-tight break-words">
            {unit.title}
          </h1>
          {unit.teacherNote && (
            <div className="mt-4 bg-[#EDF5F5] border-l-[3px] border-[#0F6B6E] rounded-r-lg px-4 py-3 text-sm sm:text-[15px] text-[#1C2422] leading-relaxed">
              <span className="font-semibold text-[#0F6B6E]">
                {settings.teacherName} Notu:{" "}
              </span>
              {unit.teacherNote}
            </div>
          )}
        </div>

        {/* Submission Score Summary Banner */}
        {submitted && results && (
          <div
            className={`mb-6 bg-white border-2 rounded-xl shadow-[0_2px_8px_rgba(28,36,34,0.05)] p-5 sm:p-6 ${
              results.percent === 100 ? "border-[#1E7A4C]" : "border-[#0F6B6E]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="min-w-0">
                <div
                  className={`flex items-center gap-2 font-semibold text-sm ${
                    results.percent === 100 ? "text-[#1E7A4C]" : "text-[#0F6B6E]"
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Çalışma Kontrol Edildi</span>
                </div>
                <p className="mt-1 text-2xl sm:text-3xl font-bold text-[#1C2422] tabular-nums">
                  {results.correct} / {results.total} Doğru{" "}
                  <span
                    className={`text-lg font-semibold ${
                      results.percent === 100 ? "text-[#1E7A4C]" : "text-[#0F6B6E]"
                    }`}
                  >
                    (%{results.percent})
                  </span>
                </p>
                <p className="mt-1.5 text-sm sm:text-[15px] text-[#5A6562] leading-relaxed">
                  {results.percent === 100
                    ? "Tebrikler! Tüm soruları doğru cevapladın."
                    : results.percent >= 85
                      ? "Harika iş çıkardın! Konuyu çok iyi kavramışsın."
                      : results.percent >= 60
                        ? "Güzel gidiyorsun! Aşağıdaki bölümlere dokunarak yanlış yaptığın soruları inceleyebilirsin."
                        : "Hiç sorun değil! Önce Konu Özeti'ne bir daha göz atıp tekrar deneyebilirsin."}
                </p>

                {/* Honest teacher-sync status */}
                {isPreview ? (
                  <p className="mt-2.5 text-xs font-medium text-[#B45309]">
                    Önizleme modundasın — sonuçlar kaydedilmez.
                  </p>
                ) : submissionSync === "sending" ? (
                  <p className="mt-2.5 text-xs font-medium text-[#5A6562]">
                    Sonucun {settings.teacherName}&apos;ya iletiliyor...
                  </p>
                ) : submissionSync === "saved" ? (
                  <p className="mt-2.5 text-xs font-semibold text-[#1E7A4C] inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    Sonucun {settings.teacherName}&apos;ya iletildi.
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D6D3C9] bg-white hover:bg-[#FAF9F6] active:scale-[0.99] text-sm font-semibold text-[#1C2422] whitespace-nowrap shrink-0 cursor-pointer transition-all"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                Tekrar Çöz
              </button>
            </div>

            {/* Honest network failure box with Retry button */}
            {!isPreview && submissionSync === "failed" && (
              <div
                role="alert"
                className="mt-4 pt-4 border-t border-[#E6E4DD] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-[#FEF7EC] border border-[#B45309]/25 rounded-lg p-3.5"
              >
                <div className="flex items-start gap-2.5 text-sm text-[#1C2422]">
                  <AlertCircle className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5" />
                  <p className="leading-snug">{syncErrorMsg}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void sendSubmissionToTeacher(results.details)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg bg-[#B45309] hover:bg-[#92400E] active:scale-[0.99] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all"
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  Sonucu Tekrar Gönder
                </button>
              </div>
            )}

            {/* Quick-jump buttons for sections with mistakes */}
            {sectionsWithMistakes.length > 0 && (
              <div className="mt-4 pt-4 border-t border-[#E6E4DD]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6562] mb-2.5">
                  Yanlış yapılan bölümleri incele
                </p>
                <div className="flex flex-wrap gap-2">
                  {sectionsWithMistakes.map((sec) => (
                    <button
                      key={sec.key}
                      type="button"
                      onClick={() => goToSection(sec.key)}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[44px] rounded-lg border text-sm font-semibold cursor-pointer transition-all active:scale-[0.99] ${
                        effectiveSection === sec.key
                          ? "bg-[#C2412D] border-[#C2412D] text-white"
                          : "bg-[#FDF0EE] border-[#C2412D]/25 text-[#C2412D] hover:bg-[#FAE1DD]"
                      }`}
                    >
                      <span>{sec.label}</span>
                      <span className="tabular-nums opacity-90">
                        · {sec.wrongCount} yanlış
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Empty unit guard */}
        {sections.length === 0 ? (
          <div className="bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-8 text-center">
            <p className="text-base font-semibold text-[#1C2422]">
              Bu çalışmada henüz içerik bulunmuyor.
            </p>
            <Link
              href={backHref}
              className="mt-5 inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {isPreview ? "Panele Dön" : "Çalışmalara Dön"}
            </Link>
          </div>
        ) : (
          <>
            {/* Section Tabs — Clean single-row scrollable on narrow phones */}
            {sections.length > 1 && (
              <nav
                aria-label="Çalışma bölümleri"
                className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar"
              >
                <div className="flex items-center gap-1.5 border-b border-[#E6E4DD] min-w-max">
                  {sections.map((sec, idx) => {
                    const isActive = sec.key === effectiveSection;
                    const stat = sectionStats[sec.key];
                    const isGradableTab = stat.total > 0;
                    const allAnswered = isGradableTab && stat.answered === stat.total;

                    return (
                      <button
                        key={sec.key}
                        type="button"
                        onClick={() => goToSection(sec.key)}
                        aria-current={isActive ? "page" : undefined}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px] ${
                          isActive
                            ? "border-[#0F6B6E] text-[#0F6B6E]"
                            : "border-transparent text-[#5A6562] hover:text-[#1C2422]"
                        }`}
                      >
                        <span className="tabular-nums opacity-60">{`${idx + 1}.`}</span>
                        <span>{sec.label}</span>

                        {isGradableTab && !submitted && (
                          allAnswered ? (
                            <>
                              <Check
                                aria-hidden="true"
                                className="w-3.5 h-3.5 text-[#1E7A4C] shrink-0"
                                strokeWidth={2.6}
                              />
                              <span className="sr-only">Tüm sorular cevaplandı</span>
                            </>
                          ) : (
                            <span
                              className={`text-xs tabular-nums font-medium ${
                                stat.answered > 0 ? "text-[#0F6B6E]" : "text-[#86908D]"
                              }`}
                            >
                              {stat.answered}/{stat.total}
                            </span>
                          )
                        )}

                        {isGradableTab && submitted && results && (
                          stat.wrongCount === 0 ? (
                            <>
                              <Check
                                aria-hidden="true"
                                className="w-3.5 h-3.5 text-[#1E7A4C] shrink-0"
                                strokeWidth={2.6}
                              />
                              <span className="sr-only">Hepsi doğru</span>
                            </>
                          ) : (
                            <span className="text-xs font-semibold tabular-nums text-[#C2412D] bg-[#FDF0EE] px-1.5 py-0.5 rounded">
                              {stat.wrongCount} yanlış
                            </span>
                          )
                        )}
                      </button>
                    );
                  })}
                </div>
              </nav>
            )}

            {/* ==================== 1. VOCABULARY ==================== */}
            {effectiveSection === "vocabulary" && unit.vocabulary.length > 0 && (
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#1C2422]">
                      {isTurkishUnit
                        ? `Temel Kavramlar (${unit.vocabulary.length})`
                        : `Kelimeler (${unit.vocabulary.length})`}
                    </h2>
                    <p className="text-sm text-[#5A6562]">
                      {canUseEnglishSpeech
                        ? "Dinle butonuna basarak İngilizce okunuşunu duyabilirsin."
                        : isTurkishUnit
                          ? "Kartları inceleyerek kavramları ve örnekleri tekrar edebilirsin."
                          : "Kartları okuyarak kelimeleri ve örnek cümleleri tekrar edebilirsin."}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHideMeanings((v) => !v);
                      setRevealedIds({});
                    }}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-lg border text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-[0.99] ${
                      hideMeanings
                        ? "border-[#0F6B6E] bg-[#EDF5F5] text-[#0F6B6E]"
                        : "border-[#D6D3C9] bg-white hover:bg-[#FAF9F6] text-[#1C2422]"
                    }`}
                  >
                    {hideMeanings ? (
                      <>
                        <Eye className="w-4 h-4 shrink-0" />
                        {isTurkishUnit ? "Açıklamaları Göster" : "Anlamları Göster"}
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-4 h-4 text-[#5A6562] shrink-0" />
                        Kendini Test Et
                      </>
                    )}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {unit.vocabulary.map((item) => {
                    const isRevealed = !hideMeanings || Boolean(revealedIds[item.id]);
                    const wordAudioId = `vocab-word-${item.id}`;
                    const exAudioId = `vocab-ex-${item.id}`;
                    const isWordPlaying = playingId === wordAudioId;
                    const isExPlaying = playingId === exAudioId;

                    return (
                      <div
                        key={item.id}
                        className="relative overflow-hidden bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] pl-5 pr-4 py-4 sm:pl-6 sm:pr-5 sm:py-5 flex flex-col justify-between"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 left-0 w-[3px] bg-[#0F6B6E]/25"
                        />
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-xl font-bold text-[#1C2422] tracking-tight break-words min-w-0 pt-1">
                              {item.word}
                            </h3>
                            {canUseEnglishSpeech && (
                              <button
                                type="button"
                                onClick={() => handleToggleSpeak(wordAudioId, item.word)}
                                aria-pressed={isWordPlaying}
                                aria-label={
                                  isWordPlaying
                                    ? `${item.word} sesini durdur`
                                    : `${item.word} okunuşunu dinle`
                                }
                                className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[44px] min-w-[44px] rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
                                  isWordPlaying
                                    ? "bg-[#0F6B6E] text-white"
                                    : "bg-[#EDF5F5] hover:bg-[#DCEEEF] text-[#0F6B6E]"
                                }`}
                              >
                                {isWordPlaying ? (
                                  <>
                                    <Square className="w-3 h-3 fill-current shrink-0" />
                                    <span>Durdur</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Dinle</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          {isRevealed ? (
                            <p className="mt-1.5 text-base font-semibold text-[#0F6B6E]">
                              {item.meaning}
                            </p>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setRevealedIds((prev) => ({ ...prev, [item.id]: true }))
                              }
                              className="mt-2.5 w-full min-h-[44px] px-3 py-2 rounded-lg border border-dashed border-[#D6D3C9] bg-[#FAF9F6] hover:border-[#0F6B6E]/60 hover:text-[#0F6B6E] text-sm font-medium text-[#5A6562] cursor-pointer text-left transition-colors"
                            >
                              {isTurkishUnit
                                ? "Açıklamasını görmek için dokun"
                                : "Türkçesini görmek için dokun"}
                            </button>
                          )}

                          {item.example && (
                            <div className="mt-3 pt-3 border-t border-[#ECEAE3]">
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm sm:text-[15px] text-[#1C2422] leading-relaxed pt-1 min-w-0 break-words">
                                  {item.example}
                                </p>
                                {canUseEnglishSpeech && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSpeak(exAudioId, item.example!)}
                                    aria-pressed={isExPlaying}
                                    aria-label={
                                      isExPlaying
                                        ? "Örnek cümle sesini durdur"
                                        : "Örnek cümleyi dinle"
                                    }
                                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
                                      isExPlaying
                                        ? "bg-[#0F6B6E] text-white"
                                        : "text-[#5A6562] hover:text-[#0F6B6E] hover:bg-[#EDF5F5]"
                                    }`}
                                  >
                                    {isExPlaying ? (
                                      <Square className="w-3.5 h-3.5 fill-current" />
                                    ) : (
                                      <Volume2 className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                              {item.exampleTr && isRevealed && (
                                <p className="mt-1 text-xs sm:text-sm text-[#5A6562] leading-relaxed">
                                  {item.exampleTr}
                                </p>
                              )}
                            </div>
                          )}
                        </div>

                        {item.note && isRevealed && (
                          <p className="mt-3 text-xs sm:text-[13px] text-[#B45309] bg-[#FEF7EC] border-l-2 border-[#B45309] px-2.5 py-1.5 rounded-r">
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
            {effectiveSection === "grammar" && unit.grammar.length > 0 && (
              <section className="space-y-6">
                {unit.grammar.map((g, gIdx) => (
                  <article
                    key={g.id}
                    className="bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-5 sm:p-7 space-y-5"
                  >
                    <div>
                      <p className="text-xs font-bold text-[#0F6B6E] tabular-nums tracking-wider">
                        KONU {String(gIdx + 1).padStart(2, "0")}
                      </p>
                      <h2 className="mt-1 text-xl sm:text-2xl font-bold text-[#1C2422] leading-snug">
                        {g.title}
                      </h2>
                      {g.summary && (
                        <p className="mt-2 text-base text-[#5A6562] leading-relaxed">
                          {g.summary}
                        </p>
                      )}
                    </div>

                    {g.formula && (
                      <div className="bg-[#EDF5F5] border-l-[3px] border-[#0F6B6E] rounded-r-lg px-4 py-3 text-sm sm:text-base font-semibold text-[#1C2422] leading-relaxed">
                        {g.formula}
                      </div>
                    )}

                    {g.table && g.table.headers.length > 0 && (
                      <div className="overflow-x-auto max-w-full rounded-lg border border-[#E6E4DD]">
                        <table className="w-full min-w-[380px] text-left border-collapse text-sm sm:text-[15px]">
                          <thead>
                            <tr className="bg-[#0F6B6E] text-white">
                              {g.table.headers.map((h, i) => (
                                <th key={i} className="py-2.5 px-3.5 font-semibold">
                                  {h}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {g.table.rows.map((row, rIdx) => (
                              <tr
                                key={rIdx}
                                className="border-t border-[#E6E4DD] odd:bg-white even:bg-[#FAF9F6]"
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
                          {isTurkishUnit ? "Çözümlü Örnekler" : "Örnek Cümleler"}
                        </h3>
                        <div className="divide-y divide-[#ECEAE3] border border-[#E6E4DD] rounded-lg bg-[#FAF9F6]">
                          {g.examples.map((ex, eIdx) => {
                            const exId = `grammar-${g.id}-ex-${eIdx}`;
                            const isPlaying = playingId === exId;

                            return (
                              <div
                                key={eIdx}
                                className="p-3.5 sm:px-4 flex items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-base font-semibold text-[#1C2422] leading-snug break-words">
                                    {ex.en}
                                  </p>
                                  {ex.tr && (
                                    <p className="mt-0.5 text-sm text-[#5A6562] leading-snug">
                                      {ex.tr}
                                    </p>
                                  )}
                                </div>
                                {canUseEnglishSpeech && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSpeak(exId, ex.en)}
                                    aria-pressed={isPlaying}
                                    aria-label={
                                      isPlaying ? "Cümle sesini durdur" : "Cümleyi dinle"
                                    }
                                    className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
                                      isPlaying
                                        ? "bg-[#0F6B6E] text-white"
                                        : "text-[#0F6B6E] hover:bg-[#EDF5F5]"
                                    }`}
                                  >
                                    {isPlaying ? (
                                      <Square className="w-3.5 h-3.5 fill-current" />
                                    ) : (
                                      <Volume2 className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {g.tip && (
                      <div className="bg-[#FEF7EC] border-l-[3px] border-[#B45309] rounded-r-lg px-4 py-3 text-sm sm:text-[15px] text-[#1C2422] leading-relaxed">
                        {g.tip}
                      </div>
                    )}
                  </article>
                ))}
              </section>
            )}

            {/* ==================== 3. FILL IN THE BLANKS ==================== */}
            {effectiveSection === "fillBlanks" && unit.fillBlanks.length > 0 && (
              <section className="space-y-4">
                <div>
                  <h2 className="text-lg font-bold text-[#1C2422]">Boşluk Doldurma</h2>
                  <p className="text-sm text-[#5A6562]">
                    Boşluklara doğru kelimeyi yazabilir veya aşağıdaki kelimelere dokunarak
                    yerleştirebilirsin.
                  </p>
                </div>

                {unit.wordBankForBlanks && unit.wordBankForBlanks.length > 0 && !submitted && (
                  <div className="bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6562]">
                        {isTurkishUnit
                          ? "Cevap Bankası (Dokunarak doldur)"
                          : "Kelime Bankası (Dokunarak doldur)"}
                      </p>
                      {focusedBlankQuestionNum !== null && (
                        <span className="text-xs font-semibold text-[#0F6B6E] tabular-nums">
                          Soru {focusedBlankQuestionNum} seçili
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {unit.wordBankForBlanks.map((word, idx) => {
                        const norm = word.trim().toLowerCase();
                        let priorSame = 0;
                        for (let j = 0; j < idx; j++) {
                          if (unit.wordBankForBlanks![j].trim().toLowerCase() === norm) {
                            priorSame++;
                          }
                        }
                        const isUsed = (usedWordCounts[norm] || 0) > priorSame;

                        return (
                          <button
                            key={`${word}-${idx}`}
                            type="button"
                            onClick={() => handleWordChipTap(word)}
                            aria-label={
                              isUsed
                                ? `${word} (kullanıldı, tekrar kullanmak için dokun)`
                                : `${word} kelimesini yerleştir`
                            }
                            className={`px-3.5 py-2 min-h-[44px] rounded-lg border text-sm sm:text-base font-semibold transition-all cursor-pointer active:scale-[0.98] ${
                              isUsed
                                ? "border-[#E6E4DD] bg-[#F3F2EE] text-[#86908D] line-through decoration-[#86908D]/70 hover:bg-[#EDF5F5] hover:border-[#0F6B6E]/60 hover:text-[#1C2422] hover:no-underline"
                                : "border-[#D6D3C9] border-b-2 bg-white hover:bg-[#EDF5F5] hover:border-[#0F6B6E] text-[#1C2422]"
                            }`}
                          >
                            {word}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-3">
                  {unit.fillBlanks.map((item, idx) => {
                    const parts = item.sentence.split(/___+/g);
                    const blanksCount = Math.max(1, parts.length - 1);
                    const vals = progress.fillAnswers[item.id] || [];
                    const graded = detailByKey[`fillBlank:${item.id}`];

                    return (
                      <div
                        key={item.id}
                        className={`bg-white border rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-4 sm:p-5 transition-colors ${
                          graded
                            ? graded.isCorrect
                              ? "border-[#1E7A4C]/50 bg-[#ECF8F1]/40"
                              : "border-[#C2412D]/50 bg-[#FDF0EE]/40"
                            : "border-[#E6E4DD]"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-2.5 shrink-0">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="text-base sm:text-[17px] text-[#1C2422] leading-[2.4] break-words">
                              {parts.map((part, pIdx) => {
                                const currentVal = vals[pIdx] || "";
                                const isFocused =
                                  !submitted &&
                                  focusedBlank?.itemId === item.id &&
                                  focusedBlank?.blankIdx === pIdx;
                                const canClear = !submitted && currentVal.length > 0;

                                return (
                                  <span key={pIdx}>
                                    <span>{part}</span>
                                    {pIdx < blanksCount && (
                                      <span className="inline-flex items-center relative mx-1 my-0.5 max-w-full align-middle">
                                        <input
                                          type="text"
                                          value={currentVal}
                                          disabled={submitted}
                                          autoCapitalize="none"
                                          autoCorrect="off"
                                          spellCheck={false}
                                          placeholder="......"
                                          aria-label={`Soru ${idx + 1} boşluk ${pIdx + 1}`}
                                          onFocus={() =>
                                            setFocusedBlank({
                                              itemId: item.id,
                                              blankIdx: pIdx,
                                            })
                                          }
                                          onChange={(e) =>
                                            updateFillBlank(item.id, pIdx, e.target.value)
                                          }
                                          className={`w-40 sm:w-48 max-w-full min-h-[44px] py-1.5 pl-3 ${
                                            canClear ? "pr-11" : "pr-3"
                                          } rounded-lg border text-base font-semibold focus:outline-none transition-all ${
                                            graded
                                              ? graded.isCorrect
                                                ? "border-[#1E7A4C] text-[#1E7A4C] bg-white"
                                                : "border-[#C2412D] text-[#C2412D] bg-white"
                                              : isFocused
                                                ? "border-[#0F6B6E] ring-2 ring-[#0F6B6E]/25 bg-[#EDF5F5]/60 text-[#0B4F52]"
                                                : "border-[#D6D3C9] bg-[#FAF9F6] text-[#1C2422] hover:border-[#0F6B6E]/50"
                                          }`}
                                        />
                                        {canClear && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              updateFillBlank(item.id, pIdx, "");
                                              setFocusedBlank({
                                                itemId: item.id,
                                                blankIdx: pIdx,
                                              });
                                            }}
                                            aria-label={`Soru ${idx + 1} boşluk ${pIdx + 1} temizle`}
                                            className="absolute right-0 inset-y-0 w-11 flex items-center justify-center cursor-pointer"
                                          >
                                            <span className="w-6 h-6 rounded-full bg-[#ECEAE3] hover:bg-[#FDF0EE] text-[#5A6562] hover:text-[#C2412D] flex items-center justify-center transition-colors">
                                              <X className="w-3.5 h-3.5" />
                                            </span>
                                          </button>
                                        )}
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>

                            {item.hint && (
                              <p className="mt-2 text-xs sm:text-sm text-[#5A6562]">
                                İpucu:{" "}
                                <span className="font-medium text-[#1C2422]">{item.hint}</span>
                              </p>
                            )}

                            {graded && (
                              <div className="mt-3 pt-2.5 border-t border-[#E6E4DD] text-sm">
                                {graded.isCorrect ? (
                                  <p className="font-semibold text-[#1E7A4C] inline-flex items-center gap-1.5">
                                    <Check className="w-4 h-4 shrink-0" /> Doğru!
                                  </p>
                                ) : (
                                  <div className="space-y-1">
                                    <p className="font-semibold text-[#C2412D] inline-flex items-center gap-1.5 flex-wrap">
                                      <X className="w-4 h-4 shrink-0" />
                                      <span>Doğrusu:</span>
                                      <span className="underline underline-offset-2">
                                        {graded.correctAnswer}
                                      </span>
                                    </p>
                                    {item.explanation && (
                                      <p className="text-[#5A6562] leading-relaxed">
                                        {item.explanation}
                                      </p>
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
            {effectiveSection === "multipleChoice" && unit.multipleChoice.length > 0 && (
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
                    const graded = detailByKey[`multipleChoice:${item.id}`];
                    const letters = ["A", "B", "C", "D"];
                    const gridColsClass =
                      item.options.length === 2 || item.options.length === 4
                        ? "sm:grid-cols-2"
                        : "sm:grid-cols-3";

                    return (
                      <div
                        key={item.id}
                        className={`bg-white border rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-4 sm:p-5 transition-colors ${
                          graded
                            ? graded.isCorrect
                              ? "border-[#1E7A4C]/50 bg-[#ECF8F1]/30"
                              : "border-[#C2412D]/50 bg-[#FDF0EE]/30"
                            : "border-[#E6E4DD]"
                        }`}
                      >
                        <div className="flex items-start gap-3 mb-3.5">
                          <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-1 shrink-0">
                            {String(idx + 1).padStart(2, "0")}
                          </span>
                          <p className="text-base sm:text-[17px] font-semibold text-[#1C2422] leading-snug break-words">
                            {item.question}
                          </p>
                        </div>

                        <div className={`grid grid-cols-1 ${gridColsClass} gap-2.5 sm:pl-7`}>
                          {item.options.map((opt, optIdx) => {
                            const isSelected = selected === optIdx;
                            const isCorrectOpt = optIdx === item.correctIndex;

                            let btnClasses =
                              "border-[#E6E4DD] border-b-2 bg-[#FAF9F6] hover:border-[#0F6B6E]/60 text-[#1C2422]";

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
                                aria-pressed={isSelected}
                                onClick={() =>
                                  mutateProgress((prev) => ({
                                    ...prev,
                                    mcAnswers: { ...prev.mcAnswers, [item.id]: optIdx },
                                  }))
                                }
                                className={`w-full text-left px-3.5 py-3 min-h-[48px] rounded-lg border text-sm sm:text-base flex items-center gap-2.5 transition-all cursor-pointer disabled:cursor-default active:scale-[0.99] disabled:active:scale-100 ${btnClasses}`}
                              >
                                <span className="w-6 h-6 rounded border border-current/25 flex items-center justify-center text-xs font-bold shrink-0">
                                  {letters[optIdx] || optIdx + 1}
                                </span>
                                <span className="break-words min-w-0">{opt}</span>
                              </button>
                            );
                          })}
                        </div>

                        {graded && !graded.isCorrect && (
                          <div className="mt-3 sm:ml-7 space-y-1">
                            {selected === undefined && (
                              <p className="text-xs font-semibold text-[#C2412D]">
                                Bu soru boş bırakıldı.
                              </p>
                            )}
                            {item.explanation && (
                              <p className="text-sm text-[#5A6562] bg-[#FDF0EE]/70 px-3 py-2 rounded-lg leading-relaxed">
                                <strong className="text-[#C2412D]">Açıklama: </strong>
                                {item.explanation}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ==================== 5. READING ==================== */}
            {effectiveSection === "reading" && unit.reading && (
              <section className="space-y-6">
                {/* Story Card */}
                <article className="bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-5 sm:p-7">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#0F6B6E]">
                        Okuma Parçası
                      </p>
                      <h2 className="mt-0.5 text-xl sm:text-2xl font-bold text-[#1C2422] leading-snug break-words">
                        {unit.reading.title}
                      </h2>
                    </div>
                    {canUseEnglishSpeech && (
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleSpeak("reading-story", unit.reading!.text, 0.85)
                        }
                        aria-pressed={playingId === "reading-story"}
                        className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-all active:scale-[0.98] ${
                          playingId === "reading-story"
                            ? "bg-[#0F6B6E] text-white"
                            : "bg-[#EDF5F5] hover:bg-[#DCEEEF] text-[#0F6B6E]"
                        }`}
                      >
                        {playingId === "reading-story" ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current shrink-0" />
                            <span>Durdur</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-4 h-4 shrink-0" />
                            <span>Metni Dinle</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>

                  <div className="text-base sm:text-[17px] text-[#1C2422] leading-[1.85] whitespace-pre-line">
                    {unit.reading.text}
                  </div>

                  {unit.reading.vocabularyHelp && unit.reading.vocabularyHelp.length > 0 && (
                    <div className="mt-5 pt-4 border-t border-[#E6E4DD]">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[#5A6562] mb-2">
                        Metinden Yardımcı İfadeler
                      </p>
                      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                        {unit.reading.vocabularyHelp.map((vh, i) => (
                          <span key={i} className="text-[#5A6562]">
                            <strong className="text-[#1C2422]">{vh.word}</strong> ={" "}
                            {vh.meaning}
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
                      {isTurkishUnit
                        ? "A. Metne göre Doğru veya Yanlış seç"
                        : "A. Metne göre Doğru (True) veya Yanlış (False) seç"}
                    </h3>
                    {unit.reading.trueFalse.map((tf, idx) => {
                      const chosen = progress.tfAnswers[tf.id];
                      const graded = detailByKey[`readingTF:${tf.id}`];

                      return (
                        <div
                          key={tf.id}
                          className={`bg-white border rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-4 sm:p-5 transition-colors ${
                            graded
                              ? graded.isCorrect
                                ? "border-[#1E7A4C]/50 bg-[#ECF8F1]/30"
                                : "border-[#C2412D]/50 bg-[#FDF0EE]/30"
                              : "border-[#E6E4DD]"
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-1 shrink-0">
                                {String(idx + 1).padStart(2, "0")}
                              </span>
                              <p className="text-base text-[#1C2422] font-medium leading-snug break-words">
                                {tf.statement}
                              </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2 sm:w-56 shrink-0">
                              {[
                                { val: true, label: isTurkishUnit ? "Doğru" : "True" },
                                { val: false, label: isTurkishUnit ? "Yanlış" : "False" },
                              ].map((opt) => {
                                const isSelected = chosen === opt.val;
                                const isRightOpt = tf.answer === opt.val;

                                let cls =
                                  "border-[#E6E4DD] bg-[#FAF9F6] text-[#1C2422] hover:border-[#0F6B6E]/60";
                                if (!submitted && isSelected) {
                                  cls =
                                    "border-[#0F6B6E] bg-[#EDF5F5] text-[#0B4F52] font-semibold";
                                } else if (submitted && isRightOpt) {
                                  cls =
                                    "border-[#1E7A4C] bg-[#ECF8F1] text-[#1E7A4C] font-semibold";
                                } else if (submitted && isSelected && !isRightOpt) {
                                  cls =
                                    "border-[#C2412D] bg-[#FDF0EE] text-[#C2412D] font-semibold";
                                }

                                return (
                                  <button
                                    key={String(opt.val)}
                                    type="button"
                                    disabled={submitted}
                                    aria-pressed={isSelected}
                                    onClick={() =>
                                      mutateProgress((prev) => ({
                                        ...prev,
                                        tfAnswers: { ...prev.tfAnswers, [tf.id]: opt.val },
                                      }))
                                    }
                                    className={`py-2.5 px-3 min-h-[44px] rounded-lg border border-b-2 text-sm font-medium transition-all cursor-pointer disabled:cursor-default active:scale-[0.98] disabled:active:scale-100 ${cls}`}
                                  >
                                    {opt.label}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {graded && !graded.isCorrect && (
                            <div className="mt-2.5 sm:pl-6 space-y-1">
                              {chosen === undefined && (
                                <p className="text-xs font-semibold text-[#C2412D]">
                                  Bu soru boş bırakıldı.
                                </p>
                              )}
                              {tf.explanation && (
                                <p className="text-sm text-[#5A6562] leading-relaxed">
                                  <strong className="text-[#C2412D]">Açıklama: </strong>
                                  {tf.explanation}
                                </p>
                              )}
                            </div>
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
                      const graded = detailByKey[`readingQ:${q.id}`];
                      const optionGridCols =
                        q.options && (q.options.length === 2 || q.options.length === 4)
                          ? "sm:grid-cols-2"
                          : "sm:grid-cols-3";

                      return (
                        <div
                          key={q.id}
                          className={`bg-white border rounded-xl shadow-[0_1px_2px_rgba(28,36,34,0.04)] p-4 sm:p-5 space-y-3 transition-colors ${
                            graded
                              ? graded.isCorrect
                                ? "border-[#1E7A4C]/50 bg-[#ECF8F1]/30"
                                : "border-[#C2412D]/50 bg-[#FDF0EE]/30"
                              : "border-[#E6E4DD]"
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <span className="text-xs font-bold text-[#0F6B6E] tabular-nums pt-1 shrink-0">
                              {String(idx + 1).padStart(2, "0")}
                            </span>
                            <p className="text-base font-semibold text-[#1C2422] leading-snug break-words">
                              {q.question}
                            </p>
                          </div>

                          {q.options && q.options.length > 0 ? (
                            <div className="sm:pl-6 space-y-2">
                              <div className={`grid grid-cols-1 ${optionGridCols} gap-2`}>
                                {q.options.map((opt, oIdx) => {
                                  const isSelected = answer === opt;
                                  const isRightOpt = oIdx === q.correctIndex;
                                  let cls =
                                    "border-[#E6E4DD] bg-[#FAF9F6] text-[#1C2422] hover:border-[#0F6B6E]/60";
                                  if (!submitted && isSelected) {
                                    cls =
                                      "border-[#0F6B6E] bg-[#EDF5F5] text-[#0B4F52] font-semibold";
                                  } else if (submitted && isRightOpt) {
                                    cls =
                                      "border-[#1E7A4C] bg-[#ECF8F1] text-[#1E7A4C] font-semibold";
                                  } else if (submitted && isSelected && !isRightOpt) {
                                    cls =
                                      "border-[#C2412D] bg-[#FDF0EE] text-[#C2412D] font-semibold";
                                  }

                                  return (
                                    <button
                                      key={oIdx}
                                      type="button"
                                      disabled={submitted}
                                      aria-pressed={isSelected}
                                      onClick={() =>
                                        mutateProgress((prev) => ({
                                          ...prev,
                                          rqAnswers: { ...prev.rqAnswers, [q.id]: opt },
                                        }))
                                      }
                                      className={`px-3.5 py-2.5 min-h-[44px] rounded-lg border border-b-2 text-sm sm:text-base text-left break-words transition-all cursor-pointer disabled:cursor-default active:scale-[0.99] disabled:active:scale-100 ${cls}`}
                                    >
                                      {opt}
                                    </button>
                                  );
                                })}
                              </div>
                              {graded && !graded.isCorrect && !answer.trim() && (
                                <p className="text-xs font-semibold text-[#C2412D]">
                                  Bu soru boş bırakıldı.
                                </p>
                              )}
                            </div>
                          ) : (
                            <div className="sm:pl-6">
                              <div className="relative">
                                <input
                                  type="text"
                                  value={answer}
                                  disabled={submitted}
                                  placeholder="Cevabını buraya yaz..."
                                  autoCapitalize="sentences"
                                  onChange={(e) =>
                                    mutateProgress((prev) => ({
                                      ...prev,
                                      rqAnswers: {
                                        ...prev.rqAnswers,
                                        [q.id]: e.target.value,
                                      },
                                    }))
                                  }
                                  className={`w-full pl-3.5 ${
                                    !submitted && answer.length > 0 ? "pr-11" : "pr-3.5"
                                  } py-2.5 min-h-[46px] rounded-lg border text-base focus:outline-none transition-all ${
                                    graded
                                      ? graded.isCorrect
                                        ? "border-[#1E7A4C] text-[#1E7A4C] bg-white"
                                        : "border-[#C2412D] text-[#C2412D] bg-white"
                                      : "border-[#D6D3C9] bg-[#FAF9F6] text-[#1C2422] focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/20"
                                  }`}
                                />
                                {!submitted && answer.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      mutateProgress((prev) => ({
                                        ...prev,
                                        rqAnswers: { ...prev.rqAnswers, [q.id]: "" },
                                      }))
                                    }
                                    aria-label={`Okuma sorusu ${idx + 1} cevabını temizle`}
                                    className="absolute right-0 inset-y-0 w-11 flex items-center justify-center cursor-pointer"
                                  >
                                    <span className="w-6 h-6 rounded-full bg-[#ECEAE3] hover:bg-[#FDF0EE] text-[#5A6562] hover:text-[#C2412D] flex items-center justify-center transition-colors">
                                      <X className="w-3.5 h-3.5" />
                                    </span>
                                  </button>
                                )}
                              </div>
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

            {/* Pre-submit inline confirmation strip when questions are left blank */}
            {showUnansweredConfirm && !submitted && unansweredCount > 0 && (
              <div
                role="region"
                aria-label="Eksik soru onayı"
                className="mt-6 bg-[#FEF7EC] border border-[#B45309]/30 border-l-4 border-l-[#B45309] rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div>
                  <p className="text-sm sm:text-base font-bold text-[#1C2422]">
                    {unansweredCount} soru boş kaldı — yine de kontrol edelim mi?
                  </p>
                  {sectionsWithUnanswered.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#5A6562]">
                      <span>Boş soru bulunan bölümler:</span>
                      {sectionsWithUnanswered.map((sec) => (
                        <button
                          key={sec.key}
                          type="button"
                          onClick={() => goToSection(sec.key)}
                          className="underline underline-offset-2 font-semibold text-[#B45309] hover:text-[#92400E] cursor-pointer px-1 py-1"
                        >
                          {sec.label} ({sec.missing})
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowUnansweredConfirm(false)}
                    className="w-full sm:w-auto inline-flex items-center justify-center px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D6D3C9] bg-white hover:bg-[#FAF9F6] active:scale-[0.99] text-sm font-semibold text-[#1C2422] cursor-pointer transition-all"
                  >
                    Geri Dön
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void performSubmit()}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#1E7A4C] hover:bg-[#16603B] disabled:opacity-60 active:scale-[0.99] text-white text-sm font-semibold cursor-pointer transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    Evet, Gönder
                  </button>
                </div>
              </div>
            )}

            {/* Bottom Section Navigation & Submit Action */}
            <div className="mt-8 pt-6 border-t border-[#E6E4DD] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                {activeIdx > 0 && (
                  <button
                    type="button"
                    onClick={() => goToSection(sections[activeIdx - 1].key)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 min-h-[48px] rounded-lg border border-[#D6D3C9] bg-white hover:bg-[#FAF9F6] active:scale-[0.99] text-sm font-semibold text-[#1C2422] cursor-pointer transition-all"
                  >
                    <ArrowLeft className="w-4 h-4 shrink-0" />
                    {sections[activeIdx - 1].label}
                  </button>
                )}
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                {activeIdx < sections.length - 1 && (
                  <button
                    type="button"
                    onClick={() => goToSection(sections[activeIdx + 1].key)}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] active:scale-[0.99] text-white text-sm font-semibold cursor-pointer transition-all"
                  >
                    Sonraki: {sections[activeIdx + 1].label}
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </button>
                )}

                {!submitted &&
                  totalGradable > 0 &&
                  (activeIdx === sections.length - 1 || answeredCount === totalGradable) && (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSubmitClick}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-lg bg-[#1E7A4C] hover:bg-[#16603B] disabled:opacity-60 active:scale-[0.99] text-white text-sm sm:text-base font-semibold cursor-pointer transition-all"
                    >
                      <CheckCircle2 className="w-5 h-5 shrink-0" />
                      {submitting ? "Kontrol ediliyor..." : "Ödevi Kontrol Et ve Gönder"}
                    </button>
                  )}

                {/* Natural ending for vocabulary/grammar-only units (0 gradable questions) */}
                {totalGradable === 0 && activeIdx === sections.length - 1 && (
                  <Link
                    href={backHref}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[48px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] active:scale-[0.99] text-white text-sm font-semibold transition-all"
                  >
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    {isPreview ? "Panele Dön" : "Çalışmayı Tamamla"}
                  </Link>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
