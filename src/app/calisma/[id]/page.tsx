import { notFound } from "next/navigation";
import { getSettings, getUnitById } from "@/lib/storage";
import { isTeacherAuthenticated } from "@/lib/auth";
import StudentUnitPlayer from "@/components/StudentUnitPlayer";

export const dynamic = "force-dynamic";

export default async function UnitPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview?: string }>;
}) {
  const { id } = await params;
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
