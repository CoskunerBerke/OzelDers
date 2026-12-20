"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Plus,
  Save,
  Table2,
  Trash2,
  X,
} from "lucide-react";
import {
  FillBlankItem,
  GrammarSection,
  GrammarTable,
  HomeworkUnit,
  MultipleChoiceItem,
  ReadingPassage,
  ReadingQuestionItem,
  VocabItem,
} from "@/lib/types";

type EditorTab =
  | "general"
  | "vocabulary"
  | "grammar"
  | "fillBlanks"
  | "multipleChoice"
  | "reading";

interface ValidationIssue {
  tab: EditorTab;
  message: string;
  itemId?: string;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

const INPUT_CLASS =
  "w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] text-base text-[#1C2422] placeholder:text-[#5A6562]/60 focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15 transition-colors";

const INPUT_WHITE_CLASS =
  "w-full px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white text-base text-[#1C2422] placeholder:text-[#5A6562]/60 focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15 transition-colors";

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

function moveItem<T>(list: T[], fromIdx: number, toIdx: number): T[] {
  if (toIdx < 0 || toIdx >= list.length || fromIdx === toIdx) return list;
  const copy = [...list];
  const [moved] = copy.splice(fromIdx, 1);
  copy.splice(toIdx, 0, moved);
  return copy;
}

function removeOptionSafely(
  options: string[],
  correctIndex: number,
  removeIdx: number
): { options: string[]; correctIndex: number } {
  if (options.length <= 2) return { options, correctIndex };
  const nextOptions = options.filter((_, i) => i !== removeIdx);
  let nextCorrect = correctIndex;
  if (removeIdx < correctIndex) {
    nextCorrect = correctIndex - 1;
  } else if (removeIdx === correctIndex) {
    nextCorrect = Math.min(removeIdx, nextOptions.length - 1);
  }
  nextCorrect = Math.max(0, Math.min(nextCorrect, nextOptions.length - 1));
  return { options: nextOptions, correctIndex: nextCorrect };
}

function hasReadingContent(reading?: ReadingPassage): boolean {
  if (!reading) return false;
  return Boolean(
    reading.text.trim() ||
      reading.trueFalse.length > 0 ||
      reading.questions.length > 0 ||
      (reading.vocabularyHelp && reading.vocabularyHelp.length > 0)
  );
}

function countSentenceBlanks(sentence: string): number {
  return (sentence.match(/___/g) || []).length;
}

function validateUnit(u: HomeworkUnit): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  if (!u.title.trim()) {
    issues.push({
      tab: "general",
      itemId: "unit-title",
      message: "Ünite başlığı boş bırakılamaz.",
    });
  }

  u.vocabulary.forEach((v, idx) => {
    const label = `Kelime ${String(idx + 1).padStart(2, "0")}`;
    if (!v.word.trim() || !v.meaning.trim()) {
      issues.push({
        tab: "vocabulary",
        itemId: v.id,
        message: `${label}: İngilizce kelime ve Türkçe anlamı doldurulmalı.`,
      });
    }
  });

  u.grammar.forEach((g, idx) => {
    const label = `Konu ${String(idx + 1).padStart(2, "0")}`;
    if (!g.title.trim()) {
      issues.push({
        tab: "grammar",
        itemId: g.id,
        message: `${label}: Konu başlığı boş bırakılamaz.`,
      });
    }
    if (g.table && g.table.headers.every((h) => !h.trim())) {
      issues.push({
        tab: "grammar",
        itemId: g.id,
        message: `${label}: Tabloda en az bir sütun başlığı girilmeli.`,
      });
    }
  });

  u.fillBlanks.forEach((fb, idx) => {
    const label = `Boşluk ${String(idx + 1).padStart(2, "0")}`;
    const blankCount = countSentenceBlanks(fb.sentence);
    if (!fb.sentence.trim()) {
      issues.push({
        tab: "fillBlanks",
        itemId: fb.id,
        message: `${label}: Soru cümlesi boş bırakılamaz.`,
      });
    } else if (blankCount === 0) {
      issues.push({
        tab: "fillBlanks",
        itemId: fb.id,
        message: `${label}: Cümlede boşluk için en az bir ___ bulunmalı.`,
      });
    }
    if (fb.answers.length === 0 || fb.answers.some((a) => !a.trim())) {
      issues.push({
        tab: "fillBlanks",
        itemId: fb.id,
        message: `${label}: Doğru cevap alanı boş bırakılamaz.`,
      });
    } else if (blankCount > 0 && fb.answers.length !== blankCount) {
      issues.push({
        tab: "fillBlanks",
        itemId: fb.id,
        message: `${label}: Cümlede ${blankCount} adet ___ var, ${fb.answers.length} cevap girilmiş.`,
      });
    }
  });

  u.multipleChoice.forEach((mc, idx) => {
    const label = `Test ${String(idx + 1).padStart(2, "0")}`;
    if (!mc.question.trim()) {
      issues.push({
        tab: "multipleChoice",
        itemId: mc.id,
        message: `${label}: Soru metni boş bırakılamaz.`,
      });
    }
    if (mc.options.length < 2) {
      issues.push({
        tab: "multipleChoice",
        itemId: mc.id,
        message: `${label}: En az 2 şık olmalı.`,
      });
    } else if (mc.options.some((o) => !o.trim())) {
      issues.push({
        tab: "multipleChoice",
        itemId: mc.id,
        message: `${label}: Tüm şıklar doldurulmalı (boş şık var).`,
      });
    }
    if (mc.correctIndex < 0 || mc.correctIndex >= mc.options.length) {
      issues.push({
        tab: "multipleChoice",
        itemId: mc.id,
        message: `${label}: Geçerli bir doğru şık seçilmeli.`,
      });
    }
  });

  if (hasReadingContent(u.reading) && u.reading) {
    const r = u.reading;
    if (!r.text.trim()) {
      issues.push({
        tab: "reading",
        itemId: "reading-text",
        message: "Okuma: Sorular veya ifadeler eklendi ancak okuma metni boş.",
      });
    }

    (r.vocabularyHelp || []).forEach((vh, idx) => {
      if (!vh.word.trim() || !vh.meaning.trim()) {
        issues.push({
          tab: "reading",
          itemId: `vh-${idx}`,
          message: `Okuma Yardımcı İfade ${idx + 1}: İngilizce ifade ve Türkçe anlamı doldurulmalı.`,
        });
      }
    });

    r.trueFalse.forEach((tf, idx) => {
      if (!tf.statement.trim()) {
        issues.push({
          tab: "reading",
          itemId: tf.id,
          message: `Okuma True/False ${idx + 1}: Cümle boş bırakılamaz.`,
        });
      }
    });

    r.questions.forEach((q, idx) => {
      const label = `Okuma Sorusu ${idx + 1}`;
      if (!q.question.trim()) {
        issues.push({
          tab: "reading",
          itemId: q.id,
          message: `${label}: Soru metni boş bırakılamaz.`,
        });
      }
      const isMc = Array.isArray(q.options) && q.options.length > 0;
      if (isMc && q.options) {
        if (q.options.length < 2 || q.options.some((o) => !o.trim())) {
          issues.push({
            tab: "reading",
            itemId: q.id,
            message: `${label}: Çoktan seçmeli tüm şıklar doldurulmalı.`,
          });
        }
        const ci = q.correctIndex ?? -1;
        if (ci < 0 || ci >= q.options.length) {
          issues.push({
            tab: "reading",
            itemId: q.id,
            message: `${label}: Doğru şık seçilmeli.`,
          });
        }
      } else {
        const hasSample = Boolean(q.sampleAnswer?.trim());
        const hasKeywords = Boolean(
          q.acceptedKeywords && q.acceptedKeywords.some((k) => k.trim())
        );
        if (!hasSample && !hasKeywords) {
          issues.push({
            tab: "reading",
            itemId: q.id,
            message: `${label}: Kısa yazılı cevap için örnek cevap girilmeli.`,
          });
        }
      }
    });
  }

  return issues;
}

function buildKeywordsDraftMap(reading?: ReadingPassage): Record<string, string> {
  const map: Record<string, string> = {};
  if (!reading) return map;
  for (const q of reading.questions) {
    if (q.acceptedKeywords && q.acceptedKeywords.length > 0) {
      map[q.id] = q.acceptedKeywords.join(" | ");
    }
  }
  return map;
}

