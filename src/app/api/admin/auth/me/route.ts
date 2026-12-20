import { isTeacherAuthenticated, noStoreJson } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const authenticated = await isTeacherAuthenticated();
  return noStoreJson({ authenticated });
}
