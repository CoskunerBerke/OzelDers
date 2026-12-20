"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  HomeworkUnit,
  SiteSettings,
  StudentSubmission,
  SystemStatus,
} from "@/lib/types";
import TeacherUnitEditor from "./TeacherUnitEditor";

type MainTab = "units" | "generate" | "submissions" | "settings";

function formatDateTimeTr(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("tr-TR", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function createBlankUnit(nextNumber: number): HomeworkUnit {
  const now = new Date().toISOString();
  return {
    id: `odev-${Date.now().toString(36)}`,
    title: "",
    subtitle: "",
    topicTag: `Çalışma ${String(nextNumber).padStart(2, "0")}`,
    published: false,
    createdAt: now,
    updatedAt: now,
    teacherNote: "",
    vocabulary: [],
    wordBankForBlanks: [],
    grammar: [],
    fillBlanks: [],
    multipleChoice: [],
  };
}

export default function TeacherDashboard({
  initialSettings,
  initialUnits,
  initialSubmissions,
  status,
}: {
  initialSettings: SiteSettings;
  initialUnits: HomeworkUnit[];
  initialSubmissions: StudentSubmission[];
  status: SystemStatus;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<MainTab>("units");
  const [settings, setSettings] = useState<SiteSettings>(initialSettings);
  const [units, setUnits] = useState<HomeworkUnit[]>(initialUnits);
  const [submissions, setSubmissions] = useState<StudentSubmission[]>(initialSubmissions);
  const [editingUnit, setEditingUnit] = useState<HomeworkUnit | null>(null);

  // Toast feedback
  const [toast, setToast] = useState<string>("");
  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? "" : cur)), 3500);
  }

  // AI Generator state
  const [genMode, setGenMode] = useState<"mixed" | "vocabulary" | "grammar">("mixed");
  const [genTopic, setGenTopic] = useState("");
  const [genWords, setGenWords] = useState("");
  const [genNotes, setGenNotes] = useState("");
  const [genIncludeGrammar, setGenIncludeGrammar] = useState(true);
  const [genIncludeFill, setGenIncludeFill] = useState(true);
  const [genIncludeMc, setGenIncludeMc] = useState(true);
  const [genIncludeReading, setGenIncludeReading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState("");

  // Submissions expand state
  const [expandedSubId, setExpandedSubId] = useState<string | null>(
    initialSubmissions[0]?.id || null
  );

  // Settings saving
  const [savingSettings, setSavingSettings] = useState(false);

  async function handleLogout() {
    await fetch("/api/admin/auth/logout", { method: "POST" });
    router.refresh();
  }

  async function handleTogglePublish(unit: HomeworkUnit) {
    const updated = { ...unit, published: !unit.published };
    const res = await fetch("/api/admin/units", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(updated),
    });
    if (res.ok) {
      const data = await res.json();
      setUnits((prev) => prev.map((u) => (u.id === unit.id ? data.unit : u)));
      showToast(
        updated.published
          ? "Ödev öğrencinin ekranında yayınlandı."
          : "Ödev öğrenci ekranından gizlendi."
      );
    }
  }

  async function handleDeleteUnit(id: string) {
    if (!window.confirm("Bu ödevi kalıcı olarak silmek istediğine emin misin?")) {
      return;
    }
    const res = await fetch(`/api/admin/units/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setUnits((prev) => prev.filter((u) => u.id !== id));
      showToast("Ödev silindi.");
    }
  }

  async function handleDeleteSubmission(id: string) {
    const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSubmissions((prev) => prev.filter((s) => s.id !== id));
      showToast("Sonuç kaydı silindi.");
    }
  }

  async function handleGenerate() {
    setGenError("");
    if (!genTopic.trim() && !genWords.trim()) {
      setGenError("En az bir konu adı veya kelime listesi yazmalısın.");
      return;
    }

    setGenerating(true);
    try {
      const res = await fetch("/api/admin/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: genMode,
          gradeLevel: settings.gradeLabel,
          topic: genTopic,
          wordsRaw: genWords,
          customInstructions: genNotes,
          includeGrammar: genIncludeGrammar,
          includeFillBlanks: genIncludeFill,
          includeMultipleChoice: genIncludeMc,
          includeReading: genIncludeReading,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGenError(data.error || "Ödev üretilirken hata oluştu.");
        setGenerating(false);
        return;
      }

      setEditingUnit(data.unit);
      setGenerating(false);
      showToast("Taslak oluşturuldu! Kontrol edip yayınlayabilirsin.");
    } catch {
      setGenError("Bağlantı hatası oluştu.");
      setGenerating(false);
    }
  }

  async function handleSaveSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (res.ok) {
        const data = await res.json();
        setSettings(data.settings);
        showToast("Ayarlar kaydedildi.");
      }
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4]">
      {/* Teacher Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-stone-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="font-bold text-base sm:text-lg text-[#1C2422] whitespace-nowrap">
              Öğretmen Paneli
            </span>
            <span className="hidden sm:inline text-sm text-[#5A6562] ml-2">
              • {settings.studentName} ({settings.gradeLabel})
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 hover:bg-stone-50 text-xs sm:text-sm font-medium text-[#1C2422] whitespace-nowrap shrink-0"
            >
              <span>Öğrenci Ekranı</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#5A6562]" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg text-xs sm:text-sm font-medium text-[#5A6562] hover:text-[#C2412D] hover:bg-[#FDF0EE] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Çıkış</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Ephemeral storage warning on Vercel if Upstash not connected yet */}
        {status.storageMode === "memory-ephemeral" && (
          <div className="mb-5 bg-[#FEF7EC] border border-[#B45309]/30 rounded-xl px-4 py-3 text-sm text-[#1C2422]">
            <strong className="text-[#B45309]">Veritabanı henüz bağlı değil:</strong>{" "}
            Eklediğin ödevlerin ve öğrenci sonuçlarının kalıcı olması için Vercel projenin{" "}
            <strong>Storage → Upstash Redis</strong> bölümünden ücretsiz veritabanını bağla.
          </div>
        )}

        {toast && (
          <div className="mb-5 bg-[#ECF8F1] border border-[#1E7A4C]/30 text-[#1E7A4C] px-4 py-3 rounded-xl text-sm font-semibold">
            {toast}
          </div>
        )}

        {/* If editing a unit, show full editor */}
        {editingUnit ? (
          <TeacherUnitEditor
            initialUnit={editingUnit}
            onCancel={() => setEditingUnit(null)}
            onSaved={(savedUnit) => {
              setUnits((prev) => {
                const exists = prev.some((u) => u.id === savedUnit.id);
                return exists
                  ? prev.map((u) => (u.id === savedUnit.id ? savedUnit : u))
                  : [savedUnit, ...prev];
              });
              setEditingUnit(null);
              setTab("units");
              showToast(
                savedUnit.published
                  ? "Ödev kaydedildi ve öğrenci ekranında yayınlandı."
                  : "Ödev taslak olarak kaydedildi."
              );
            }}
          />
        ) : (
          <>
            {/* Navigation Tabs */}
            <nav className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar">
              <div className="flex items-center gap-2 border-b border-stone-200 min-w-max">
                {[
                  { key: "units" as const, label: `Ödevler (${units.length})` },
                  { key: "generate" as const, label: "Akıllı Ödev Oluştur" },
                  {
                    key: "submissions" as const,
                    label: `Öğrenci Sonuçları (${submissions.length})`,
                  },
                  { key: "settings" as const, label: "Ayarlar" },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setTab(item.key)}
                    className={`px-3.5 py-3 min-h-[44px] text-sm font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      tab === item.key
                        ? "border-[#0F6B6E] text-[#0F6B6E]"
                        : "border-transparent text-[#5A6562] hover:text-[#1C2422]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </nav>

            {/* ==================== TAB 1: UNITS ==================== */}
            {tab === "units" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-[#1C2422]">Ödev Listesi</h1>
                    <p className="text-sm text-[#5A6562]">
                      Sadece &ldquo;Yayında&rdquo; olan ödevler {settings.studentName}&apos;un
                      ekranında görünür.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setTab("generate")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      AI ile Ödev Üret
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingUnit(createBlankUnit(units.length + 1))}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg border border-stone-300 bg-white hover:bg-stone-50 text-sm font-semibold text-[#1C2422] whitespace-nowrap cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      Manuel Ekle
                    </button>
                  </div>
                </div>

                {units.length === 0 ? (
                  <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
                    <p className="font-semibold text-[#1C2422]">Henüz ödev eklenmemiş.</p>
                    <p className="text-sm text-[#5A6562] mt-1">
                      Yukarıdan AI ile hızlıca üretebilir veya manuel yeni ödev oluşturabilirsin.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {units.map((unit) => (
                      <div
                        key={unit.id}
                        className="bg-white border border-stone-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold mb-1">
                            <span
                              className={
                                unit.published ? "text-[#1E7A4C]" : "text-[#B45309]"
                              }
                            >
                              {unit.published ? "● Yayında" : "○ Taslak"}
                            </span>
                            <span className="text-stone-400">·</span>
                            <span className="text-[#5A6562]">{unit.topicTag}</span>
                          </div>
                          <h2 className="text-base sm:text-lg font-bold text-[#1C2422] break-words">
                            {unit.title}
                          </h2>
                          <p className="mt-1 text-xs sm:text-sm text-[#5A6562]">
                            {unit.vocabulary.length} Kelime · {unit.grammar.length} Konu ·{" "}
                            {unit.fillBlanks.length} Boşluk · {unit.multipleChoice.length} Test
                            {unit.reading ? " · Okuma" : ""}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-stone-100">
                          <button
                            type="button"
                            onClick={() => handleTogglePublish(unit)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 hover:bg-stone-50 text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer"
                          >
                            {unit.published ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" />
                                Gizle
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5 text-[#0F6B6E]" />
                                Yayınla
                              </>
                            )}
                          </button>

                          <Link
                            href={`/calisma/${unit.id}?preview=1`}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg border border-stone-200 hover:bg-stone-50 text-xs sm:text-sm font-medium text-[#1C2422]"
                          >
                            Önizle
                          </Link>

                          <button
                            type="button"
                            onClick={() => setEditingUnit(unit)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[40px] rounded-lg bg-[#EDF5F5] hover:bg-[#DCEEEF] text-[#0F6B6E] text-xs sm:text-sm font-semibold cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            Düzenle
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDeleteUnit(unit.id)}
                            aria-label="Ödevi sil"
                            className="p-2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-stone-400 hover:text-[#C2412D] hover:bg-[#FDF0EE] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 2: AI GENERATOR ==================== */}
            {tab === "generate" && (
              <section className="bg-white border border-stone-200 rounded-xl p-5 sm:p-7 space-y-5">
                <div>
                  <h1 className="text-xl font-bold text-[#1C2422]">
                    Akıllı Ödev Oluşturucu
                  </h1>
                  <p className="mt-1 text-sm text-[#5A6562]">
                    Kelime listesi veya dilbilgisi konusunu yaz; {settings.gradeLabel}{" "}
                    seviyesinde kelime kartları, konu özeti, boşluk doldurma, test ve okuma
                    parçası taslağı saniyeler içinde hazırlansın. Yayınlamadan önce her soruyu
                    düzenleyebilirsin.
                  </p>
                </div>

                {!status.geminiConfigured && (
                  <div className="bg-[#FEF7EC] border-l-4 border-[#B45309] rounded-r-lg p-4 text-sm text-[#1C2422] space-y-1">
                    <p className="font-semibold text-[#B45309]">
                      Gemini API Anahtarı Henüz Eklenmemiş
                    </p>
                    <p className="text-[#5A6562]">
                      Otomatik üretim için Google AI Studio&apos;dan (aistudio.google.com)
                      ücretsiz API anahtarı alıp Vercel&apos;de{" "}
                      <code className="bg-white px-1.5 py-0.5 rounded border border-stone-200">
                        GEMINI_API_KEY
                      </code>{" "}
                      olarak eklemen yeterli. O zamana kadar &ldquo;Ödevler → Manuel Ekle →
                      JSON&rdquo; üzerinden de anında ödev ekleyebilirsin.
                    </p>
                  </div>
                )}

                {/* Mode selector */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {[
                    { key: "mixed" as const, label: "Kelime + Konu" },
                    { key: "vocabulary" as const, label: "Sadece Kelimelerden" },
                    { key: "grammar" as const, label: "Dilbilgisi Konusundan" },
                  ].map((m) => (
                    <button
                      key={m.key}
                      type="button"
                      onClick={() => setGenMode(m.key)}
                      className={`px-3.5 py-2.5 min-h-[44px] rounded-lg border text-sm font-semibold cursor-pointer transition-colors ${
                        genMode === m.key
                          ? "border-[#0F6B6E] bg-[#EDF5F5] text-[#0B4F52]"
                          : "border-stone-200 bg-[#FAFAF8] text-[#5A6562] hover:text-[#1C2422]"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <div className="space-y-4">
                  {genMode !== "vocabulary" && (
                    <div>
                      <label className="block text-sm font-semibold text-[#1C2422] mb-1.5">
                        Dilbilgisi Konusu / Ünite Başlığı
                      </label>
                      <input
                        type="text"
                        value={genTopic}
                        onChange={(e) => setGenTopic(e.target.value)}
                        placeholder="Örn: Have got / Has got, Simple Present Tense, Can / Can't, Must / Mustn't"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                      />
                    </div>
                  )}

                  {genMode !== "grammar" && (
                    <div>
                      <label className="block text-sm font-semibold text-[#1C2422] mb-1.5">
                        Verilecek Kelimeler (virgülle veya alt alta yaz)
                      </label>
                      <textarea
                        rows={4}
                        value={genWords}
                        onChange={(e) => setGenWords(e.target.value)}
                        placeholder="Örn: noisy, tidy, naughty, nervous, lazy, polite, calm, messy, brave, kind, afraid of, solve"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-semibold text-[#1C2422] mb-2">
                      Hangi Bölümler Oluşturulsun?
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-sm">
                      {[
                        { label: "Konu Özeti", val: genIncludeGrammar, set: setGenIncludeGrammar },
                        { label: "Boşluk Doldurma", val: genIncludeFill, set: setGenIncludeFill },
                        { label: "Çoktan Seçmeli", val: genIncludeMc, set: setGenIncludeMc },
                        { label: "Okuma Parçası", val: genIncludeReading, set: setGenIncludeReading },
                      ].map((opt) => (
                        <label
                          key={opt.label}
                          className="flex items-center gap-2 p-2.5 rounded-lg border border-stone-200 bg-[#FAFAF8] cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={opt.val}
                            onChange={(e) => opt.set(e.target.checked)}
                            className="w-4 h-4 accent-[#0F6B6E]"
                          />
                          <span className="font-medium text-[#1C2422]">{opt.label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-[#1C2422] mb-1.5">
                      Ek Yönerge (Opsiyonel)
                    </label>
                    <input
                      type="text"
                      value={genNotes}
                      onChange={(e) => setGenNotes(e.target.value)}
                      placeholder="Örn: Okuma parçası futbol veya hayvanlarla ilgili olsun, cümleler kısa kalsın."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                    />
                  </div>
                </div>

                {genError && (
                  <p className="text-sm font-medium text-[#C2412D] bg-[#FDF0EE] px-4 py-3 rounded-lg">
                    {genError}
                  </p>
                )}

                <div className="pt-2">
                  <button
                    type="button"
                    disabled={generating}
                    onClick={handleGenerate}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[48px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] disabled:opacity-60 text-white text-sm sm:text-base font-semibold cursor-pointer"
                  >
                    {generating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Ödev Taslağı Hazırlanıyor...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Ödev Taslağı Oluştur
                      </>
                    )}
                  </button>
                </div>
              </section>
            )}

            {/* ==================== TAB 3: SUBMISSIONS ==================== */}
            {tab === "submissions" && (
              <section className="space-y-4">
                <div>
                  <h1 className="text-xl font-bold text-[#1C2422]">Öğrenci Sonuçları</h1>
                  <p className="text-sm text-[#5A6562]">
                    {settings.studentName} bir çalışmayı bitirip gönderdiğinde puanı ve
                    yanlış yaptığı sorular burada listelenir.
                  </p>
                </div>

                {submissions.length === 0 ? (
                  <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
                    <p className="font-semibold text-[#1C2422]">
                      Henüz tamamlanmış çalışma yok.
                    </p>
                    <p className="text-sm text-[#5A6562] mt-1">
                      Öğrenci bir ödevi bitirip gönderdiğinde burada görünecek.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {submissions.map((sub) => {
                      const isExpanded = expandedSubId === sub.id;
                      const wrongItems = sub.details.filter((d) => !d.isCorrect);

                      return (
                        <div
                          key={sub.id}
                          className="bg-white border border-stone-200 rounded-xl overflow-hidden"
                        >
                          <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSubId(isExpanded ? null : sub.id)
                              }
                              className="flex-1 text-left min-w-0 cursor-pointer"
                            >
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#5A6562]">
                                <span>{formatDateTimeTr(sub.submittedAt)}</span>
                                <span
                                  className={`font-bold ${
                                    sub.scorePercent >= 80
                                      ? "text-[#1E7A4C]"
                                      : sub.scorePercent >= 55
                                        ? "text-[#B45309]"
                                        : "text-[#C2412D]"
                                  }`}
                                >
                                  %{sub.scorePercent} ({sub.correctCount}/{sub.totalQuestions}{" "}
                                  Doğru)
                                </span>
                                {wrongItems.length > 0 && (
                                  <span className="text-[#C2412D]">
                                    {wrongItems.length} yanlış
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 text-base font-bold text-[#1C2422] truncate">
                                {sub.unitTitle}
                              </p>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSubId(isExpanded ? null : sub.id)
                                }
                                className="p-2 text-[#5A6562] hover:text-[#1C2422] cursor-pointer"
                                aria-label="Detayı aç/kapat"
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSubmission(sub.id)}
                                className="p-2 text-stone-400 hover:text-[#C2412D] cursor-pointer"
                                aria-label="Sonucu sil"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>

                          {isExpanded && (
                            <div className="border-t border-stone-200 bg-[#FAFAF8] p-4 sm:p-5 space-y-2.5">
                              {sub.details.map((d, idx) => (
                                <div
                                  key={`${d.questionId}-${idx}`}
                                  className="bg-white border border-stone-200/90 rounded-lg p-3 text-sm flex items-start justify-between gap-3"
                                >
                                  <div className="min-w-0 space-y-1">
                                    <p className="font-medium text-[#1C2422] break-words">
                                      {d.prompt}
                                    </p>
                                    <p className="text-xs sm:text-sm text-[#5A6562]">
                                      Öğrenci cevabı:{" "}
                                      <strong
                                        className={
                                          d.isCorrect
                                            ? "text-[#1E7A4C]"
                                            : "text-[#C2412D]"
                                        }
                                      >
                                        {d.studentAnswer}
                                      </strong>
                                      {!d.isCorrect && (
                                        <>
                                          {" "}
                                          · Doğrusu:{" "}
                                          <strong className="text-[#1E7A4C]">
                                            {d.correctAnswer}
                                          </strong>
                                        </>
                                      )}
                                    </p>
                                  </div>
                                  <span className="shrink-0 mt-0.5">
                                    {d.isCorrect ? (
                                      <Check className="w-4 h-4 text-[#1E7A4C]" />
                                    ) : (
                                      <X className="w-4 h-4 text-[#C2412D]" />
                                    )}
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 4: SETTINGS ==================== */}
            {tab === "settings" && (
              <section className="space-y-5">
                <div className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6 space-y-4">
                  <h1 className="text-xl font-bold text-[#1C2422]">Genel Ayarlar</h1>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-[#1C2422] mb-1">
                        Öğrenci Adı
                      </label>
                      <input
                        type="text"
                        value={settings.studentName}
                        onChange={(e) =>
                          setSettings({ ...settings, studentName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-[#1C2422] mb-1">
                        Öğretmen Adı
                      </label>
                      <input
                        type="text"
                        value={settings.teacherName}
                        onChange={(e) =>
                          setSettings({ ...settings, teacherName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-[#1C2422] mb-1">
                        Sınıf / Ders Etiketi
                      </label>
                      <input
                        type="text"
                        value={settings.gradeLabel}
                        onChange={(e) =>
                          setSettings({ ...settings, gradeLabel: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-[#1C2422] mb-1">
                        Öğrenci Ana Sayfa Karşılama Notu
                      </label>
                      <textarea
                        rows={2}
                        value={settings.welcomeNote}
                        onChange={(e) =>
                          setSettings({ ...settings, welcomeNote: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 bg-[#FAFAF8]"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={handleSaveSettings}
                    className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? "Kaydediliyor..." : "Ayarları Kaydet"}
                  </button>
                </div>

                {/* System Status Table */}
                <div className="bg-white border border-stone-200 rounded-xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#1C2422] mb-3">
                    Sistem Bağlantı Durumu
                  </h2>
                  <dl className="divide-y divide-stone-100 text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5A6562]">Veritabanı</dt>
                      <dd className="font-semibold text-[#1C2422]">
                        {status.storageMode === "upstash-redis"
                          ? "Upstash Redis Bağlı"
                          : status.storageMode === "local-file"
                            ? "Yerel Dosya Modu (Geliştirme)"
                            : "Bağlı Değil (Vercel'de Upstash Redis ekle)"}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5A6562]">Gemini AI Ödev Üretici</dt>
                      <dd className="font-semibold text-[#1C2422]">
                        {status.geminiConfigured
                          ? "Aktif (GEMINI_API_KEY tanımlı)"
                          : "Anahtar bekleniyor (GEMINI_API_KEY)"}
                      </dd>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-4">
                      <dt className="text-[#5A6562]">Öğretmen Şifresi</dt>
                      <dd className="font-semibold text-[#1C2422]">
                        {status.usingDefaultPassword
                          ? "Varsayılan şifre (Vercel'de ADMIN_PASSWORD ile değiştir)"
                          : "Özel şifre aktif"}
                      </dd>
                    </div>
                  </dl>
                </div>
              </section>
            )}
          </>
        )}
      </main>
    </div>
  );
}
