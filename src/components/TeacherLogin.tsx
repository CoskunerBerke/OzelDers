"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";

export default function TeacherLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (!password.trim()) {
      setError("Lütfen şifreni gir.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Şifre hatalı.");
        setLoading(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Bağlantı hatası oluştu.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] px-4 py-10">
      <div className="w-full max-w-sm bg-white border border-stone-200 rounded-xl p-6 sm:p-8">
        <div className="w-10 h-10 rounded-lg bg-[#0F6B6E] text-white flex items-center justify-center mb-4">
          <Lock className="w-4 h-4" />
        </div>

        <h1 className="text-xl font-bold text-[#1C2422]">Öğretmen Paneli</h1>
        <p className="mt-1 text-sm text-[#5A6562]">
          Devam etmek için öğretmen şifreni gir.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="teacher-password"
              className="block text-sm font-medium text-[#1C2422] mb-1.5"
            >
              Şifre
            </label>
            <input
              id="teacher-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
              autoComplete="current-password"
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 min-h-[46px] rounded-lg border border-stone-300 bg-[#FAFAF8] text-base text-[#1C2422] focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/20"
            />
          </div>

          {error && (
            <p className="text-sm font-medium text-[#C2412D] bg-[#FDF0EE] px-3 py-2 rounded-lg">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 min-h-[46px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </div>
  );
}
