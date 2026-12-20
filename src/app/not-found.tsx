import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] px-4">
      <div className="max-w-sm w-full bg-white border border-stone-200 rounded-xl p-8 text-center">
        <p className="text-xs font-bold text-[#0F6B6E] tracking-wider uppercase">404</p>
        <h1 className="mt-2 text-xl font-bold text-[#1C2422]">Sayfa bulunamadı</h1>
        <p className="mt-2 text-sm text-[#5A6562]">
          Aradığın çalışma kaldırılmış veya henüz yayınlanmamış olabilir.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] text-white text-sm font-semibold"
        >
          Çalışmalara Dön
        </Link>
      </div>
    </div>
  );
}
