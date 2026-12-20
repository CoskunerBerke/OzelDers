import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] px-4 py-10">
      <div className="relative overflow-hidden max-w-sm w-full bg-white border border-[#E6E4DD] rounded-xl shadow-[0_1px_3px_rgba(28,36,34,0.05)] p-7 sm:p-8 text-center">
        <span
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-1 bg-[#0F6B6E]"
        />
        <div className="mx-auto w-11 h-11 rounded-lg bg-[#EDF5F5] text-[#0F6B6E] flex items-center justify-center">
          <BookOpen className="w-5 h-5" strokeWidth={2} />
        </div>
        <p className="mt-4 text-xs font-semibold text-[#0F6B6E] tracking-wider uppercase tabular-nums">
          404 · Sayfa Bulunamadı
        </p>
        <h1 className="mt-1.5 text-xl font-bold tracking-tight text-[#1C2422]">
          Bu çalışma sayfası açık değil
        </h1>
        <p className="mt-2 text-sm text-[#5A6562] leading-relaxed">
          Aradığın çalışma kaldırılmış, bağlantısı değişmiş veya henüz yayınlanmamış olabilir.
        </p>
        <Link
          href="/"
          className="mt-6 w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] active:scale-[0.99] text-white text-sm font-semibold transition-all"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          Çalışmalara Dön
        </Link>
      </div>
    </div>
  );
}
