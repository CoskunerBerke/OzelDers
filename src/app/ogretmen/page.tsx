import { isTeacherAuthenticated, isUsingDefaultPassword } from "@/lib/auth";
import {
  getAllUnits,
  getSettings,
  getStorageMode,
  getSubmissions,
} from "@/lib/storage";
import TeacherDashboard from "@/components/TeacherDashboard";
import TeacherLogin from "@/components/TeacherLogin";

export const dynamic = "force-dynamic";

export default async function TeacherPage() {
  const authenticated = await isTeacherAuthenticated();

  if (!authenticated) {
    return <TeacherLogin />;
  }

  const [settings, units, submissions] = await Promise.all([
    getSettings(),
    getAllUnits(),
    getSubmissions(),
  ]);

  return (
    <TeacherDashboard
      initialSettings={settings}
      initialUnits={units}
      initialSubmissions={submissions}
      status={{
        storageMode: getStorageMode(),
        usingDefaultPassword: isUsingDefaultPassword(),
      }}
    />
  );
}
