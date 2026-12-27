import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("devconnect_github_oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(`${origin}/settings?github_notice=invalid_state`);
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/settings?github_notice=not_configured`);
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(`${origin}/`);
  }

  try {
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    const tokenJson = (await tokenRes.json()) as { access_token?: string };
    if (!tokenJson.access_token) {
      return NextResponse.redirect(`${origin}/settings?github_notice=token_error`);
    }

    const ghUserRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${tokenJson.access_token}`,
        Accept: "application/vnd.github+json",
      },
    });

    if (!ghUserRes.ok) {
      return NextResponse.redirect(`${origin}/settings?github_notice=profile_error`);
    }

    const ghUser = (await ghUserRes.json()) as { id: number; login: string };

    await supabase.from("connected_accounts").upsert(
      {
        user_id: user.id,
        provider: "github",
        provider_user_id: String(ghUser.id),
        provider_username: ghUser.login,
        access_token_encrypted: tokenJson.access_token,
      },
      { onConflict: "user_id,provider" }
    );

    await supabase
      .from("profiles")
      .update({ github_username: ghUser.login })
      .eq("id", user.id);

    const res = NextResponse.redirect(`${origin}/settings?github_notice=connected`);
    res.cookies.delete("devconnect_github_oauth_state");
    return res;
  } catch {
    return NextResponse.redirect(`${origin}/settings?github_notice=oauth_failed`);
  }
}

