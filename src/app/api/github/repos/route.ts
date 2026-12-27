import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: account } = await supabase
    .from("connected_accounts")
    .select("provider_username")
    .eq("user_id", user.id)
    .eq("provider", "github")
    .maybeSingle();

  if (!account?.provider_username) {
    return NextResponse.json({ connected: false, repos: [] });
  }

  try {
    const ghRes = await fetch(
      `https://api.github.com/users/${encodeURIComponent(
        account.provider_username
      )}/repos?sort=updated&per_page=10`,
      {
        headers: {
          Accept: "application/vnd.github+json",
          "User-Agent": "DevConnect-App",
        },
      }
    );

    if (!ghRes.ok) {
      return NextResponse.json({
        connected: true,
        username: account.provider_username,
        repos: [],
      });
    }

    const rawRepos = (await ghRes.json()) as Array<{
      id: number;
      name: string;
      description: string | null;
      language: string | null;
      html_url: string;
      stargazers_count: number;
    }>;

    return NextResponse.json({
      connected: true,
      username: account.provider_username,
      repos: rawRepos.map((r) => ({
        id: r.id,
        name: r.name,
        description: r.description,
        language: r.language,
        url: r.html_url,
        stars: r.stargazers_count,
      })),
    });
  } catch {
    return NextResponse.json({
      connected: true,
      username: account.provider_username,
      repos: [],
    });
  }
}

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await supabase
    .from("connected_accounts")
    .delete()
    .eq("user_id", user.id)
    .eq("provider", "github");

  return NextResponse.json({ disconnected: true });
}

