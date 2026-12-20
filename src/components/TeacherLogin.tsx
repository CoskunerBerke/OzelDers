"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, Clock, Eye, EyeOff, Lock } from "lucide-react";

export default function TeacherLogin() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [isRateLimited, setIsRateLimited] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;

    setError("");
    setIsRateLimited(false);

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

      if (res.status === 429) {
        const retryHeader = res.headers.get("Retry-After");
        const retrySeconds =
          typeof data.retryAfterSeconds === "number"
            ? data.retryAfterSeconds
            : retryHeader
              ? Number.parseInt(retryHeader, 10)
              : NaN;
        const fallback =
          Number.isFinite(retrySeconds) && retrySeconds > 0
            ? `Çok fazla hatalı deneme yapıldı. Lütfen ${retrySeconds} saniye bekleyip tekrar dene.`
            : "Çok fazla hatalı deneme yapıldı. Lütfen biraz bekleyip tekrar dene.";

        setIsRateLimited(true);
        setError(typeof data.error === "string" && data.error.trim() ? data.error : fallback);
        setLoading(false);
        return;
      }

      if (!res.ok) {
        setError(
          typeof data.error === "string" && data.error.trim()
            ? data.error
            : "Şifre hatalı. Lütfen tekrar dene."
        );
        setLoading(false);
        return;
      }

      router.refresh();
    } catch {
      setError("Sunucuya bağlanılamadı. İnternet bağlantını kontrol edip tekrar dene.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8F7F4] px-4 py-10">
      <div className="w-full max-w-sm bg-white border border-[#E6E4DD] rounded-xl p-6 sm:p-8 shadow-[0_1px_2px_rgba(28,36,34,0.04)]">
        <div className="w-11 h-11 rounded-lg bg-[#0F6B6E] text-white flex items-center justify-center mb-5">
          <Lock className="w-5 h-5" aria-hidden="true" />
        </div>

        <h1 className="text-xl font-bold text-[#1C2422] tracking-tight">
          Öğretmen Paneli
        </h1>
        <p className="mt-1.5 text-sm text-[#5A6562] leading-relaxed">
          Devam etmek için öğretmen şifreni gir.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label
              htmlFor="teacher-password"
              className="block text-sm font-medium text-[#1C2422] mb-1.5"
            >
              Şifre
            </label>
            <div className="relative">
              <input
                id="teacher-password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) {
                    setError("");
                    setIsRateLimited(false);
                  }
                }}
                autoFocus
                autoComplete="current-password"
                placeholder="Şifreni gir"
                disabled={loading}
                aria-invalid={error ? "true" : undefined}
                aria-describedby={error ? "teacher-login-error" : undefined}
                className="w-full pl-3.5 pr-12 py-2.5 min-h-[46px] rounded-lg border border-[#D9D6CE] bg-[#FAFAF8] text-base text-[#1C2422] placeholder:text-[#5A6562]/60 focus:outline-none focus:border-[#0F6B6E] focus:ring-2 focus:ring-[#0F6B6E]/20 disabled:opacity-60 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={loading}
                aria-label={showPassword ? "Şifreyi gizle" : "Şifreyi göster"}
                aria-pressed={showPassword}
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-md text-[#5A6562] hover:text-[#1C2422] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F6B6E] disabled:opacity-50 cursor-pointer transition-colors"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                ) : (
                  <Eye className="w-4 h-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {error && (
            <div
              id="teacher-login-error"
              role="alert"
              className={`flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg border text-sm font-medium leading-snug ${
                isRateLimited
                  ? "bg-[#FEF7EC] border-[#B45309]/30 text-[#B45309]"
                  : "bg-[#FDF0EE] border-[#C2412D]/25 text-[#C2412D]"
              }`}
            >
              {isRateLimited ? (
                <Clock className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 min-h-[46px] rounded-lg bg-[#0F6B6E] hover:bg-[#0B5558] focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0F6B6E] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {loading ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    </div>
  );
}
