import { getPublishedUnits, getSettings } from "@/lib/storage";
import StudentHome from "@/components/StudentHome";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [settings, units] = await Promise.all([
    getSettings(),
    getPublishedUnits(),
  ]);

  return <StudentHome settings={settings} units={units} />;
}
