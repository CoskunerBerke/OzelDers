import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getSettings, getUnitById } from "@/lib/storage";
import { isSafeId, isTeacherAuthenticated } from "@/lib/auth";
import StudentUnitPlayer from "@/components/StudentUnitPlayer";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!isSafeId(id)) {
    return {
      title: "Çalışma Bulunamadı",
      robots: { index: false, follow: false },
    };
  }

  const [unit, isTeacher] = await Promise.all([
    getUnitById(id),
    isTeacherAuthenticated(),
  ]);

  if (!unit || (!unit.published && !isTeacher)) {
    return {
      title: "Çalışma Bulunamadı",
      robots: { index: false, follow: false },
    };
  }

  if (!unit.published) {
    return {
      title: `${unit.title} (Taslak)`,
      robots: { index: false, follow: false },
    };
  }

  return {
    title: unit.title,
  };
}

export default async function UnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { id } = await params;
  if (!isSafeId(id)) notFound();

  const sp = await searchParams;
  const [unit, settings, isTeacher] = await Promise.all([
    getUnitById(id),
    getSettings(),
    isTeacherAuthenticated(),
  ]);

  if (!unit) notFound();
  if (!unit.published && !isTeacher) notFound();

  const isPreview = sp.preview === "1" && isTeacher;

  return <StudentUnitPlayer unit={unit} settings={settings} isPreview={isPreview} />;
}
