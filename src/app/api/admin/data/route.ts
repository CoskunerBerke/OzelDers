import { NextResponse } from "next/server";
import { isTeacherAuthenticated, isUsingDefaultPassword } from "@/lib/auth";
import { isGeminiConfigured } from "@/lib/gemini";
import {
  getAllUnits,
  getSettings,
  getStorageMode,
  getSubmissions,
} from "@/lib/storage";
import { SystemStatus } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const ok = await isTeacherAuthenticated();
  if (!ok) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  try {
    const [settings, units, submissions] = await Promise.all([
      getSettings(),
      getAllUnits(),
      getSubmissions(),
    ]);

    const status: SystemStatus = {
      storageMode: getStorageMode(),
      geminiConfigured: isGeminiConfigured(),
      usingDefaultPassword: isUsingDefaultPassword(),
    };

    return NextResponse.json({ settings, units, submissions, status });
  } catch (err) {
    console.error("GET /api/admin/data error:", err);
    return NextResponse.json(
      { error: "Panel verileri alınamadı." },
      { status: 500 }
    );
  }
}
