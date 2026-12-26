"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react";
import {
  HomeworkUnit,
  SiteSettings,
  StudentSubmission,
  SubmissionDetail,
  SystemStatus,
} from "@/lib/types";
import TeacherUnitEditor from "./TeacherUnitEditor";

type MainTab = "units" | "submissions" | "settings";

const SECTION_LABELS: Record<SubmissionDetail["section"], string> = {
  fillBlank: "Boşluk Doldurma",
  multipleChoice: "Test",
  readingTF: "Okuma T/F",
  readingQ: "Okuma Soru",
};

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

function createUniqueUnitId(existingIds: Set<string>): string {
  let candidate = `odev-${Date.now().toString(36)}`;
  while (existingIds.has(candidate)) {
    const suffix = Math.random().toString(36).slice(2, 5);
    candidate = `odev-${Date.now().toString(36)}-${suffix}`;
  }
  return candidate;
}

function cloneUnitAsDraft(unit: HomeworkUnit, existingIds: Set<string>): HomeworkUnit {
  const now = new Date().toISOString();
  const deepCopy: HomeworkUnit = JSON.parse(JSON.stringify(unit));
  const baseTitle = (deepCopy.title || "Adsız Ödev").trim();
  return {
    ...deepCopy,
    id: createUniqueUnitId(existingIds),
    title: `${baseTitle} (Kopya)`,
    published: false,
    createdAt: now,
    updatedAt: now,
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

  const [toast, setToast] = useState<string>("");
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [errorBanner, setErrorBanner] = useState<string>("");
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);

  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(null);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);

  const [expandedSubId, setExpandedSubId] = useState<string | null>(
    initialSubmissions[0]?.id || null
  );
  const [onlyWrongBySubId, setOnlyWrongBySubId] = useState<Record<string, boolean>>({});
  const [unitFilter, setUnitFilter] = useState<string>("all");

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  function showToast(msg: string) {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = setTimeout(() => {
      setToast("");
      toastTimerRef.current = null;
    }, 3500);
  }

  async function reportApiError(res: Response, fallbackMsg: string) {
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) {
      setSessionExpired(true);
      setErrorBanner("Oturumun süresi doldu. Devam etmek için yeniden giriş yap.");
      return;
    }
    setErrorBanner(
      typeof data.error === "string" && data.error.trim() ? data.error : fallbackMsg
    );
  }

  // Dashboard summary metrics
  const summary = useMemo(() => {
    const publishedCount = units.filter((u) => u.published).length;
    const draftCount = units.length - publishedCount;
    const totalSubmissions = submissions.length;
    const avgScore =
      totalSubmissions > 0
        ? Math.round(
            submissions.reduce((acc, s) => acc + s.scorePercent, 0) / totalSubmissions
          )
        : null;
    return { publishedCount, draftCount, totalSubmissions, avgScore };
  }, [units, submissions]);

  // Unit filter options for Submissions tab
  const unitFilterOptions = useMemo(() => {
    const map = new Map<string, { id: string; title: string; count: number }>();
    for (const u of units) {
      map.set(u.id, {
        id: u.id,
        title: u.title || u.topicTag || u.id,
        count: 0,
      });
    }
    for (const s of submissions) {
      const existing = map.get(s.unitId);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(s.unitId, { id: s.unitId, title: s.unitTitle, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [units, submissions]);

  const filteredSubmissions = useMemo(() => {
    if (unitFilter === "all") return submissions;
    return submissions.filter((s) => s.unitId === unitFilter);
  }, [submissions, unitFilter]);

  async function handleLogout() {
    if (busyId === "logout") return;
    setBusyId("logout");
    setErrorBanner("");
    try {
      const res = await fetch("/api/admin/auth/logout", { method: "POST" });
      if (!res.ok) {
        await reportApiError(res, "Çıkış yapılırken bir sorun oluştu.");
        return;
      }
      router.refresh();
    } catch {
      setErrorBanner("Sunucuya bağlanılamadı. Çıkış işlemi tamamlanamadı.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleTogglePublish(unit: HomeworkUnit) {
    const actionKey = `publish:${unit.id}`;
    if (busyId) return;
    setBusyId(actionKey);
    setErrorBanner("");
    setConfirmDeleteUnitId(null);

    try {
      const updated = { ...unit, published: !unit.published };
      const res = await fetch("/api/admin/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      if (!res.ok) {
        await reportApiError(res, "Ödev yayın durumu güncellenemedi.");
        return;
      }
      const data = await res.json();
      setUnits((prev) => prev.map((u) => (u.id === unit.id ? data.unit : u)));
      showToast(
        updated.published
          ? "Ödev öğrencinin ekranında yayınlandı."
          : "Ödev öğrenci ekranından gizlendi."
      );
    } catch {
      setErrorBanner("Bağlantı hatası: Ödev yayın durumu güncellenemedi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDuplicateUnit(unit: HomeworkUnit) {
    const actionKey = `duplicate:${unit.id}`;
    if (busyId) return;
    setBusyId(actionKey);
    setErrorBanner("");
    setConfirmDeleteUnitId(null);

    try {
      const existingIds = new Set(units.map((u) => u.id));
      const cloned = cloneUnitAsDraft(unit, existingIds);
      const res = await fetch("/api/admin/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cloned),
      });
      if (!res.ok) {
        await reportApiError(res, "Ödev kopyalanamadı.");
        return;
      }
      const data = await res.json();
      setUnits((prev) => [data.unit, ...prev]);
      showToast("Ödev taslak olarak kopyalandı.");
    } catch {
      setErrorBanner("Bağlantı hatası: Ödev kopyalanamadı.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteUnit(id: string) {
    const actionKey = `delete-unit:${id}`;
    if (busyId) return;
    setBusyId(actionKey);
    setErrorBanner("");

    try {
      const res = await fetch(`/api/admin/units/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        await reportApiError(res, "Ödev silinemedi.");
        return;
      }
      setUnits((prev) => prev.filter((u) => u.id !== id));
      setConfirmDeleteUnitId(null);
      showToast("Ödev silindi.");
    } catch {
      setErrorBanner("Bağlantı hatası: Ödev silinemedi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDeleteSubmission(id: string) {
    const actionKey = `delete-sub:${id}`;
    if (busyId) return;
    setBusyId(actionKey);
    setErrorBanner("");

    try {
      const res = await fetch(`/api/admin/submissions/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        await reportApiError(res, "Sonuç kaydı silinemedi.");
        return;
      }
      setSubmissions((prev) => prev.filter((s) => s.id !== id));
      setConfirmDeleteSubId(null);
      setExpandedSubId((cur) => (cur === id ? null : cur));
      showToast("Sonuç kaydı silindi.");
    } catch {
      setErrorBanner("Bağlantı hatası: Sonuç kaydı silinemedi.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveSettings() {
    if (savingSettings) return;
    setSavingSettings(true);
    setErrorBanner("");
    try {
      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) {
        await reportApiError(res, "Ayarlar kaydedilemedi.");
        return;
      }
      const data = await res.json();
      setSettings(data.settings);
      showToast("Ayarlar kaydedildi.");
    } catch {
      setErrorBanner("Bağlantı hatası: Ayarlar kaydedilemedi.");
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F7F4] text-[#1C2422]">
      {/* Teacher Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E6E4DD]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="min-w-0 flex items-center gap-2">
            <span className="font-bold text-base sm:text-lg text-[#1C2422] whitespace-nowrap tracking-tight">
              Öğretmen Paneli
            </span>
            <span className="hidden sm:inline text-sm text-[#5A6562] truncate">
              · {settings.studentName} ({settings.gradeLabel})
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#E6E4DD] hover:bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#1C2422] whitespace-nowrap shrink-0 transition-colors"
            >
              <span>Öğrenci Ekranı</span>
              <ExternalLink className="w-3.5 h-3.5 text-[#5A6562]" aria-hidden="true" />
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              disabled={busyId === "logout"}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] min-w-[44px] justify-center rounded-lg text-xs sm:text-sm font-medium text-[#5A6562] hover:text-[#C2412D] hover:bg-[#FDF0EE] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              aria-label="Çıkış yap"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">
                {busyId === "logout" ? "Çıkılıyor..." : "Çıkış"}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {status.storageMode === "memory-ephemeral" && (
          <div className="mb-5 bg-[#FEF7EC] border border-[#B45309]/30 rounded-xl px-4 py-3 text-sm text-[#1C2422]">
            <strong className="text-[#B45309]">Veritabanı henüz bağlı değil:</strong>{" "}
            Eklediğin ödevlerin ve öğrenci sonuçlarının kalıcı olması için Vercel
            Environment Variables bölümüne Upstash Redis bilgilerini ekle.
          </div>
        )}

        {sessionExpired && (
          <div
            role="alert"
            className="mb-5 bg-[#FEF7EC] border border-[#B45309]/35 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-sm text-[#1C2422]">
              <AlertCircle
                className="w-4 h-4 text-[#B45309] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-[#B45309]">Oturumun süresi doldu</p>
                <p className="text-[#5A6562] mt-0.5">
                  Değişiklik yapmaya devam etmek için yeniden giriş yapmalısın.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => router.refresh()}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Yeniden Giriş Yap
            </button>
          </div>
        )}

        {errorBanner && !sessionExpired && (
          <div
            role="alert"
            className="mb-5 bg-[#FDF0EE] border border-[#C2412D]/30 text-[#C2412D] px-4 py-3 rounded-xl text-sm font-medium flex items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 min-w-0">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="break-words">{errorBanner}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorBanner("")}
              aria-label="Hata mesajını kapat"
              className="min-w-[44px] min-h-[44px] -my-2 -mr-2 inline-flex items-center justify-center rounded-lg text-[#C2412D]/80 hover:text-[#C2412D] hover:bg-[#C2412D]/10 shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="mb-5 bg-[#ECF8F1] border border-[#1E7A4C]/30 text-[#1E7A4C] px-4 py-3 rounded-xl text-sm font-semibold flex items-center justify-between gap-3"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast("")}
              aria-label="Bildirimi kapat"
              className="min-w-[44px] min-h-[44px] -my-2 -mr-2 inline-flex items-center justify-center rounded-lg text-[#1E7A4C]/70 hover:text-[#1E7A4C] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {editingUnit ? (
          <TeacherUnitEditor
            initialUnit={editingUnit}
            onCancel={() => {
              setEditingUnit(null);
              setErrorBanner("");
            }}
            onSessionExpired={() => {
              setSessionExpired(true);
            }}
            onSaved={(savedUnit) => {
              setUnits((prev) => {
                const exists = prev.some((u) => u.id === savedUnit.id);
                return exists
                  ? prev.map((u) => (u.id === savedUnit.id ? savedUnit : u))
                  : [savedUnit, ...prev];
              });
              setEditingUnit(null);
              setTab("units");
              setErrorBanner("");
              showToast(
                savedUnit.published
                  ? "Ödev kaydedildi ve öğrenci ekranında yayınlandı."
                  : "Ödev taslak olarak kaydedildi."
              );
            }}
          />
        ) : (
          <>
            {/* Editorial Summary Strip */}
            <section
              aria-label="Genel Özet"
              className="mb-6 grid grid-cols-2 sm:grid-cols-4 gap-px bg-[#E6E4DD] border border-[#E6E4DD] rounded-xl overflow-hidden"
            >
              <div className="bg-white px-4 py-3.5">
                <p className="text-xs font-medium text-[#5A6562]">Yayında Ödev</p>
                <p className="mt-1 text-xl sm:text-2xl font-bold text-[#0F6B6E] tabular-nums">
                  {summary.publishedCount}
                </p>
              </div>
              <div className="bg-white px-4 py-3.5">
                <p className="text-xs font-medium text-[#5A6562]">Taslak</p>
                <p className="mt-1 text-xl sm:text-2xl font-bold text-[#1C2422] tabular-nums">
                  {summary.draftCount}
                </p>
              </div>
              <div className="bg-white px-4 py-3.5">
                <p className="text-xs font-medium text-[#5A6562]">Toplam Çözüm</p>
                <p className="mt-1 text-xl sm:text-2xl font-bold text-[#1C2422] tabular-nums">
                  {summary.totalSubmissions}
                </p>
              </div>
              <div className="bg-white px-4 py-3.5">
                <p className="text-xs font-medium text-[#5A6562]">Ortalama Başarı</p>
                <p
                  className={`mt-1 text-xl sm:text-2xl font-bold tabular-nums ${
                    summary.avgScore === null
                      ? "text-[#5A6562]"
                      : summary.avgScore >= 80
                        ? "text-[#1E7A4C]"
                        : summary.avgScore >= 55
                          ? "text-[#B45309]"
                          : "text-[#C2412D]"
                  }`}
                >
                  {summary.avgScore !== null ? `%${summary.avgScore}` : "—"}
                </p>
              </div>
            </section>

            {/* Navigation Tabs */}
            <nav
              aria-label="Yönetim bölümleri"
              className="mb-6 -mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto no-scrollbar"
            >
              <div className="flex items-center gap-2 border-b border-[#E6E4DD] min-w-max">
                {[
                  { key: "units" as const, label: `Ödevler (${units.length})` },
                  {
                    key: "submissions" as const,
                    label: `Öğrenci Sonuçları (${submissions.length})`,
                  },
                  { key: "settings" as const, label: "Ayarlar" },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setTab(item.key);
                      setConfirmDeleteUnitId(null);
                      setConfirmDeleteSubId(null);
                    }}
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
                    <h1 className="text-xl font-bold text-[#1C2422] tracking-tight">
                      Ödev Listesi
                    </h1>
                    <p className="text-sm text-[#5A6562] mt-0.5">
                      Sadece &ldquo;Yayında&rdquo; olan ödevler {settings.studentName}&apos;un
                      ekranında görünür.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorBanner("");
                      setConfirmDeleteUnitId(null);
                      setEditingUnit(createBlankUnit(units.length + 1));
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold whitespace-nowrap cursor-pointer transition-colors"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    Yeni Ödev Ekle
                  </button>
                </div>

                {units.length === 0 ? (
                  <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center">
                    <p className="font-semibold text-[#1C2422]">Henüz ödev eklenmemiş.</p>
                    <p className="text-sm text-[#5A6562] mt-1">
                      Yukarıdan yeni bir ödev ekleyebilir veya mevcut bir üniteyi
                      buradan yönetebilirsin.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {units.map((unit) => {
                      const isToggling = busyId === `publish:${unit.id}`;
                      const isDuplicating = busyId === `duplicate:${unit.id}`;
                      const isDeleting = busyId === `delete-unit:${unit.id}`;
                      const isAnyBusy = busyId !== null;
                      const isConfirmingDelete = confirmDeleteUnitId === unit.id;

                      return (
                        <div
                          key={unit.id}
                          className={`bg-white border border-[#E6E4DD] border-l-[3px] rounded-xl p-4 sm:p-5 space-y-3.5 ${
                            unit.published
                              ? "border-l-[#0F6B6E]"
                              : "border-l-[#D9D6CE]"
                          }`}
                        >
                          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold mb-1">
                                <span
                                  className={
                                    unit.published ? "text-[#1E7A4C]" : "text-[#B45309]"
                                  }
                                >
                                  {unit.published ? "● Yayında" : "○ Taslak"}
                                </span>
                                <span className="text-[#D9D6CE]">·</span>
                                <span className="text-[#5A6562]">{unit.topicTag}</span>
                                {unit.dueDate && (
                                  <>
                                    <span className="text-[#D9D6CE]">·</span>
                                    <span className="text-[#5A6562]">
                                      Teslim: {unit.dueDate}
                                    </span>
                                  </>
                                )}
                              </div>
                              <h2 className="text-base sm:text-lg font-bold text-[#1C2422] break-words">
                                {unit.title || "Başlıksız Ödev"}
                              </h2>
                              <p className="mt-1 text-xs sm:text-sm text-[#5A6562]">
                                {unit.vocabulary.length}{" "}
                                {unit.language === "tr" ? "Kavram" : "Kelime"} ·{" "}
                                {unit.grammar.length} Konu ·{" "}
                                {unit.fillBlanks.length} Boşluk · {unit.multipleChoice.length}{" "}
                                Test
                                {unit.reading?.text ? " · Okuma" : ""}
                              </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-[#E6E4DD]">
                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() => handleTogglePublish(unit)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#E6E4DD] hover:bg-[#FAFAF8] disabled:opacity-50 text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer transition-colors whitespace-nowrap"
                              >
                                {isToggling ? (
                                  "Güncelleniyor..."
                                ) : unit.published ? (
                                  <>
                                    <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                    Gizle
                                  </>
                                ) : (
                                  <>
                                    <Eye
                                      className="w-3.5 h-3.5 text-[#0F6B6E]"
                                      aria-hidden="true"
                                    />
                                    Yayınla
                                  </>
                                )}
                              </button>

                              <Link
                                href={`/calisma/${unit.id}?preview=1`}
                                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#E6E4DD] hover:bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#1C2422] transition-colors whitespace-nowrap"
                              >
                                Önizle
                              </Link>

                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() => handleDuplicateUnit(unit)}
                                title="Ödevi taslak olarak çoğalt"
                                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg border border-[#E6E4DD] hover:bg-[#FAFAF8] disabled:opacity-50 text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer transition-colors whitespace-nowrap"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#5A6562]" aria-hidden="true" />
                                {isDuplicating ? "Kopyalanıyor..." : "Kopyala"}
                              </button>

                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() => {
                                  setErrorBanner("");
                                  setConfirmDeleteUnitId(null);
                                  setEditingUnit(unit);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-lg bg-[#EDF5F5] hover:bg-[#DCEEEF] disabled:opacity-50 text-[#0F6B6E] text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                              >
                                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                                Düzenle
                              </button>

                              <button
                                type="button"
                                disabled={isAnyBusy}
                                onClick={() =>
                                  setConfirmDeleteUnitId(isConfirmingDelete ? null : unit.id)
                                }
                                aria-label="Ödevi sil"
                                aria-expanded={isConfirmingDelete}
                                className={`min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg disabled:opacity-50 cursor-pointer transition-colors ${
                                  isConfirmingDelete
                                    ? "bg-[#FDF0EE] text-[#C2412D]"
                                    : "text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE]"
                                }`}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {isConfirmingDelete && (
                            <div className="pt-3 border-t border-[#E6E4DD] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 bg-[#FDF0EE]/60 -mx-4 sm:-mx-5 -mb-4 sm:-mb-5 px-4 sm:px-5 py-3 rounded-b-xl">
                              <p className="text-sm font-medium text-[#C2412D]">
                                Emin misin? Bu ödev kalıcı olarak silinecek.
                              </p>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={isAnyBusy}
                                  onClick={() => handleDeleteUnit(unit.id)}
                                  className="px-3.5 py-2 min-h-[44px] rounded-lg bg-[#C2412D] hover:bg-[#A63524] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                                >
                                  {isDeleting ? "Siliniyor..." : "Evet, Sil"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isAnyBusy}
                                  onClick={() => setConfirmDeleteUnitId(null)}
                                  className="px-3.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer transition-colors whitespace-nowrap"
                                >
                                  Vazgeç
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* ==================== TAB 2: SUBMISSIONS ==================== */}
            {tab === "submissions" && (
              <section className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
                  <div>
                    <h1 className="text-xl font-bold text-[#1C2422] tracking-tight">
                      Öğrenci Sonuçları
                    </h1>
                    <p className="text-sm text-[#5A6562] mt-0.5">
                      {settings.studentName} bir çalışmayı bitirip gönderdiğinde puanı ve
                      yanlış yaptığı sorular burada listelenir.
                    </p>
                  </div>

                  {submissions.length > 0 && unitFilterOptions.length > 1 && (
                    <div className="w-full sm:w-auto sm:min-w-[220px] sm:max-w-[300px]">
                      <label
                        htmlFor="submission-unit-filter"
                        className="block text-xs font-semibold text-[#5A6562] mb-1"
                      >
                        Ödeve göre filtrele
                      </label>
                      <select
                        id="submission-unit-filter"
                        value={unitFilter}
                        onChange={(e) => setUnitFilter(e.target.value)}
                        className="w-full px-3 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white text-base sm:text-sm text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15"
                      >
                        <option value="all">
                          Tüm Ödevler ({submissions.length})
                        </option>
                        {unitFilterOptions.map((opt) => (
                          <option key={opt.id} value={opt.id}>
                            {opt.title} ({opt.count})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                {submissions.length === 0 ? (
                  <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center">
                    <p className="font-semibold text-[#1C2422]">
                      Henüz tamamlanmış çalışma yok.
                    </p>
                    <p className="text-sm text-[#5A6562] mt-1">
                      Öğrenci bir ödevi bitirip gönderdiğinde burada görünecek.
                    </p>
                  </div>
                ) : filteredSubmissions.length === 0 ? (
                  <div className="bg-white border border-[#E6E4DD] rounded-xl p-8 text-center space-y-3">
                    <p className="font-semibold text-[#1C2422]">
                      Seçili ödev için sonuç kaydı yok.
                    </p>
                    <button
                      type="button"
                      onClick={() => setUnitFilter("all")}
                      className="px-4 py-2 min-h-[44px] rounded-lg border border-[#E6E4DD] bg-[#FAFAF8] hover:bg-stone-100 text-sm font-medium text-[#1C2422] cursor-pointer"
                    >
                      Tüm Sonuçları Göster
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredSubmissions.map((sub) => {
                      const isExpanded = expandedSubId === sub.id;
                      const wrongItems = sub.details.filter((d) => !d.isCorrect);
                      const showOnlyWrong = Boolean(onlyWrongBySubId[sub.id]);
                      const isDeleting = busyId === `delete-sub:${sub.id}`;
                      const isConfirmingDelete = confirmDeleteSubId === sub.id;

                      const indexedDetails = sub.details.map((detail, originalIndex) => ({
                        detail,
                        originalIndex,
                      }));
                      const visibleDetails = showOnlyWrong
                        ? indexedDetails.filter((x) => !x.detail.isCorrect)
                        : indexedDetails;

                      return (
                        <div
                          key={sub.id}
                          className="bg-white border border-[#E6E4DD] rounded-xl overflow-hidden"
                        >
                          <div className="p-4 sm:p-5 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedSubId(isExpanded ? null : sub.id)
                              }
                              aria-expanded={isExpanded}
                              className="flex-1 text-left min-w-0 min-h-[44px] flex flex-col justify-center cursor-pointer"
                            >
                              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5A6562]">
                                <span>{formatDateTimeTr(sub.submittedAt)}</span>
                                <span className="text-[#D9D6CE]">·</span>
                                <span
                                  className={`font-bold tabular-nums ${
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
                                  <>
                                    <span className="text-[#D9D6CE]">·</span>
                                    <span className="font-medium text-[#C2412D]">
                                      {wrongItems.length} yanlış
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="mt-1 text-base font-bold text-[#1C2422] break-words">
                                {sub.unitTitle}
                              </p>
                            </button>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedSubId(isExpanded ? null : sub.id)
                                }
                                className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg text-[#5A6562] hover:text-[#1C2422] hover:bg-[#FAFAF8] cursor-pointer transition-colors"
                                aria-label="Detayı aç veya kapat"
                                aria-expanded={isExpanded}
                              >
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4" aria-hidden="true" />
                                ) : (
                                  <ChevronDown className="w-4 h-4" aria-hidden="true" />
                                )}
                              </button>
                              <button
                                type="button"
                                disabled={busyId !== null}
                                onClick={() =>
                                  setConfirmDeleteSubId(isConfirmingDelete ? null : sub.id)
                                }
                                className={`min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-lg disabled:opacity-50 cursor-pointer transition-colors ${
                                  isConfirmingDelete
                                    ? "bg-[#FDF0EE] text-[#C2412D]"
                                    : "text-[#5A6562]/70 hover:text-[#C2412D] hover:bg-[#FDF0EE]"
                                }`}
                                aria-label="Sonucu sil"
                                aria-expanded={isConfirmingDelete}
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>
                          </div>

                          {isConfirmingDelete && (
                            <div className="border-t border-[#E6E4DD] bg-[#FDF0EE]/60 px-4 sm:px-5 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                              <p className="text-sm font-medium text-[#C2412D]">
                                Emin misin? Bu sonuç kaydı kalıcı olarak silinecek.
                              </p>
                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  disabled={busyId !== null}
                                  onClick={() => handleDeleteSubmission(sub.id)}
                                  className="px-3.5 py-2 min-h-[44px] rounded-lg bg-[#C2412D] hover:bg-[#A63524] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer transition-colors whitespace-nowrap"
                                >
                                  {isDeleting ? "Siliniyor..." : "Evet, Sil"}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyId !== null}
                                  onClick={() => setConfirmDeleteSubId(null)}
                                  className="px-3.5 py-2 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-white hover:bg-[#FAFAF8] text-xs sm:text-sm font-medium text-[#1C2422] cursor-pointer transition-colors whitespace-nowrap"
                                >
                                  Vazgeç
                                </button>
                              </div>
                            </div>
                          )}

                          {isExpanded && (
                            <div className="border-t border-[#E6E4DD] bg-[#FAFAF8] p-4 sm:p-5 space-y-3">
                              {/* Filter Header */}
                              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                                <p className="text-xs font-medium text-[#5A6562]">
                                  {sub.correctCount} doğru · {wrongItems.length} yanlış · Toplam{" "}
                                  {sub.totalQuestions} soru
                                </p>
                                <button
                                  type="button"
                                  aria-pressed={showOnlyWrong}
                                  onClick={() =>
                                    setOnlyWrongBySubId((prev) => ({
                                      ...prev,
                                      [sub.id]: !prev[sub.id],
                                    }))
                                  }
                                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-lg border text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                                    showOnlyWrong
                                      ? "bg-[#0F6B6E] border-[#0F6B6E] text-white"
                                      : "bg-white border-[#D9D6CE] text-[#1C2422] hover:bg-stone-50"
                                  }`}
                                >
                                  Sadece Yanlışlar ({wrongItems.length})
                                </button>
                              </div>

                              {visibleDetails.length === 0 ? (
                                <div className="bg-white border border-[#E6E4DD] rounded-lg px-4 py-5 text-center text-sm text-[#1E7A4C] font-medium">
                                  Bu çalışmada yanlış yapılan soru yok.
                                </div>
                              ) : (
                                <div className="space-y-2.5">
                                  {visibleDetails.map(({ detail: d, originalIndex }) => {
                                    const sectionLabel =
                                      SECTION_LABELS[d.section] || "Soru";
                                    const studentAns = d.studentAnswer?.trim();

                                    return (
                                      <div
                                        key={`${d.questionId}-${originalIndex}`}
                                        className={`bg-white border border-[#E6E4DD] border-l-[3px] rounded-lg p-3.5 text-sm flex items-start justify-between gap-3 ${
                                          d.isCorrect
                                            ? "border-l-[#1E7A4C]/50"
                                            : "border-l-[#C2412D]"
                                        }`}
                                      >
                                        <div className="min-w-0 flex-1 space-y-1">
                                          <p className="text-[11px] font-semibold uppercase tracking-wide text-[#5A6562]">
                                            {String(originalIndex + 1).padStart(2, "0")} ·{" "}
                                            {sectionLabel}
                                          </p>
                                          <p className="font-medium text-[#1C2422] break-words">
                                            {d.prompt}
                                          </p>
                                          <p className="text-xs sm:text-sm text-[#5A6562] break-words">
                                            Öğrenci cevabı:{" "}
                                            <strong
                                              className={
                                                d.isCorrect
                                                  ? "text-[#1E7A4C]"
                                                  : "text-[#C2412D]"
                                              }
                                            >
                                              {studentAns || "(Boş bırakıldı)"}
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
                                        <span
                                          className="shrink-0 mt-0.5"
                                          aria-label={d.isCorrect ? "Doğru" : "Yanlış"}
                                        >
                                          {d.isCorrect ? (
                                            <Check className="w-4 h-4 text-[#1E7A4C]" />
                                          ) : (
                                            <X className="w-4 h-4 text-[#C2412D]" />
                                          )}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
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

            {/* ==================== TAB 3: SETTINGS ==================== */}
            {tab === "settings" && (
              <section className="space-y-5">
                <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 sm:p-6 space-y-4">
                  <h1 className="text-xl font-bold text-[#1C2422] tracking-tight">
                    Genel Ayarlar
                  </h1>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="setting-student-name"
                        className="block text-sm font-medium text-[#1C2422] mb-1.5"
                      >
                        Öğrenci Adı
                      </label>
                      <input
                        id="setting-student-name"
                        type="text"
                        value={settings.studentName}
                        onChange={(e) =>
                          setSettings({ ...settings, studentName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] text-base text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="setting-teacher-name"
                        className="block text-sm font-medium text-[#1C2422] mb-1.5"
                      >
                        Öğretmen Adı
                      </label>
                      <input
                        id="setting-teacher-name"
                        type="text"
                        value={settings.teacherName}
                        onChange={(e) =>
                          setSettings({ ...settings, teacherName: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] text-base text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="setting-grade-label"
                        className="block text-sm font-medium text-[#1C2422] mb-1.5"
                      >
                        Sınıf / Ders Etiketi
                      </label>
                      <input
                        id="setting-grade-label"
                        type="text"
                        value={settings.gradeLabel}
                        onChange={(e) =>
                          setSettings({ ...settings, gradeLabel: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 min-h-[44px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] text-base text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="setting-welcome-note"
                        className="block text-sm font-medium text-[#1C2422] mb-1.5"
                      >
                        Öğrenci Ana Sayfa Karşılama Notu
                      </label>
                      <textarea
                        id="setting-welcome-note"
                        rows={2}
                        value={settings.welcomeNote}
                        onChange={(e) =>
                          setSettings({ ...settings, welcomeNote: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] text-base text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/15"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={savingSettings}
                    onClick={handleSaveSettings}
                    className="px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {savingSettings ? "Kaydediliyor..." : "Ayarları Kaydet"}
                  </button>
                </div>

                {/* System Status Table */}
                <div className="bg-white border border-[#E6E4DD] rounded-xl p-5 sm:p-6">
                  <h2 className="text-base font-bold text-[#1C2422] mb-3">
                    Sistem Bağlantı Durumu
                  </h2>
                  <dl className="divide-y divide-[#E6E4DD] text-sm">
                    <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
                      <dt className="text-[#5A6562]">Veritabanı</dt>
                      <dd className="font-semibold text-[#1C2422]">
                        {status.storageMode === "upstash-redis"
                          ? "Upstash Redis Bağlı"
                          : status.storageMode === "local-file"
                            ? "Yerel Dosya Modu (Geliştirme)"
                            : "Bağlı Değil (Vercel'de Upstash Redis ekle)"}
                      </dd>
                    </div>
                    <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4">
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
