"use client";

import { useState } from "react";
import { ArrowLeft, Code2, Plus, Save, Trash2 } from "lucide-react";
import {
  FillBlankItem,
  GrammarSection,
  HomeworkUnit,
  MultipleChoiceItem,
  ReadingPassage,
  VocabItem,
} from "@/lib/types";

type EditorTab = "general" | "vocabulary" | "grammar" | "fillBlanks" | "multipleChoice" | "reading";

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
}

export default function TeacherUnitEditor({
  initialUnit,
  onCancel,
  onSaved,
}: {
  initialUnit: HomeworkUnit;
  onCancel: () => void;
  onSaved: (unit: HomeworkUnit) => void;
}) {
  const [unit, setUnit] = useState<HomeworkUnit>(initialUnit);
  const [tab, setTab] = useState<EditorTab>("general");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState("");
  const [bulkVocab, setBulkVocab] = useState("");

  async function handleSave(publishOverride?: boolean) {
    setError("");
    const toSave: HomeworkUnit =
      publishOverride !== undefined ? { ...unit, published: publishOverride } : unit;

    if (!toSave.title.trim()) {
      setError("Ünite başlığı boş bırakılamaz.");
      setTab("general");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(toSave),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Kaydedilirken hata oluştu.");
        setSaving(false);
        return;
      }
      onSaved(data.unit);
    } catch {
      setError("Sunucuya bağlanılamadı.");
      setSaving(false);
    }
  }

  function openJsonMode() {
    setJsonText(JSON.stringify(unit, null, 2));
    setJsonMode(true);
    setError("");
  }

  function applyJsonMode() {
    setError("");
    try {
      const parsed = JSON.parse(jsonText) as HomeworkUnit;
      if (!parsed || typeof parsed !== "object" || !parsed.title) {
        setError("Geçerli bir ünite JSON'u gerekli (en azından title alanı olmalı).");
        return;
      }
      setUnit({
        ...unit,
        ...parsed,
        id: parsed.id || unit.id,
        vocabulary: Array.isArray(parsed.vocabulary) ? parsed.vocabulary : [],
        grammar: Array.isArray(parsed.grammar) ? parsed.grammar : [],
        fillBlanks: Array.isArray(parsed.fillBlanks) ? parsed.fillBlanks : [],
        multipleChoice: Array.isArray(parsed.multipleChoice) ? parsed.multipleChoice : [],
      });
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
      const parts = line.split(/\s*[-=:]\s*/);
      return {
        id: newId("v"),
        word: (parts[0] || "").trim(),
        meaning: (parts[1] || "").trim(),
        example: (parts[2] || "").trim(),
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

  const tabs: { key: EditorTab; label: string; count?: number }[] = [
    { key: "general", label: "Genel" },
    { key: "vocabulary", label: "Kelimeler", count: unit.vocabulary.length },
    { key: "grammar", label: "Konu Özeti", count: unit.grammar.length },
    { key: "fillBlanks", label: "Boşluk", count: unit.fillBlanks.length },
    { key: "multipleChoice", label: "Test", count: unit.multipleChoice.length },
    { key: "reading", label: "Okuma", count: unit.reading?.text ? 1 : 0 },
  ];

  return (
    <div className="space-y-5">
      {/* Sticky action header */}
      <div className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border border-stone-200 hover:bg-stone-50 text-sm font-medium text-[#1C2422] shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Geri
          </button>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-[#1C2422] truncate">
              {unit.title || "Yeni Ödev"}
            </h2>
            <p className="text-xs text-[#5A6562]">
              {unit.published ? "Öğrenci ekranında yayında" : "Taslak (öğrenci göremez)"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={jsonMode ? () => setJsonMode(false) : openJsonMode}
            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[42px] rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer"
          >
            <Code2 className="w-4 h-4" />
            {jsonMode ? "Editöre Dön" : "JSON"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(false)}
            className="px-3.5 py-2 min-h-[42px] rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-xs sm:text-sm font-semibold text-[#1C2422] cursor-pointer disabled:opacity-50"
          >
            Taslak Kaydet
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 min-h-[42px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Kaydediliyor..." : "Kaydet ve Yayınla"}
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-[#FDF0EE] border border-[#C2412D]/30 text-[#C2412D] px-4 py-3 rounded-xl text-sm font-medium">
          {error}
        </div>
      )}

      {jsonMode ? (
        <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#1C2422]">
              JSON İçe / Dışa Aktarma
            </h3>
            <p className="text-sm text-[#5A6562] mt-1">
              Sohbetten aldığın bir ünite JSON&apos;unu buraya yapıştırıp doğrudan
              uygulayabilir veya mevcut üniteni kopyalayabilirsin.
            </p>
          </div>
          <textarea
            value={jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            rows={18}
            className="w-full p-3.5 rounded-lg border border-stone-300 bg-[#FAFAF8] font-mono text-xs sm:text-sm text-[#1C2422] focus:outline-none focus:border-[#0F6B6E]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setJsonMode(false)}
              className="px-4 py-2.5 rounded-lg border border-stone-300 text-sm font-medium cursor-pointer"
            >
              Vazgeç
            </button>
            <button
              type="button"
              onClick={applyJsonMode}
              className="px-4 py-2.5 rounded-lg bg-[#0F6B6E] text-white text-sm font-semibold cursor-pointer"
            >
              JSON&apos;u Uygula
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Section Tabs */}
          <div className="overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0">
            <div className="flex items-center gap-1.5 border-b border-stone-200 min-w-max">
              {tabs.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`px-3.5 py-2.5 min-h-[44px] text-sm font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                    tab === t.key
                      ? "border-[#0F6B6E] text-[#0F6B6E]"
                      : "border-transparent text-[#5A6562] hover:text-[#1C2422]"
                  }`}
                >
                  {t.label}
                  {t.count !== undefined && (
                    <span className="ml-1.5 text-xs opacity-65 tabular-nums">
                      ({t.count})
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* 1. GENERAL */}
          {tab === "general" && (
            <div className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-[#1C2422] mb-1">
                    Ödev Başlığı *
                  </label>
                  <input
                    type="text"
                    value={unit.title}
                    onChange={(e) => setUnit({ ...unit, title: e.target.value })}
                    placeholder="Örn: Have got / Has got ve Kişilik Kelimeleri"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-[#1C2422] mb-1">
                    Kısa Alt Başlık
                  </label>
                  <input
                    type="text"
                    value={unit.subtitle}
                    onChange={(e) => setUnit({ ...unit, subtitle: e.target.value })}
                    placeholder="Örn: Sahiplik cümleleri, 8 kelime ve kısa okuma parçası"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#1C2422] mb-1">
                    Ünite / Hafta Etiketi
                  </label>
                  <input
                    type="text"
                    value={unit.topicTag}
                    onChange={(e) => setUnit({ ...unit, topicTag: e.target.value })}
                    placeholder="Örn: Hafta 01"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#1C2422] mb-1">
                    Son Teslim Tarihi (Opsiyonel)
                  </label>
                  <input
                    type="date"
                    value={unit.dueDate || ""}
                    onChange={(e) => setUnit({ ...unit, dueDate: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-[#1C2422] mb-1">
                    Öğrenciye Not (Ünitenin en üstünde görünür)
                  </label>
                  <textarea
                    rows={2}
                    value={unit.teacherNote || ""}
                    onChange={(e) => setUnit({ ...unit, teacherNote: e.target.value })}
                    placeholder="Örn: Önce kelimeleri dinle, sonra soruları çöz."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>

                <div className="sm:col-span-2 pt-2">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={unit.published}
                      onChange={(e) => setUnit({ ...unit, published: e.target.checked })}
                      className="w-4 h-4 accent-[#0F6B6E]"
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
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-3">
                <p className="text-sm font-semibold text-[#1C2422]">
                  Hızlı Toplu Kelime Ekle
                </p>
                <p className="text-xs text-[#5A6562]">
                  Her satıra <code className="bg-stone-100 px-1 rounded">kelime = Türkçe anlamı = Örnek cümle</code> şeklinde yazabilirsin.
                </p>
                <textarea
                  rows={3}
                  value={bulkVocab}
                  onChange={(e) => setBulkVocab(e.target.value)}
                  placeholder={"noisy = gürültülü = The classroom is noisy.\ntidy = düzenli = My desk is tidy."}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8] text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleBulkVocabAdd}
                    className="px-3.5 py-2 rounded-lg bg-[#EDF5F5] hover:bg-[#DCEEEF] text-[#0F6B6E] text-sm font-semibold cursor-pointer"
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
                          { id: newId("v"), word: "", meaning: "", example: "" },
                        ],
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Tek Kelime Ekle
                  </button>
                </div>
              </div>

              {unit.vocabulary.map((item, idx) => (
                <div
                  key={item.id}
                  className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F6B6E] tabular-nums">
                      KELİME {String(idx + 1).padStart(2, "0")}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setUnit((prev) => ({
                          ...prev,
                          vocabulary: prev.vocabulary.filter((v) => v.id !== item.id),
                        }))
                      }
                      className="p-1.5 text-stone-400 hover:text-[#C2412D] cursor-pointer"
                      aria-label="Kelimeyi sil"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={item.word}
                      placeholder="İngilizce kelime (ör. brave)"
                      onChange={(e) =>
                        setUnit((prev) => ({
                          ...prev,
                          vocabulary: prev.vocabulary.map((v) =>
                            v.id === item.id ? { ...v, word: e.target.value } : v
                          ),
                        }))
                      }
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                    />
                    <input
                      type="text"
                      value={item.meaning}
                      placeholder="Türkçe anlamı (ör. cesur)"
                      onChange={(e) =>
                        setUnit((prev) => ({
                          ...prev,
                          vocabulary: prev.vocabulary.map((v) =>
                            v.id === item.id ? { ...v, meaning: e.target.value } : v
                          ),
                        }))
                      }
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                    />
                  </div>
                </div>
              ))}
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Konu Anlatımı Kartı Ekle
              </button>

              {unit.grammar.map((g, idx) => (
                <div
                  key={g.id}
                  className="bg-white border border-stone-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F6B6E]">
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
                      className="p-1.5 text-stone-400 hover:text-[#C2412D] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={g.title}
                    placeholder="Konu başlığı (ör. Have got / Has got)"
                    onChange={(e) =>
                      setUnit((prev) => ({
                        ...prev,
                        grammar: prev.grammar.map((x) =>
                          x.id === g.id ? { ...x, title: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />

                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold text-[#5A6562]">Örnek Cümleler</p>
                    {g.examples.map((ex, eIdx) => (
                      <div key={eIdx} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                                        i === eIdx ? { ...item, en: e.target.value } : item
                                      ),
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                                        i === eIdx ? { ...item, tr: e.target.value } : item
                                      ),
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                        />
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
                      className="text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer"
                    >
                      + Örnek cümle satırı ekle
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 4. FILL IN THE BLANKS */}
          {tab === "fillBlanks" && (
            <div className="space-y-4">
              <div className="bg-white border border-stone-200 rounded-xl p-5 space-y-2">
                <label className="block text-sm font-semibold text-[#1C2422]">
                  Kelime Bankası (Virgülle ayır — öğrenci dokunarak boşluğa koyabilir)
                </label>
                <input
                  type="text"
                  value={(unit.wordBankForBlanks || []).join(", ")}
                  onChange={(e) =>
                    setUnit({
                      ...unit,
                      wordBankForBlanks: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  placeholder="have got, has got, haven't got, hasn't got"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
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
                  setUnit((prev) => ({ ...prev, fillBlanks: [...prev.fillBlanks, nextFb] }));
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Boşluk Doldurma Sorusu Ekle
              </button>

              {unit.fillBlanks.map((fb, idx) => (
                <div
                  key={fb.id}
                  className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3"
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
                      className="p-1.5 text-stone-400 hover:text-[#C2412D] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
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
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={fb.answers.join(" ; ")}
                      placeholder="Doğru cevap (alternatif için | kullan: hasn't got|has not got)"
                      onChange={(e) =>
                        setUnit((prev) => ({
                          ...prev,
                          fillBlanks: prev.fillBlanks.map((x) =>
                            x.id === fb.id
                              ? {
                                  ...x,
                                  answers: e.target.value
                                    .split(";")
                                    .map((s) => s.trim()),
                                }
                              : x
                          ),
                        }))
                      }
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                    />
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
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                    />
                  </div>

                  <input
                    type="text"
                    value={fb.explanation || ""}
                    placeholder="Yanlış yaparsa gösterilecek kısa Türkçe açıklama"
                    onChange={(e) =>
                      setUnit((prev) => ({
                        ...prev,
                        fillBlanks: prev.fillBlanks.map((x) =>
                          x.id === fb.id ? { ...x, explanation: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>
              ))}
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Çoktan Seçmeli Soru Ekle
              </button>

              {unit.multipleChoice.map((mc, idx) => (
                <div
                  key={mc.id}
                  className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 space-y-3"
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
                          multipleChoice: prev.multipleChoice.filter((x) => x.id !== mc.id),
                        }))
                      }
                      className="p-1.5 text-stone-400 hover:text-[#C2412D] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={mc.question}
                    placeholder="Soru cümlesi"
                    onChange={(e) =>
                      setUnit((prev) => ({
                        ...prev,
                        multipleChoice: prev.multipleChoice.map((x) =>
                          x.id === mc.id ? { ...x, question: e.target.value } : x
                        ),
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {mc.options.map((opt, oIdx) => (
                      <div key={oIdx} className="flex items-center gap-2">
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
                          className="w-4 h-4 accent-[#0F6B6E] shrink-0"
                          title="Doğru şık olarak seç"
                        />
                        <input
                          type="text"
                          value={opt}
                          placeholder={`Şık ${["A", "B", "C", "D"][oIdx] || oIdx + 1}`}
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
                          className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                        />
                      </div>
                    ))}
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
                    className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                  />
                </div>
              ))}
            </div>
          )}

          {/* 6. READING */}
          {tab === "reading" && (
            <div className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-5">
              <div className="space-y-3">
                <label className="block text-sm font-semibold text-[#1C2422]">
                  Okuma Parçası Başlığı
                </label>
                <input
                  type="text"
                  value={unit.reading?.title || ""}
                  placeholder="Örn: Meet Leo!"
                  onChange={(e) => {
                    const base = ensureReading();
                    setUnit({ ...unit, reading: { ...base, title: e.target.value } });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                />

                <label className="block text-sm font-semibold text-[#1C2422] pt-2">
                  Paragraf Metni (İngilizce)
                </label>
                <textarea
                  rows={5}
                  value={unit.reading?.text || ""}
                  placeholder="5-7 cümlelik kısa bir İngilizce okuma metni..."
                  onChange={(e) => {
                    const base = ensureReading();
                    setUnit({ ...unit, reading: { ...base, text: e.target.value } });
                  }}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                />
              </div>

              {/* True / False editor */}
              <div className="pt-4 border-t border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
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
                            { id: newId("tf"), statement: "", answer: true, explanation: "" },
                          ],
                        },
                      });
                    }}
                    className="text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer"
                  >
                    + True/False Ekle
                  </button>
                </div>

                {(unit.reading?.trueFalse || []).map((tf) => (
                  <div
                    key={tf.id}
                    className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-3 rounded-lg bg-[#FAFAF8] border border-stone-200"
                  >
                    <input
                      type="text"
                      value={tf.statement}
                      placeholder="İngilizce cümle"
                      onChange={(e) => {
                        const base = ensureReading();
                        setUnit({
                          ...unit,
                          reading: {
                            ...base,
                            trueFalse: base.trueFalse.map((x) =>
                              x.id === tf.id ? { ...x, statement: e.target.value } : x
                            ),
                          },
                        });
                      }}
                      className="flex-1 px-3 py-2 rounded-lg border border-stone-300 bg-white"
                    />
                    <select
                      value={tf.answer ? "true" : "false"}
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
                      className="px-3 py-2 rounded-lg border border-stone-300 bg-white"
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
                            trueFalse: base.trueFalse.filter((x) => x.id !== tf.id),
                          },
                        });
                      }}
                      className="p-2 text-stone-400 hover:text-[#C2412D] cursor-pointer self-end sm:self-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Comprehension Questions editor */}
              <div className="pt-4 border-t border-stone-200 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-semibold text-[#1C2422]">
                    Okuma Anlama Soruları (Kısa Cevap)
                  </p>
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
                    className="text-xs font-semibold text-[#0F6B6E] hover:underline cursor-pointer"
                  >
                    + Anlama Sorusu Ekle
                  </button>
                </div>

                {(unit.reading?.questions || []).map((q) => (
                  <div
                    key={q.id}
                    className="p-3 rounded-lg bg-[#FAFAF8] border border-stone-200 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={q.question}
                        placeholder="İngilizce soru (ör. Has Leo got a cat?)"
                        onChange={(e) => {
                          const base = ensureReading();
                          setUnit({
                            ...unit,
                            reading: {
                              ...base,
                              questions: base.questions.map((x) =>
                                x.id === q.id ? { ...x, question: e.target.value } : x
                              ),
                            },
                          });
                        }}
                        className="flex-1 px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const base = ensureReading();
                          setUnit({
                            ...unit,
                            reading: {
                              ...base,
                              questions: base.questions.filter((x) => x.id !== q.id),
                            },
                          });
                        }}
                        className="p-2 text-stone-400 hover:text-[#C2412D] cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    {q.options && q.options.length > 0 ? (
                      <p className="text-xs text-[#5A6562]">
                        Çoktan seçmeli soru: {q.options.join(" / ")} (Doğru:{" "}
                        {q.options[q.correctIndex || 0]}) — Şıkları JSON sekmesinden
                        düzenleyebilirsin.
                      </p>
                    ) : (
                      <input
                        type="text"
                        value={q.sampleAnswer || ""}
                        placeholder="Örnek doğru cevap (ör. Yes, he has.)"
                        onChange={(e) => {
                          const base = ensureReading();
                          const val = e.target.value;
                          setUnit({
                            ...unit,
                            reading: {
                              ...base,
                              questions: base.questions.map((x) =>
                                x.id === q.id
                                  ? {
                                      ...x,
                                      sampleAnswer: val,
                                      acceptedKeywords: val
                                        .split("|")
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    }
                                  : x
                              ),
                            },
                          });
                        }}
                        className="w-full px-3 py-2 rounded-lg border border-stone-300 bg-white"
                      />
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