function cleanUnitForSave(raw: HomeworkUnit): HomeworkUnit {
  const cleaned: HomeworkUnit = {
    ...raw,
    title: raw.title.trim(),
    subtitle: raw.subtitle.trim(),
    topicTag: raw.topicTag.trim(),
    teacherNote: raw.teacherNote?.trim() || "",
    wordBankForBlanks: (raw.wordBankForBlanks || [])
      .map((w) => w.trim())
      .filter(Boolean),
    vocabulary: raw.vocabulary.map((v) => ({
      ...v,
      word: v.word.trim(),
      meaning: v.meaning.trim(),
      example: v.example.trim(),
      exampleTr: v.exampleTr?.trim() || undefined,
      note: v.note?.trim() || undefined,
    })),
    grammar: raw.grammar.map((g) => ({
      ...g,
      title: g.title.trim(),
      summary: g.summary.trim(),
      formula: g.formula?.trim() || undefined,
      tip: g.tip?.trim() || undefined,
      examples: g.examples.filter((ex) => ex.en.trim() || ex.tr.trim()),
      table: g.table
        ? {
            headers: g.table.headers.map((h) => h.trim()),
            rows: g.table.rows.map((row) => row.map((cell) => cell.trim())),
          }
        : undefined,
    })),
    fillBlanks: raw.fillBlanks.map((fb) => ({
      ...fb,
      sentence: fb.sentence.trim(),
      hint: fb.hint?.trim() || undefined,
      answers: fb.answers.map((a) => a.trim()),
      explanation: fb.explanation?.trim() || undefined,
    })),
    multipleChoice: raw.multipleChoice.map((mc) => ({
      ...mc,
      question: mc.question.trim(),
      options: mc.options.map((o) => o.trim()),
      correctIndex: Math.max(0, Math.min(mc.correctIndex, mc.options.length - 1)),
      explanation: mc.explanation?.trim() || undefined,
    })),
  };

  if (hasReadingContent(raw.reading) && raw.reading) {
    cleaned.reading = {
      ...raw.reading,
      title: raw.reading.title.trim() || "Reading Passage",
      text: raw.reading.text.trim(),
      vocabularyHelp: (raw.reading.vocabularyHelp || []).map((vh) => ({
        word: vh.word.trim(),
        meaning: vh.meaning.trim(),
      })),
      trueFalse: raw.reading.trueFalse.map((tf) => ({
        ...tf,
        statement: tf.statement.trim(),
        explanation: tf.explanation?.trim() || undefined,
      })),
      questions: raw.reading.questions.map((q) => {
        const isMc = Array.isArray(q.options) && q.options.length > 0;
        if (isMc && q.options) {
          return {
            id: q.id,
            question: q.question.trim(),
            options: q.options.map((o) => o.trim()),
            correctIndex: Math.max(
              0,
              Math.min(q.correctIndex ?? 0, q.options.length - 1)
            ),
          };
        }
        const sample = q.sampleAnswer?.trim() || "";
        const keywords = (q.acceptedKeywords || [])
          .map((k) => k.trim())
          .filter(Boolean);
        return {
          id: q.id,
          question: q.question.trim(),
          sampleAnswer: sample,
          acceptedKeywords:
            keywords.length > 0
              ? keywords
              : sample
                ? sample
                    .split("|")
                    .map((s) => s.trim())
                    .filter(Boolean)
                : [],
        };
      }),
    };
  } else {
    delete cleaned.reading;
  }

  return cleaned;
}

