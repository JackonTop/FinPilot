import "server-only";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isAllowedDemoReviewer } from "./release";

export async function getDemoReviewer(allowlist: string | undefined, readOnly = false) {
  if (!allowlist?.trim()) return null;
  try {
    const auth = await createSupabaseServerClient("account", readOnly);
    const result = await auth?.auth.getUser();
    const user = result?.data.user;
    return !result?.error && user?.email_confirmed_at && isAllowedDemoReviewer(user.id, allowlist)
      ? user.id : null;
  } catch {
    return null;
  }
}
