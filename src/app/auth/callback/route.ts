import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = searchParams.get("next");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      if (next && next.startsWith("/")) {
        return NextResponse.redirect(`${origin}${next}`);
      }

      // Route to /onboarding if profile is incomplete, otherwise /dashboard
      try {
        const { data: profile } = await supabase
          .from("profiles")
          .select("onboarding_completed")
          .eq("id", data.user.id)
          .maybeSingle();

        if (profile && profile.onboarding_completed === false) {
          return NextResponse.redirect(`${origin}/onboarding`);
        }
      } catch {
        // Fallback cleanly to /dashboard if profiles table is not migrated yet
      }

      return NextResponse.redirect(`${origin}/dashboard`);
    }

    return NextResponse.redirect(
      `${origin}/?auth_error=${encodeURIComponent(
        error?.message || "Authentication verification failed."
      )}`
    );
  }

  return NextResponse.redirect(`${origin}/dashboard`);
}
