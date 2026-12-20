import { NextResponse } from "next/server";
import { getPublishedUnits, getSettings } from "@/lib/storage";
import { SiteSettings } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const [rawSettings, units] = await Promise.all([
      getSettings(),
      getPublishedUnits(),
    ]);

    // Explicitly project public fields only — never expose unpublished units or internal metadata
    const settings: SiteSettings = {
      studentName: rawSettings.studentName,
      teacherName: rawSettings.teacherName,
      gradeLabel: rawSettings.gradeLabel,
      welcomeNote: rawSettings.welcomeNote,
    };
    const publishedUnits = units.filter((u) => u.published === true);

    return NextResponse.json(
      { settings, units: publishedUnits },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
          Pragma: "no-cache",
        },
      }
    );
  } catch (err) {
    console.error("GET /api/student/data error:", err);
    return NextResponse.json(
      { error: "Veriler yüklenirken bir sorun oluştu." },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
