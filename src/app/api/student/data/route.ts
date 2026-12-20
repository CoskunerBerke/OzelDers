import { NextResponse } from "next/server";
import { getPublishedUnits, getSettings } from "@/lib/storage";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [settings, units] = await Promise.all([
      getSettings(),
      getPublishedUnits(),
    ]);
    return NextResponse.json({ settings, units });
  } catch (err) {
    console.error("GET /api/student/data error:", err);
    return NextResponse.json(
      { error: "Veriler yüklenirken bir sorun oluştu." },
      { status: 500 }
    );
  }
}
