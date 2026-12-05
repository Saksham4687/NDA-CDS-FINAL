import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/server";
import { validateSafeHttpUrl } from "@/lib/security";

export const dynamic = "force-dynamic";

/**
 * PYQ Section: Redirects in the same tab to the configured institutional PYQ URL (default: https://ndacds.com).
 */
export default async function PyqRedirectPage() {
  let targetUrl = "https://ndacds.com";

  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("admin_settings")
      .select("pyq_redirect_url")
      .eq("id", 1)
      .single();
    const validated = validateSafeHttpUrl(data?.pyq_redirect_url);
    if (validated) {
      targetUrl = validated;
    }
  } catch {
    // Fallback to official https://ndacds.com
  }

  redirect(targetUrl);
}