export default function TeacherUnitEditor({
  initialUnit,
  onCancel,
  onSaved,
  onSessionExpired,
}: {
  initialUnit: HomeworkUnit;
  onCancel: () => void;
  onSaved: (unit: HomeworkUnit) => void;
  onSessionExpired?: () => void;
}) {
  const initialSnapshotRef = useRef<string>(JSON.stringify(initialUnit));
  const [unit, setUnit] = useState<HomeworkUnit>(initialUnit);
  const [tab, setTab] = useState<EditorTab>("general");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showValidation, setShowValidation] = useState(false);
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [confirmClearReading, setConfirmClearReading] = useState(false);

  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [copiedJson, setCopiedJson] = useState(false);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [bulkVocab, setBulkVocab] = useState("");
  const [wordBankDraft, setWordBankDraft] = useState<string>(
    (initialUnit.wordBankForBlanks || []).join(", ")
  );
  const [keywordsDraft, setKeywordsDraft] = useState<Record<string, string>>(() =>
    buildKeywordsDraftMap(initialUnit.reading)
  );

  const isDirty = useMemo(
    () => JSON.stringify(unit) !== initialSnapshotRef.current,
    [unit]
  );

  const validationIssues = useMemo(() => validateUnit(unit), [unit]);

  const issuesByTab = useMemo(() => {
    const counts: Record<EditorTab, number> = {
      general: 0,
      vocabulary: 0,
      grammar: 0,
      fillBlanks: 0,
      multipleChoice: 0,
      reading: 0,
    };
    for (const issue of validationIssues) {
      counts[issue.tab] += 1;
    }
    return counts;
  }, [validationIssues]);

  const invalidItemIds = useMemo(() => {
    const set = new Set<string>();
    if (!showValidation) return set;
    for (const issue of validationIssues) {
      if (issue.itemId) set.add(issue.itemId);
    }
    return set;
  }, [showValidation, validationIssues]);

  useEffect(() => {
    if (!isDirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isDirty]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  function handleBackClick() {
    if (isDirty) {
      setShowLeaveConfirm(true);
    } else {
      onCancel();
    }
  }

  async function handleSave(publishOverride?: boolean) {
    if (saving) return;
    setError("");
    setShowLeaveConfirm(false);

    const candidate: HomeworkUnit =
      publishOverride !== undefined ? { ...unit, published: publishOverride } : unit;
    const issues = validateUnit(candidate);

    if (issues.length > 0) {
      setShowValidation(true);
      setJsonMode(false);
      if (!issues.some((i) => i.tab === tab)) {
        setTab(issues[0].tab);
      }
      return;
    }

    const toSave = cleanUnitForSave(candidate);

    setSaving(true);
    try {
      const res = await fetch("/api/admin/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toSave),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        onSessionExpired?.();
        setError("Oturumun süresi doldu. Sayfayı yenileyip yeniden giriş yap.");
        setSaving(false);
        return;
      }
      if (!res.ok) {
        setError(
          typeof data.error === "string" && data.error.trim()
            ? data.error
            : "Kaydedilirken hata oluştu."
        );
        setSaving(false);
        return;
      }
      onSaved(data.unit);
    } catch {
      setError("Sunucuya bağlanılamadı. Bağlantını kontrol edip tekrar dene.");
      setSaving(false);
    }
  }

  function openJsonMode() {
    setJsonText(JSON.stringify(unit, null, 2));
    setJsonMode(true);
    setCopiedJson(false);
    setError("");
  }

  async function handleCopyJson() {
    let copied = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(jsonText);
        copied = true;
      }
    } catch {
      copied = false;
    }

    if (!copied) {
      try {
        const el = document.createElement("textarea");
        el.value = jsonText;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.opacity = "0";
        document.body.appendChild(el);
        el.select();
        copied = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        copied = false;
      }
    }

    if (copied) {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      setCopiedJson(true);
      copyTimerRef.current = setTimeout(() => {
        setCopiedJson(false);
        copyTimerRef.current = null;
      }, 2500);
    } else {
      setError("Panoya kopyalanamadı. Metni seçip manuel olarak kopyalayabilirsin.");
    }
  }

  function applyJsonMode() {
    setError("");
    try {
      const parsed = JSON.parse(jsonText) as HomeworkUnit;
      if (!parsed || typeof parsed !== "object" || typeof parsed.title !== "string" || !parsed.title.trim()) {
        setError("Geçerli bir ünite JSON'u gerekli (en azından title alanı dolu olmalı).");
        return;
      }
      const merged: HomeworkUnit = {
        ...unit,
        ...parsed,
        id: parsed.id || unit.id,
        vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary : [],
        wordBankForBlanks: Array.isArray(parsed.wordBankForBlanks)
          ? parsed.wordBankForBlanks
          : [],
        grammar: Array.isArray(parsed.grammar) ? parsed.grammar : [],
        fillBlanks: Array.isArray(parsed.fillBlanks) ? parsed.fillBlanks : [],
        multipleChoice: Array.isArray(parsed.multipleChoice) ? parsed.multipleChoice : [],
      };
      setUnit(merged);
      setWordBankDraft((merged.wordBankForBlanks || []).join(", "));
      setKeywordsDraft(buildKeywordsDraftMap(merged.reading));
      setJsonMode(false);
    } catch {
      setError("JSON formatı hatalı. Parantez ve tırnakları kontrol et.");
    }
  }

  function handleBulkVocabAdd() {
    const lines = bulkVocab
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const added: VocabItem[] = lines.map((line) => {
      const parts = /[=:]/.test(line)
        ? line.split(/\s*[=:]\s*/)
        : line.split(/\s+-\s+/);
      return {
        id: newId("v"),
        word: (parts[0] || "").trim(),
        meaning: (parts[1] || "").trim(),
        example: (parts[2] || "").trim(),
        note: (parts[3] || "").trim() || undefined,
      };
    });

    setUnit((prev) => ({ ...prev, vocabulary: [...prev.vocabulary, ...added] }));
    setBulkVocab("");
  }

  function ensureReading(): ReadingPassage {
    return (
      unit.reading || {
        id: newId("read"),
        title: "Reading Passage",
        text: "",
        vocabularyHelp: [],
        trueFalse: [],
        questions: [],
      }
    );
  }

  function updateGrammarTable(
    grammarId: string,
    updater: (table: GrammarTable) => GrammarTable | undefined
  ) {
    setUnit((prev) => ({
      ...prev,
      grammar: prev.grammar.map((g) => {
        if (g.id !== grammarId || !g.table) return g;
        return { ...g, table: updater(g.table) };
      }),
    }));
  }

  function updateReadingQuestion(
    questionId: string,
    updater: (q: ReadingQuestionItem) => ReadingQuestionItem
  ) {
    setUnit((prev) => {
      const base = prev.reading || {
        id: newId("read"),
        title: "Reading Passage",
        text: "",
        vocabularyHelp: [],
        trueFalse: [],
        questions: [],
      };
      return {
        ...prev,
        reading: {
          ...base,
          questions: base.questions.map((q) => (q.id === questionId ? updater(q) : q)),
        },
      };
    });
  }

  const tabs: { key: EditorTab; label: string; count?: number }[] = [
    { key: "general", label: "Genel" },
    { key: "vocabulary", label: "Kelimeler", count: unit.vocabulary.length },
    { key: "grammar", label: "Konu Özeti", count: unit.grammar.length },
    { key: "fillBlanks", label: "Boşluk", count: unit.fillBlanks.length },
    { key: "multipleChoice", label: "Test", count: unit.multipleChoice.length },
    { key: "reading", label: "Okuma", count: hasReadingContent(unit.reading) ? 1 : 0 },
  ];

  const tabLabelMap: Record<EditorTab, string> = {
    general: "Genel",
    vocabulary: "Kelimeler",
    grammar: "Konu Özeti",
    fillBlanks: "Boşluk",
    multipleChoice: "Test",
    reading: "Okuma",
  };

  return (
    <div className="space-y-5">
      {/* Action Header */}
      <div className="bg-white border border-[#E6E4DD] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={handleBackClick}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#E6E4DD] hover:bg-[#FAFAF8] text-sm font-medium text-[#1C2422] shrink-0 whitespace-nowrap cursor-pointer transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Geri
            </button>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-[#1C2422] truncate">
                {unit.title || "Yeni Ödev"}
              </h2>
              <p className="text-xs text-[#5A6562] flex flex-wrap items-center gap-x-1.5">
                <span>
                  {unit.published
                    ? "Öğrenci ekranında yayında"
                    : "Taslak (öğrenci göremez)"}
                </span>
                {isDirty && (
                  <span className="font-semibold text-[#B45309]">
                    · Kaydedilmemiş değişiklikler
                  </span>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap md:flex-nowrap items-center gap-2 md:shrink-0">
            <button
              type="button"
              onClick={jsonMode ? () => setJsonMode(false) : openJsonMode}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#1C2422] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <Code2 className="w-4 h-4" aria-hidden="true" />
              {jsonMode ? "Editöre Dön" : "JSON"}
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(false)}
              className="px-3.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs sm:text-sm font-semibold text-[#1C2422] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
            >
              Taslak Kaydet
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 transition-colors"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              {saving ? "Kaydediliyor..." : "Kaydet ve Yayınla"}
            </button>
          </div>
        </div>

        {/* Unsaved Changes Inline Confirmation */}
        {showLeaveConfirm && (
          <div
            role="alert"
            className="pt-3.5 border-t border-[#E6E4DD] bg-[#FEF7EC] -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 py-3.5 rounded-b-xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-2 text-sm text-[#1C2422]">
              <AlertCircle
                className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <p className="font-medium">
                Kaydedilmemiş değişikliklerin var. Çıkarsan yaptığın düzenlemeler
                kaybolacak.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onCancel}
                className="px-3.5 py-2 min-h-[44px] rounded-lg bg-[#C2412D] hover:bg-[#A63524] text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
              >
                Kaydetmeden Çık
              </button>
              <button
                type="button"
                onClick={() => setShowLeaveConfirm(false)}
                className="px-3.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer transition-colors whitespace-nowrap"
              >
                Düzenlemeye Devam Et
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Live Validation Feedback */}
      {showValidation && validationIssues.length > 0 && !jsonMode && (
        <div
          role="alert"
          className="bg-[#FDF0EE] border border-[#C2412D]/30 text-[#C2412D] px-4 py-3.5 rounded-xl text-sm space-y-2.5"
        >
          <div className="flex items-start gap-2 font-semibold">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Kaydetmeden önce {validationIssues.length} eksik alanı tamamlamalısın.
              İlgili sekmeye gitmek için aşağıdan seçebilirsin:
            </span>
          </div>
          <ul className="space-y-1.5 pt-2 border-t border-[#C2412D]/15">
            {validationIssues.slice(0, 6).map((issue, idx) => (
              <li key={`${issue.tab}-${issue.itemId || idx}`}>
                <button
                  type="button"
                  onClick={() => setTab(issue.tab)}
                  className="text-left text-xs sm:text-sm underline underline-offset-2 hover:text-[#8E2A1B] cursor-pointer"
                >
                  <strong>[{tabLabelMap[issue.tab]}]</strong> {issue.message}
                </button>
              </li>
            ))}
            {validationIssues.length > 6 && (
              <li className="text-xs text-[#C2412D]/80">
                + {validationIssues.length - 6} eksik alan daha var.
              </li>
            )}
          </ul>
        </div>
      )}

      {/* Top API / JSON Error Feedback */}
      {error && (
        <div
          role="alert"
          className="bg-[#FDF0EE] border border-[#C2412D]/30 text-[#C2412D] px-4 py-3.5 rounded-xl text-sm"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-2 font-medium min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-words">{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Uyarıyı kapat"
              className="min-w-[44px] min-h-[44px] -my-2.5 -mr-2 inline-flex items-center justify-center rounded-lg text-[#C2412D]/80 hover:text-[#C2412D] cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {jsonMode ? (
        <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#1C2422]">
                JSON İçe / Dışa Aktarma
              </h3>
              <p className="text-sm text-[#5A6562] mt-1">
                Hazır bir ünite JSON&apos;unu buraya yapıştırıp doğrudan uygulayabilir
                veya mevcut üniteni kopyalayabilirsin.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyJson}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] hover:bg-stone-100 text-sm font-semibold text-[#1C2422] shrink-0 cursor-pointer transition-colors"
            >
              {copiedJson ? (
                <>
                  <Check className="w-4 h-4 text-[#1E7A4C]" aria-hidden="true" />
                  <span className="text-[#1E7A4C]">Kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-[#5A6562]" aria-hidden="true" />
                  <span>JSON&apos;u Kopyala</span>
                </>
              )}
            </button>
          </div>
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={18}
            spellCheck={false}
            aria-label="Ünite JSON içeriği"
            className="w-full p-3.5 rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] font-mono text-base sm:text-sm text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15"
          />
          <div className="flex flex-wrap justify-end gap-2">
            <button
              type="button"
              onClick={() => setJsonMode(false)}
              className="px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-sm font-medium text-[#1C2422] cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={applyJsonMode}
              className="px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold cursor-pointer"
            >
              JSON&apos;u Uygula
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Section Tabs */}
          <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="flex items-center gap-1.5 border-b border-[#E6E4DD] min-w-max">
              {tabs.map((t) => {
                const tabIssueCount = showValidation ? issuesByTab[t.key] : 0;
                const isActive = tab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setTab(t.key)}
                    className={`px-3.5 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? tabIssueCount > 0
                          ? "border-[#C2412D] text-[#C2412D]"
                          : "border-[#0F6B6E] text-[#0F6B6E]"
                        : tabIssueCount > 0
                          ? "border-transparent text-[#C2412D] hover:border-[#C2412D]/40"
                          : "border-transparent text-[#5A6562] hover:text-[#1C2422]"
                    }`}
                  >
                    <span>{t.label}</span>
                    {t.count !== undefined && (
                      <span className="text-xs opacity-65 tabular-nums">({t.count})</span>
                    )}
                    {tabIssueCount > 0 && (
                      <span
                        title={`${tabIssueCount} eksik alan`}
                        className="inline-block w-2 h-2 rounded-full bg-[#C2412D]"
                        aria-label={`${tabIssueCount} eksik alan`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 1. GENERAL */}
          {tab === "general" && (
            <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="unit-title-input"
                    className="block text-sm font-medium text-[#1C2422] mb-1.5"
                  >
                    Ödev Başlığı *
                  </label>
                  <input
                    id="unit-title-input"
                    type="text"
                    value={unit.title}
                    onChange={(e) => setUnit({ ...unit, title: e.target.value })}
                    placeholder="Örn: Have got / Has got ve Kişilik Kelimeleri"
                    className={`${INPUT_CLASS} ${
                      invalidItemIds.has("unit-title") ? "border-[#C2412D]" : ""
                    }`}
                  />
                  {invalidItemIds.has("unit-title") && (
                    <p className="mt-1 text-xs font-medium text-[#C2412D]">
                      Ünite başlığı boş bırakılamaz.
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="unit-subtitle-input"
                    className="block text-sm font-medium text-[#1C2422] mb-1.5"
                  >
                    Kısa Alt Başlık
                  </label>
                  <input
                    id="unit-subtitle-input"
                    type="text"
                    value={unit.subtitle}
                    onChange={(e) => setUnit({ ...unit, subtitle: e.target.value })}
                    placeholder="Örn: Sahiplik cümleleri, 8 kelime ve kısa okuma parçası"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="unit-topic-input"
                    className="block text-sm font-medium text-[#1C2422] mb-1.5"
                  >
                    Ünite / Hafta Etiketi
                  </label>
                  <input
                    id="unit-topic-input"
                    type="text"
                    value={unit.topicTag}
                    onChange={(e) => setUnit({ ...unit, topicTag: e.target.value })}
                    placeholder="Örn: Hafta 01"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label
                    htmlFor="unit-due-input"
                    className="block text-sm font-medium text-[#1C2422] mb-1.5"
                  >
                    Son Teslim Tarihi (Opsiyonel)
                  </label>
                  <input
                    id="unit-due-input"
                    type="date"
                    value={unit.dueDate || ""}
                    onChange={(e) => setUnit({ ...unit, dueDate: e.target.value })}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="unit-note-input"
                    className="block text-sm font-medium text-[#1C2422] mb-1.5"
                  >
                    Öğrenciye Not (Ünitenin en üstünde görünür)
                  </label>
                  <textarea
                    id="unit-note-input"
                    rows={2}
                    value={unit.teacherNote || ""}
                    onChange={(e) => setUnit({ ...unit, teacherNote: e.target.value })}
                    placeholder="Örn: Önce kelimeleri dinle, sonra soruları çöz."
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <label className="inline-flex items-center gap-3 min-h-[44px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unit.published}
                      onChange={(e) => setUnit({ ...unit, published: e.target.checked })}
                      className="w-5 h-5 accent-[#0F6B6E] shrink-0"
                    />
                    <span className="text-sm font-medium text-[#1C2422]">
                      Öğrenci ekranında yayınla (işaretli değilse sadece sen görürsün)
                    </span>
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* 2. VOCABULARY */}
          {tab === "vocabulary" && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 space-y-3">
                <p className="text-sm font-semibold text-[#1C2422]">
                  Hızlı Toplu Kelime Ekle
                </p>
                <p className="text-xs text-[#5A6562] leading-relaxed">
                  Her satıra{" "}
                  <code className="bg-[#FAFAF8] border border-[#E6E4DD] px-1.5 py-0.5 rounded text-[#1C2422]">
                    kelime = Türkçe anlamı = Örnek cümle
                  </code>{" "}
                  şeklinde yazabilirsin.
                </p>
                <textarea
                  rows={3}
                  value={bulkVocab}
                  onChange={(e) => setBulkVocab(e.target.value)}
                  placeholder={
                    "noisy = gürültülü = The classroom is noisy.\ntidy = düzenli = My desk is tidy."
                  }
                  className={INPUT_CLASS}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleBulkVocabAdd}
                    disabled={!bulkVocab.trim()}
                    className="px-4 py-2 min-h-[44px] rounded-lg bg-[#EDF5F5] hover:bg-[#DCEEEF] disabled:opacity-50 text-[#0F6B6E] text-sm font-semibold cursor-pointer transition-colors"
                  >
                    Satırları Listeye Ekle
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setUnit((prev) => ({
                        ...prev,
                        vocabulary: [
                          ...prev.vocabulary,
                          { id: newId("v"), word: "", meaning: "", example: "", note: "" },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-sm font-semibold text-[#1C2422] cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Tek Kelime Ekle
                  </button>
                </div>
              </div>

              {unit.vocabulary.length === 0 ? (
                <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center">
                  <p className="font-semibold text-[#1C2422]">Henüz kelime eklenmedi.</p>
                  <p className="text-sm text-[#5A6562] mt-1">
                    Yukarıdaki toplu ekleme alanını kullanabilir veya &ldquo;Tek Kelime
                    Ekle&rdquo; ile yeni kart oluşturabilirsin.
                  </p>
                </div>
              ) : (
                unit.vocabulary.map((item, idx) => {
                  const hasError = invalidItemIds.has(item.id);
                  return (
                    <div
                      key={item.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 space-y-3 ${
                        hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                          KELİME {String(idx + 1).padStart(2, "0")}
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() =>
                              setUnit((prev) => ({
                                ...prev,
                                vocabulary: moveItem(prev.vocabulary, idx, idx - 1),
                              }))
                            }
                            aria-label="Kelimeyi yukarı taşı"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562] hover:text-[#1C2422] hover:bg-[#FAFAF8] disabled:opacity-30 cursor-pointer transition-colors"
                          >
                            <ArrowUp className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === unit.vocabulary.length - 1}
                            onClick={() =>
                              setUnit((prev) => ({
                                ...prev,
                                vocabulary: moveItem(prev.vocabulary, idx, idx + 1),
                              }))
                            }
                            aria-label="Kelimeyi aşağı taşı"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562] hover:text-[#1C2422] hover:bg-[#FAFAF8] disabled:opacity-30 cursor-pointer transition-colors"
                          >
                            <ArrowDown className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setUnit((prev) => ({
                                ...prev,
                                vocabulary: prev.vocabulary.filter((v) => v.id !== item.id),
                              }))
                            }
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer transition-colors"
                            aria-label="Kelimeyi sil"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={item.word}
                          placeholder="İngilizce kelime * (ör. brave)"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              vocabulary: prev.vocabulary.map((v) =>
                                v.id === item.id ? { ...v, word: e.target.value } : v
                              ),
                            }))
                          }
                          className={`${INPUT_CLASS} ${
                            hasError && !item.word.trim() ? "border-[#C2412D]" : ""
                          }`}
                        />
                        <input
                          type="text"
                          value={item.meaning}
                          placeholder="Türkçe anlamı * (ör. cesur)"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              vocabulary: prev.vocabulary.map((v) =>
                                v.id === item.id ? { ...v, meaning: e.target.value } : v
                              ),
                            }))
                          }
                          className={`${INPUT_CLASS} ${
                            hasError && !item.meaning.trim() ? "border-[#C2412D]" : ""
                          }`}
                        />
                        <input
                          type="text"
                          value={item.example}
                          placeholder="İngilizce örnek cümle"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              vocabulary: prev.vocabulary.map((v) =>
                                v.id === item.id ? { ...v, example: e.target.value } : v
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={item.exampleTr || ""}
                          placeholder="Örnek cümle Türkçe çevirisi (opsiyonel)"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              vocabulary: prev.vocabulary.map((v) =>
                                v.id === item.id ? { ...v, exampleTr: e.target.value } : v
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            value={item.note || ""}
                            placeholder="Kullanım / telaffuz notu (opsiyonel, ör. sıfat — zıt anlamı: shy)"
                            onChange={(e) =>
                              setUnit((prev) => ({
                                ...prev,
                                vocabulary: prev.vocabulary.map((v) =>
                                  v.id === item.id ? { ...v, note: e.target.value } : v
                                ),
                              }))
                            }
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 3. GRAMMAR */}
          {tab === "grammar" && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  const nextG: GrammarSection = {
                    id: newId("g"),
                    title: "",
                    summary: "",
                    formula: "",
                    examples: [{ en: "", tr: "" }],
                    tip: "",
                  };
                  setUnit((prev) => ({ ...prev, grammar: [...prev.grammar, nextG] }));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-sm font-semibold text-[#1C2422] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Konu Anlatımı Kartı Ekle
              </button>

              {unit.grammar.length === 0 ? (
                <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center">
                  <p className="font-semibold text-[#1C2422]">
                    Henüz konu özeti eklenmedi.
                  </p>
                  <p className="text-sm text-[#5A6562] mt-1">
                    Dil bilgisi kuralları, tablolar ve örnek cümleler için yukarıdan bir
                    kart ekleyebilirsin.
                  </p>
                </div>
              ) : (
                unit.grammar.map((g, idx) => {
                  const hasError = invalidItemIds.has(g.id);
                  return (
                    <div
                      key={g.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 space-y-4 ${
                        hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                          KONU {String(idx + 1).padStart(2, "0")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setUnit((prev) => ({
                              ...prev,
                              grammar: prev.grammar.filter((x) => x.id !== g.id),
                            }))
                          }
                          aria-label="Konu kartını sil"
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="space-y-3">
                        <input
                          type="text"
                          value={g.title}
                          placeholder="Konu başlığı * (ör. Have got / Has got)"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              grammar: prev.grammar.map((x) =>
                                x.id === g.id ? { ...x, title: e.target.value } : x
                              ),
                            }))
                          }
                          className={`${INPUT_CLASS} ${
                            hasError && !g.title.trim() ? "border-[#C2412D]" : ""
                          }`}
                        />

                        <textarea
                          rows={2}
                          value={g.summary}
                          placeholder="Kısa Türkçe açıklama"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              grammar: prev.grammar.map((x) =>
                                x.id === g.id ? { ...x, summary: e.target.value } : x
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />

                        <input
                          type="text"
                          value={g.formula || ""}
                          placeholder="Formül (ör. I / You / We / They + have got)"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              grammar: prev.grammar.map((x) =>
                                x.id === g.id ? { ...x, formula: e.target.value } : x
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />

                        <input
                          type="text"
                          value={g.tip || ""}
                          placeholder="Dikkat / İpucu kutusu metni"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              grammar: prev.grammar.map((x) =>
                                x.id === g.id ? { ...x, tip: e.target.value } : x
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>

                      {/* Grammar Table Editor */}
                      <div className="pt-3 border-t border-[#E6E4DD] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5A6562]">
                            <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Konu Tablosu (Opsiyonel)</span>
                          </div>

                          {!g.table ? (
                            <button
                              type="button"
                              onClick={() =>
                                setUnit((prev) => ({
                                  ...prev,
                                  grammar: prev.grammar.map((x) =>
                                    x.id === g.id
                                      ? {
                                          ...x,
                                          table: {
                                            headers: ["Özne", "Yapı"],
                                            rows: [["", ""]],
                                          },
                                        }
                                      : x
                                  ),
                                }))
                              }
                              className="inline-flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] hover:bg-stone-100 text-xs font-semibold text-[#0F6B6E] cursor-pointer transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              Tablo Ekle
                            </button>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {g.table.headers.length < 6 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateGrammarTable(g.id, (tbl) => ({
                                      headers: [...tbl.headers, ""],
                                      rows: tbl.rows.map((r) => [...r, ""]),
                                    }))
                                  }
                                  className="px-2.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs font-semibold text-[#0F6B6E] cursor-pointer"
                                >
                                  + Sütun Ekle
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  updateGrammarTable(g.id, (tbl) => ({
                                    ...tbl,
                                    rows: [
                                      ...tbl.rows,
                                      Array(tbl.headers.length).fill(""),
                                    ],
                                  }))
                                }
                                className="px-2.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs font-semibold text-[#0F6B6E] cursor-pointer"
                              >
                                + Satır Ekle
                              </button>
                              <button
                                type="button"
                                onClick={() => updateGrammarTable(g.id, () => undefined)}
                                className="px-2.5 py-2 min-h-[44px] rounded-lg text-xs font-medium text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer"
                              >
                                Tabloyu Kaldır
                              </button>
                            </div>
                          )}
                        </div>

                        {g.table && (
                          <div className="overflow-x-auto max-w-full rounded-lg border border-[#E6E4DD] bg-[#FAFAF8] p-3">
                            <table className="w-full border-collapse">
                              <thead>
                                <tr>
                                  {g.table.headers.map((header, colIdx) => (
                                    <th
                                      key={colIdx}
                                      className="p-1.5 text-left align-middle min-w-[140px]"
                                    >
                                      <div className="flex items-center gap-1">
                                        <input
                                          type="text"
                                          value={header}
                                          placeholder={`Başlık ${colIdx + 1}`}
                                          aria-label={`Tablo sütun başlığı ${colIdx + 1}`}
                                          onChange={(e) =>
                                            updateGrammarTable(g.id, (tbl) => ({
                                              ...tbl,
                                              headers: tbl.headers.map((h, i) =>
                                                i === colIdx ? e.target.value : h
                                              ),
                                            }))
                                          }
                                          className="w-full px-2.5 py-2 min-h-[44px] rounded-md border border-[#D9D6CE] bg-white text-base sm:text-sm font-semibold text-[#1C2422] focus:outline-none focus:border-[#0F6B6E]"
                                        />
                                        {g.table && g.table.headers.length > 1 && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              updateGrammarTable(g.id, (tbl) => ({
                                                headers: tbl.headers.filter(
                                                  (_, i) => i !== colIdx
                                                ),
                                                rows: tbl.rows.map((r) =>
                                                  r.filter((_, i) => i !== colIdx)
                                                ),
                                              }))
                                            }
                                            aria-label={`Sütun ${colIdx + 1} sil`}
                                            title="Sütunu sil"
                                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md text-[#5A6562] hover:text-[#C2412D] hover:bg-[#FDF0EE] shrink-0 cursor-pointer"
                                          >
                                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                                          </button>
                                        )}
                                      </div>
                                    </th>
                                  ))}
                                  <th className="w-[44px] p-1.5" />
                                </tr>
                              </thead>
                              <tbody>
                                {g.table.rows.map((row, rowIdx) => (
                                  <tr key={rowIdx}>
                                    {g.table!.headers.map((_, colIdx) => (
                                      <td
                                        key={colIdx}
                                        className="p-1.5 align-middle min-w-[140px]"
                                      >
                                        <input
                                          type="text"
                                          value={row[colIdx] || ""}
                                          placeholder="Hücre"
                                          aria-label={`Satır ${rowIdx + 1} sütun ${colIdx + 1}`}
                                          onChange={(e) =>
                                            updateGrammarTable(g.id, (tbl) => ({
                                              ...tbl,
                                              rows: tbl.rows.map((r, rI) =>
                                                rI === rowIdx
                                                  ? tbl.headers.map((__, cI) =>
                                                      cI === colIdx
                                                        ? e.target.value
                                                        : r[cI] || ""
                                                    )
                                                  : r
                                              ),
                                            }))
                                          }
                                          className="w-full px-2.5 py-2 min-h-[44px] rounded-md border border-[#D9D6CE] bg-white text-base sm:text-sm text-[#1C2422] focus:outline-none focus:border-[#0F6B6E]"
                                        />
                                      </td>
                                    ))}
                                    <td className="p-1.5 align-middle text-right">
                                      <button
                                        type="button"
                                        disabled={g.table!.rows.length <= 1}
                                        onClick={() =>
                                          updateGrammarTable(g.id, (tbl) => ({
                                            ...tbl,
                                            rows: tbl.rows.filter((_, rI) => rI !== rowIdx),
                                          }))
                                        }
                                        aria-label={`Satır ${rowIdx + 1} sil`}
                                        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] disabled:opacity-30 cursor-pointer"
                                      >
                                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                      {/* Example Sentences */}
                      <div className="space-y-2.5 pt-3 border-t border-[#E6E4DD]">
                        <p className="text-xs font-semibold text-[#5A6562]">
                          Örnek Cümleler
                        </p>
                        {g.examples.map((ex, eIdx) => (
                          <div
                            key={eIdx}
                            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                          >
                            <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <input
                                type="text"
                                value={ex.en}
                                placeholder="İngilizce cümle"
                                onChange={(e) =>
                                  setUnit((prev) => ({
                                    ...prev,
                                    grammar: prev.grammar.map((x) =>
                                      x.id === g.id
                                        ? {
                                            ...x,
                                            examples: x.examples.map((item, i) =>
                                              i === eIdx
                                                ? { ...item, en: e.target.value }
                                                : item
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                                className={INPUT_CLASS}
                              />
                              <input
                                type="text"
                                value={ex.tr}
                                placeholder="Türkçe çevirisi"
                                onChange={(e) =>
                                  setUnit((prev) => ({
                                    ...prev,
                                    grammar: prev.grammar.map((x) =>
                                      x.id === g.id
                                        ? {
                                            ...x,
                                            examples: x.examples.map((item, i) =>
                                              i === eIdx
                                                ? { ...item, tr: e.target.value }
                                                : item
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                                className={INPUT_CLASS}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setUnit((prev) => ({
                                  ...prev,
                                  grammar: prev.grammar.map((x) =>
                                    x.id === g.id
                                      ? {
                                          ...x,
                                          examples: x.examples.filter((_, i) => i !== eIdx),
                                        }
                                      : x
                                  ),
                                }))
                              }
                              aria-label="Örnek cümleyi sil"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] self-end sm:self-center shrink-0 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setUnit((prev) => ({
                              ...prev,
                              grammar: prev.grammar.map((x) =>
                                x.id === g.id
                                  ? { ...x, examples: [...x.examples, { en: "", tr: "" }] }
                                  : x
                              ),
                            }))
                          }
                          className="inline-flex items-center gap-1 py-2 min-h-[44px] text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer"
                        >
                          + Örnek cümle satırı ekle
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 4. FILL IN THE BLANKS */}
          {tab === "fillBlanks" && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 space-y-2">
                <label
                  htmlFor="word-bank-input"
                  className="block text-sm font-semibold text-[#1C2422]"
                >
                  Kelime Bankası (Virgülle ayır — öğrenci dokunarak boşluğa koyabilir)
                </label>
                <input
                  id="word-bank-input"
                  type="text"
                  value={wordBankDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setWordBankDraft(val);
                    setUnit((prev) => ({
                      ...prev,
                      wordBankForBlanks: val
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }));
                  }}
                  placeholder="have got, has got, haven't got, hasn't got"
                  className={INPUT_CLASS}
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const nextFb: FillBlankItem = {
                    id: newId("fb"),
                    sentence: "She ___ a bike.",
                    hint: "(+)",
                    answers: ["has got"],
                    explanation: "",
                  };
                  setUnit((prev) => ({
                    ...prev,
                    fillBlanks: [...prev.fillBlanks, nextFb],
                  }));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-sm font-semibold text-[#1C2422] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Boşluk Doldurma Sorusu Ekle
              </button>

              {unit.fillBlanks.length === 0 ? (
                <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center">
                  <p className="font-semibold text-[#1C2422]">
                    Henüz boşluk doldurma sorusu yok.
                  </p>
                  <p className="text-sm text-[#5A6562] mt-1">
                    Cümle içinde boşluk bırakmak istediğin yere <code>___</code> yazarak
                    soru oluşturabilirsin.
                  </p>
                </div>
              ) : (
                unit.fillBlanks.map((fb, idx) => {
                  const hasError = invalidItemIds.has(fb.id);
                  const blankCount = countSentenceBlanks(fb.sentence);
                  const countMismatch =
                    blankCount > 0 && blankCount !== fb.answers.length;

                  return (
                    <div
                      key={fb.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 space-y-3 ${
                        hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                          BOŞLUK {String(idx + 1).padStart(2, "0")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setUnit((prev) => ({
                              ...prev,
                              fillBlanks: prev.fillBlanks.filter((x) => x.id !== fb.id),
                            }))
                          }
                          aria-label="Boşluk sorusunu sil"
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={fb.sentence}
                        placeholder="Boşluk için ___ kullan (ör. She ___ a bike.)"
                        onChange={(e) =>
                          setUnit((prev) => ({
                            ...prev,
                            fillBlanks: prev.fillBlanks.map((x) =>
                              x.id === fb.id ? { ...x, sentence: e.target.value } : x
                            ),
                          }))
                        }
                        className={`${INPUT_CLASS} ${
                          hasError && (!fb.sentence.trim() || blankCount === 0)
                            ? "border-[#C2412D]"
                            : ""
                        }`}
                      />

                      {countMismatch && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FEF7EC] border border-[#B45309]/30 rounded-lg px-3 py-2 text-xs text-[#B45309]">
                          <span>
                            Cümlede {blankCount} adet <code>___</code> var ancak{" "}
                            {fb.answers.length} cevap alanı bulunuyor.
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setUnit((prev) => ({
                                ...prev,
                                fillBlanks: prev.fillBlanks.map((x) => {
                                  if (x.id !== fb.id) return x;
                                  const nextAnswers = Array.from(
                                    { length: blankCount },
                                    (_, i) => x.answers[i] || ""
                                  );
                                  return { ...x, answers: nextAnswers };
                                }),
                              }))
                            }
                            className="font-semibold underline cursor-pointer"
                          >
                            Cevap sayısını eşitle
                          </button>
                        </div>
                      )}

                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#5A6562]">
                            Doğru Cevaplar (alternatif için | kullan: hasn&apos;t got|has
                            not got)
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setUnit((prev) => ({
                                ...prev,
                                fillBlanks: prev.fillBlanks.map((x) =>
                                  x.id === fb.id
                                    ? { ...x, answers: [...x.answers, ""] }
                                    : x
                                ),
                              }))
                            }
                            className="text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer shrink-0"
                          >
                            + Boşluk Cevabı Ekle
                          </button>
                        </div>

                        <div className="space-y-2">
                          {fb.answers.map((ans, aIdx) => (
                            <div key={aIdx} className="flex items-center gap-2">
                              <input
                                type="text"
                                value={ans}
                                placeholder={
                                  fb.answers.length > 1
                                    ? `${aIdx + 1}. boşluğun doğru cevabı *`
                                    : "Doğru cevap * (ör. has got)"
                                }
                                onChange={(e) =>
                                  setUnit((prev) => ({
                                    ...prev,
                                    fillBlanks: prev.fillBlanks.map((x) =>
                                      x.id === fb.id
                                        ? {
                                            ...x,
                                            answers: x.answers.map((a, i) =>
                                              i === aIdx ? e.target.value : a
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                                className={`${INPUT_CLASS} ${
                                  hasError && !ans.trim() ? "border-[#C2412D]" : ""
                                }`}
                              />
                              {fb.answers.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUnit((prev) => ({
                                      ...prev,
                                      fillBlanks: prev.fillBlanks.map((x) =>
                                        x.id === fb.id
                                          ? {
                                              ...x,
                                              answers: x.answers.filter(
                                                (_, i) => i !== aIdx
                                              ),
                                            }
                                          : x
                                      ),
                                    }))
                                  }
                                  aria-label={`${aIdx + 1}. boşluk cevabını sil`}
                                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] shrink-0 cursor-pointer"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          value={fb.hint || ""}
                          placeholder="İpucu (ör. (+) olumlu)"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              fillBlanks: prev.fillBlanks.map((x) =>
                                x.id === fb.id ? { ...x, hint: e.target.value } : x
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={fb.explanation || ""}
                          placeholder="Yanlış yaparsa gösterilecek Türkçe açıklama"
                          onChange={(e) =>
                            setUnit((prev) => ({
                              ...prev,
                              fillBlanks: prev.fillBlanks.map((x) =>
                                x.id === fb.id ? { ...x, explanation: e.target.value } : x
                              ),
                            }))
                          }
                          className={INPUT_CLASS}
                        />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 5. MULTIPLE CHOICE */}
          {tab === "multipleChoice" && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  const nextMc: MultipleChoiceItem = {
                    id: newId("mc"),
                    question: "",
                    options: ["", "", ""],
                    correctIndex: 0,
                    explanation: "",
                  };
                  setUnit((prev) => ({
                    ...prev,
                    multipleChoice: [...prev.multipleChoice, nextMc],
                  }));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-sm font-semibold text-[#1C2422] cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Çoktan Seçmeli Soru Ekle
              </button>

              {unit.multipleChoice.length === 0 ? (
                <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center">
                  <p className="font-semibold text-[#1C2422]">
                    Henüz çoktan seçmeli soru yok.
                  </p>
                  <p className="text-sm text-[#5A6562] mt-1">
                    2, 3 veya 4 şıklı test soruları eklemek için yukarıdaki butonu kullan.
                  </p>
                </div>
              ) : (
                unit.multipleChoice.map((mc, idx) => {
                  const hasError = invalidItemIds.has(mc.id);
                  return (
                    <div
                      key={mc.id}
                      className={`bg-white border rounded-xl p-4 sm:p-5 space-y-3 ${
                        hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                          TEST {String(idx + 1).padStart(2, "0")}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setUnit((prev) => ({
                              ...prev,
                              multipleChoice: prev.multipleChoice.filter(
                                (x) => x.id !== mc.id
                              ),
                            }))
                          }
                          aria-label="Test sorusunu sil"
                          className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer transition-colors"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>

                      <input
                        type="text"
                        value={mc.question}
                        placeholder="Soru cümlesi *"
                        onChange={(e) =>
                          setUnit((prev) => ({
                            ...prev,
                            multipleChoice: prev.multipleChoice.map((x) =>
                              x.id === mc.id ? { ...x, question: e.target.value } : x
                            ),
                          }))
                        }
                        className={`${INPUT_CLASS} ${
                          hasError && !mc.question.trim() ? "border-[#C2412D]" : ""
                        }`}
                      />

                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[#5A6562]">
                            Doğru şıkkı seçmek için başındaki daireye dokun ({mc.options.length}{" "}
                            şık)
                          </span>
                          {mc.options.length < 4 && (
                            <button
                              type="button"
                              onClick={() =>
                                setUnit((prev) => ({
                                  ...prev,
                                  multipleChoice: prev.multipleChoice.map((x) =>
                                    x.id === mc.id && x.options.length < 4
                                      ? { ...x, options: [...x.options, ""] }
                                      : x
                                  ),
                                }))
                              }
                              className="text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer py-1"
                            >
                              + Şık Ekle ({OPTION_LETTERS[mc.options.length]})
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {mc.options.map((opt, oIdx) => (
                            <div key={oIdx} className="flex items-center gap-1.5">
                              <label className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1 rounded-lg border border-[#E6E4DD] bg-[#FAFAF8] px-2 cursor-pointer shrink-0">
                                <input
                                  type="radio"
                                  name={`mc-correct-${mc.id}`}
                                  checked={mc.correctIndex === oIdx}
                                  onChange={() =>
                                    setUnit((prev) => ({
                                      ...prev,
                                      multipleChoice: prev.multipleChoice.map((x) =>
                                        x.id === mc.id ? { ...x, correctIndex: oIdx } : x
                                      ),
                                    }))
                                  }
                                  className="w-4 h-4 accent-[#0F6B6E]"
                                  aria-label={`Şık ${OPTION_LETTERS[oIdx] || oIdx + 1} doğru cevap`}
                                />
                                <span className="text-xs font-bold text-[#1C2422]">
                                  {OPTION_LETTERS[oIdx] || oIdx + 1}
                                </span>
                              </label>
                              <input
                                type="text"
                                value={opt}
                                placeholder={`Şık ${OPTION_LETTERS[oIdx] || oIdx + 1} *`}
                                onChange={(e) =>
                                  setUnit((prev) => ({
                                    ...prev,
                                    multipleChoice: prev.multipleChoice.map((x) =>
                                      x.id === mc.id
                                        ? {
                                            ...x,
                                            options: x.options.map((o, i) =>
                                              i === oIdx ? e.target.value : o
                                            ),
                                          }
                                        : x
                                    ),
                                  }))
                                }
                                className={`${INPUT_CLASS} ${
                                  hasError && !opt.trim() ? "border-[#C2412D]" : ""
                                }`}
                              />
                              {mc.options.length > 2 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setUnit((prev) => ({
                                      ...prev,
                                      multipleChoice: prev.multipleChoice.map((x) => {
                                        if (x.id !== mc.id) return x;
                                        const next = removeOptionSafely(
                                          x.options,
                                          x.correctIndex,
                                          oIdx
                                        );
                                        return { ...x, ...next };
                                      }),
                                    }))
                                  }
                                  aria-label={`Şık ${OPTION_LETTERS[oIdx] || oIdx + 1} sil`}
                                  className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] shrink-0 cursor-pointer transition-colors"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>

                      <input
                        type="text"
                        value={mc.explanation || ""}
                        placeholder="Kısa Türkçe açıklama (opsiyonel)"
                        onChange={(e) =>
                          setUnit((prev) => ({
                            ...prev,
                            multipleChoice: prev.multipleChoice.map((x) =>
                              x.id === mc.id ? { ...x, explanation: e.target.value } : x
                            ),
                          }))
                        }
                        className={INPUT_CLASS}
                      />
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* 6. READING */}
          {tab === "reading" && (
            <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 sm:p-6 space-y-6">
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="reading-title-input"
                    className="block text-sm font-semibold text-[#1C2422]"
                  >
                    Okuma Parçası Başlığı
                  </label>

                  {hasReadingContent(unit.reading) &&
                    (!confirmClearReading ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClearReading(true)}
                        className="text-xs font-medium text-[#C2412D] hover:underline px-2 min-h-[44px] inline-flex items-center cursor-pointer"
                      >
                        Okuma bölümünü temizle
                      </button>
                    ) : (
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-medium text-[#C2412D]">
                          Emin misin?
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setUnit((prev) => {
                              const next = { ...prev };
                              delete next.reading;
                              return next;
                            });
                            setKeywordsDraft({});
                            setConfirmClearReading(false);
                          }}
                          className="px-3 py-2 min-h-[44px] rounded-md bg-[#C2412D] text-white text-xs font-semibold cursor-pointer"
                        >
                          Evet, Temizle
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearReading(false)}
                          className="px-3 py-2 min-h-[44px] rounded-md border border-[#D9D6CE] text-xs font-medium text-[#1C2422] cursor-pointer"
                        >
                          Vazgeç
                        </button>
                      </div>
                    ))}
                </div>

                <input
                  id="reading-title-input"
                  type="text"
                  value={unit.reading?.title || ""}
                  placeholder="Örn: Meet Leo!"
                  onChange={(e) => {
                    const base = ensureReading();
                    setUnit({ ...unit, reading: { ...base, title: e.target.value } });
                  }}
                  className={INPUT_CLASS}
                />

                <label
                  htmlFor="reading-text-input"
                  className="block text-sm font-semibold text-[#1C2422] pt-2"
                >
                  Paragraf Metni (İngilizce)
                </label>
                <textarea
                  id="reading-text-input"
                  rows={5}
                  value={unit.reading?.text || ""}
                  placeholder="5-7 cümlelik kısa bir İngilizce okuma metni..."
                  onChange={(e) => {
                    const base = ensureReading();
                    setUnit({ ...unit, reading: { ...base, text: e.target.value } });
                  }}
                  className={`${INPUT_CLASS} ${
                    invalidItemIds.has("reading-text") ? "border-[#C2412D]" : ""
                  }`}
                />
              </div>

              {/* Yardımcı İfadeler (vocabularyHelp) editor */}
              <div className="pt-5 border-t border-[#E6E4DD] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1C2422]">
                      Yardımcı İfadeler
                    </p>
                    <p className="text-xs text-[#5A6562]">
                      Okuma metnindeki zor kelimeler için küçük Türkçe sözlük desteği.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const base = ensureReading();
                      setUnit({
                        ...unit,
                        reading: {
                          ...base,
                          vocabularyHelp: [
                            ...(base.vocabularyHelp || []),
                            { word: "", meaning: "" },
                          ],
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] hover:bg-stone-100 text-xs font-semibold text-[#0F6B6E] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    İfade Ekle
                  </button>
                </div>

                {(unit.reading?.vocabularyHelp || []).length === 0 ? (
                  <p className="text-xs text-[#5A6562] bg-[#FAFAF8] border border-[#E6E4DD] rounded-lg px-3.5 py-3">
                    Henüz yardımcı ifade eklenmedi (opsiyonel).
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {(unit.reading?.vocabularyHelp || []).map((vh, vhIdx) => {
                      const hasError = invalidItemIds.has(`vh-${vhIdx}`);
                      return (
                        <div
                          key={vhIdx}
                          className={`flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 rounded-lg bg-[#FAFAF8] border ${
                            hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                          }`}
                        >
                          <input
                            type="text"
                            value={vh.word}
                            placeholder="İngilizce ifade (ör. after school)"
                            onChange={(e) => {
                              const base = ensureReading();
                              setUnit({
                                ...unit,
                                reading: {
                                  ...base,
                                  vocabularyHelp: (base.vocabularyHelp || []).map(
                                    (item, i) =>
                                      i === vhIdx
                                        ? { ...item, word: e.target.value }
                                        : item
                                  ),
                                },
                              });
                            }}
                            className={`${INPUT_WHITE_CLASS} ${
                              hasError && !vh.word.trim() ? "border-[#C2412D]" : ""
                            }`}
                          />
                          <input
                            type="text"
                            value={vh.meaning}
                            placeholder="Türkçe anlamı (ör. okuldan sonra)"
                            onChange={(e) => {
                              const base = ensureReading();
                              setUnit({
                                ...unit,
                                reading: {
                                  ...base,
                                  vocabularyHelp: (base.vocabularyHelp || []).map(
                                    (item, i) =>
                                      i === vhIdx
                                        ? { ...item, meaning: e.target.value }
                                        : item
                                  ),
                                },
                              });
                            }}
                            className={`${INPUT_WHITE_CLASS} ${
                              hasError && !vh.meaning.trim() ? "border-[#C2412D]" : ""
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const base = ensureReading();
                              setUnit({
                                ...unit,
                                reading: {
                                  ...base,
                                  vocabularyHelp: (base.vocabularyHelp || []).filter(
                                    (_, i) => i !== vhIdx
                                  ),
                                },
                              });
                            }}
                            aria-label="Yardımcı ifadeyi sil"
                            className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] self-end sm:self-center shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* True / False editor */}
              <div className="pt-5 border-t border-[#E6E4DD] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-[#1C2422]">
                    True / False Cümleleri
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const base = ensureReading();
                      setUnit({
                        ...unit,
                        reading: {
                          ...base,
                          trueFalse: [
                            ...base.trueFalse,
                            {
                              id: newId("tf"),
                              statement: "",
                              answer: true,
                              explanation: "",
                            },
                          ],
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] hover:bg-stone-100 text-xs font-semibold text-[#0F6B6E] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    True/False Ekle
                  </button>
                </div>

                {(unit.reading?.trueFalse || []).length === 0 ? (
                  <p className="text-xs text-[#5A6562] bg-[#FAFAF8] border border-[#E6E4DD] rounded-lg px-3.5 py-3">
                    Henüz True / False cümlesi eklenmedi.
                  </p>
                ) : (
                  (unit.reading?.trueFalse || []).map((tf) => {
                    const hasError = invalidItemIds.has(tf.id);
                    return (
                      <div
                        key={tf.id}
                        className={`p-3.5 rounded-lg bg-[#FAFAF8] border space-y-2.5 ${
                          hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                          <input
                            type="text"
                            value={tf.statement}
                            placeholder="İngilizce cümle *"
                            onChange={(e) => {
                              const base = ensureReading();
                              setUnit({
                                ...unit,
                                reading: {
                                  ...base,
                                  trueFalse: base.trueFalse.map((x) =>
                                    x.id === tf.id
                                      ? { ...x, statement: e.target.value }
                                      : x
                                  ),
                                },
                              });
                            }}
                            className={`${INPUT_WHITE_CLASS} flex-1 ${
                              hasError && !tf.statement.trim() ? "border-[#C2412D]" : ""
                            }`}
                          />
                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              value={tf.answer ? "true" : "false"}
                              aria-label="Doğru cevap"
                              onChange={(e) => {
                                const base = ensureReading();
                                setUnit({
                                  ...unit,
                                  reading: {
                                    ...base,
                                    trueFalse: base.trueFalse.map((x) =>
                                      x.id === tf.id
                                        ? { ...x, answer: e.target.value === "true" }
                                        : x
                                    ),
                                  },
                                });
                              }}
                              className="px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white text-base sm:text-sm font-medium text-[#1C2422] focus:outline-none focus:border-[#0F6B6E]"
                            >
                              <option value="true">True</option>
                              <option value="false">False</option>
                            </select>
                            <button
                              type="button"
                              onClick={() => {
                                const base = ensureReading();
                                setUnit({
                                  ...unit,
                                  reading: {
                                    ...base,
                                    trueFalse: base.trueFalse.filter(
                                      (x) => x.id !== tf.id
                                    ),
                                  },
                                });
                              }}
                              aria-label="True/False cümlesini sil"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={tf.explanation || ""}
                          placeholder="Kısa Türkçe açıklama (opsiyonel, yanlış yapınca görünür)"
                          onChange={(e) => {
                            const base = ensureReading();
                            setUnit({
                              ...unit,
                              reading: {
                                ...base,
                                trueFalse: base.trueFalse.map((x) =>
                                  x.id === tf.id
                                    ? { ...x, explanation: e.target.value }
                                    : x
                                ),
                              },
                            });
                          }}
                          className={INPUT_WHITE_CLASS}
                        />
                      </div>
                    );
                  })
                )}
              </div>

              {/* Comprehension Questions editor */}
              <div className="pt-5 border-t border-[#E6E4DD] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1C2422]">
                      Okuma Anlama Soruları
                    </p>
                    <p className="text-xs text-[#5A6562]">
                      Her soruyu çoktan seçmeli veya kısa yazılı cevap olarak
                      ayarlayabilirsin.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const base = ensureReading();
                      setUnit({
                        ...unit,
                        reading: {
                          ...base,
                          questions: [
                            ...base.questions,
                            {
                              id: newId("rq"),
                              question: "",
                              sampleAnswer: "",
                              acceptedKeywords: [],
                            },
                          ],
                        },
                      });
                    }}
                    className="inline-flex items-center gap-1 px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] hover:bg-stone-100 text-xs font-semibold text-[#0F6B6E] cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    Anlama Sorusu Ekle
                  </button>
                </div>

                {(unit.reading?.questions || []).length === 0 ? (
                  <p className="text-xs text-[#5A6562] bg-[#FAFAF8] border border-[#E6E4DD] rounded-lg px-3.5 py-3">
                    Henüz okuma anlama sorusu eklenmedi.
                  </p>
                ) : (
                  (unit.reading?.questions || []).map((q, qIdx) => {
                    const isMc = Array.isArray(q.options) && q.options.length > 0;
                    const hasError = invalidItemIds.has(q.id);
                    const kwText =
                      keywordsDraft[q.id] ?? (q.acceptedKeywords || []).join(" | ");

                    return (
                      <div
                        key={q.id}
                        className={`p-4 rounded-lg bg-[#FAFAF8] border space-y-3 ${
                          hasError ? "border-[#C2412D]" : "border-[#E6E4DD]"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                            SORU {String(qIdx + 1).padStart(2, "0")}
                          </span>

                          <div className="flex flex-wrap items-center gap-2">
                            <div
                              role="group"
                              aria-label="Soru tipi"
                              className="inline-flex rounded-lg border border-[#D9D6CE] bg-white p-0.5"
                            >
                              <button
                                type="button"
                                aria-pressed={!isMc}
                                onClick={() => {
                                  if (!isMc) return;
                                  const fallbackSample =
                                    q.options?.[q.correctIndex ?? 0] || "";
                                  updateReadingQuestion(q.id, (cur) => ({
                                    id: cur.id,
                                    question: cur.question,
                                    sampleAnswer: fallbackSample,
                                    acceptedKeywords: fallbackSample
                                      ? [fallbackSample]
                                      : [],
                                  }));
                                  setKeywordsDraft((prev) => ({
                                    ...prev,
                                    [q.id]: fallbackSample,
                                  }));
                                }}
                                className={`px-3 py-2 min-h-[44px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                  !isMc
                                    ? "bg-[#0F6B6E] text-white"
                                    : "text-[#5A6562] hover:text-[#1C2422]"
                                }`}
                              >
                                Kısa Yazılı Cevap
                              </button>
                              <button
                                type="button"
                                aria-pressed={isMc}
                                onClick={() => {
                                  if (isMc) return;
                                  updateReadingQuestion(q.id, (cur) => ({
                                    id: cur.id,
                                    question: cur.question,
                                    options: [cur.sampleAnswer || "", "", ""],
                                    correctIndex: 0,
                                  }));
                                }}
                                className={`px-3 py-2 min-h-[44px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                  isMc
                                    ? "bg-[#0F6B6E] text-white"
                                    : "text-[#5A6562] hover:text-[#1C2422]"
                                }`}
                              >
                                Çoktan Seçmeli
                              </button>
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                const base = ensureReading();
                                setUnit({
                                  ...unit,
                                  reading: {
                                    ...base,
                                    questions: base.questions.filter(
                                      (x) => x.id !== q.id
                                    ),
                                  },
                                });
                              }}
                              aria-label="Anlama sorusunu sil"
                              className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        <input
                          type="text"
                          value={q.question}
                          placeholder="İngilizce soru * (ör. Has Leo got a cat?)"
                          onChange={(e) =>
                            updateReadingQuestion(q.id, (cur) => ({
                              ...cur,
                              question: e.target.value,
                            }))
                          }
                          className={`${INPUT_WHITE_CLASS} ${
                            hasError && !q.question.trim() ? "border-[#C2412D]" : ""
                          }`}
                        />

                        {isMc && q.options ? (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs text-[#5A6562]">
                                Doğru şıkkı işaretle ({q.options.length} şık)
                              </span>
                              {q.options.length < 4 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateReadingQuestion(q.id, (cur) => ({
                                      ...cur,
                                      options: [...(cur.options || []), ""],
                                    }))
                                  }
                                  className="text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer py-1"
                                >
                                  + Şık Ekle ({OPTION_LETTERS[q.options.length]})
                                </button>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {q.options.map((opt, oIdx) => (
                                <div key={oIdx} className="flex items-center gap-1.5">
                                  <label className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-1 rounded-lg border border-[#D9D6CE] bg-white px-2 cursor-pointer shrink-0">
                                    <input
                                      type="radio"
                                      name={`rq-correct-${q.id}`}
                                      checked={(q.correctIndex ?? 0) === oIdx}
                                      onChange={() =>
                                        updateReadingQuestion(q.id, (cur) => ({
                                          ...cur,
                                          correctIndex: oIdx,
                                        }))
                                      }
                                      className="w-4 h-4 accent-[#0F6B6E]"
                                      aria-label={`Okuma sorusu şık ${OPTION_LETTERS[oIdx] || oIdx + 1} doğru cevap`}
                                    />
                                    <span className="text-xs font-bold text-[#1C2422]">
                                      {OPTION_LETTERS[oIdx] || oIdx + 1}
                                    </span>
                                  </label>
                                  <input
                                    type="text"
                                    value={opt}
                                    placeholder={`Şık ${OPTION_LETTERS[oIdx] || oIdx + 1} *`}
                                    onChange={(e) =>
                                      updateReadingQuestion(q.id, (cur) => ({
                                        ...cur,
                                        options: (cur.options || []).map((o, i) =>
                                          i === oIdx ? e.target.value : o
                                        ),
                                      }))
                                    }
                                    className={`${INPUT_WHITE_CLASS} ${
                                      hasError && !opt.trim() ? "border-[#C2412D]" : ""
                                    }`}
                                  />
                                  {q.options && q.options.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateReadingQuestion(q.id, (cur) => {
                                          const next = removeOptionSafely(
                                            cur.options || [],
                                            cur.correctIndex ?? 0,
                                            oIdx
                                          );
                                          return { ...cur, ...next };
                                        })
                                      }
                                      aria-label={`Şık ${OPTION_LETTERS[oIdx] || oIdx + 1} sil`}
                                      className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE] shrink-0 cursor-pointer"
                                    >
                                      <X className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <input
                              type="text"
                              value={q.sampleAnswer || ""}
                              placeholder="Örnek doğru cevap * (ör. Yes, he has.)"
                              onChange={(e) => {
                                const val = e.target.value;
                                updateReadingQuestion(q.id, (cur) => ({
                                  ...cur,
                                  sampleAnswer: val,
                                  acceptedKeywords:
                                    keywordsDraft[q.id] !== undefined
                                      ? cur.acceptedKeywords
                                      : val
                                          .split("|")
                                          .map((s) => s.trim())
                                          .filter(Boolean),
                                }));
                              }}
                              className={`${INPUT_WHITE_CLASS} ${
                                hasError && !q.sampleAnswer?.trim()
                                  ? "border-[#C2412D]"
                                  : ""
                              }`}
                            />
                            <input
                              type="text"
                              value={kwText}
                              placeholder="Kabul edilen cevaplar (| ile ayır, opsiyonel)"
                              onChange={(e) => {
                                const val = e.target.value;
                                setKeywordsDraft((prev) => ({
                                  ...prev,
                                  [q.id]: val,
                                }));
                                updateReadingQuestion(q.id, (cur) => ({
                                  ...cur,
                                  acceptedKeywords: val
                                    .split("|")
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                }));
                              }}
                              className={INPUT_WHITE_CLASS}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
