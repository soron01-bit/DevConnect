import { io } from "next/cache";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import type {
  ActivityFeedItem,
  AvailabilityStatus,
  DashboardPayload,
  DashboardProjectCard,
  DashboardStats,
  ExperienceLevel,
  RecommendedDeveloperCard,
  ShellNotificationItem,
  UserProfileRecord,
} from "@/types/dashboard";

interface ProfileRow {
  id: string;
  full_name: string | null;
  username: string | null;
  email: string | null;
  avatar_url: string | null;
  cover_url?: string | null;
  bio?: string | null;
  location?: string | null;
  website?: string | null;
  github_username?: string | null;
  experience_level?: ExperienceLevel | null;
  availability?: AvailabilityStatus | null;
  interests?: string[] | null;
  collaboration_prefs?: string[] | null;
  onboarding_completed?: boolean | null;
}

interface ProjectRow {
  id: string;
  owner_id: string;
  title: string;
  short_description: string;
  cover_url: string | null;
  technologies: string[] | null;
  status: string;
  open_positions: number | null;
  updated_at: string;
}

export function computeProfileCompletion(profile: {
  fullName: string;
  username: string | null;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  skills: string[];
  interests: string[];
  collaborationPrefs: string[];
}): number {
  const checks = [
    Boolean(profile.fullName.trim()),
    Boolean(profile.username?.trim()),
    Boolean(profile.bio?.trim()),
    Boolean(profile.avatarUrl?.trim()),
    Boolean(profile.location?.trim()),
    profile.skills.length > 0,
    profile.interests.length > 0,
    profile.collaborationPrefs.length > 0,
  ];
  const completed = checks.filter(Boolean).length;
  return Math.round((completed / checks.length) * 100);
}

function buildFallbackProfile(user: User): UserProfileRecord {
  const meta = user.user_metadata ?? {};
  const fullName =
    (typeof meta.full_name === "string" && meta.full_name) ||
    (typeof meta.name === "string" && meta.name) ||
    user.email?.split("@")[0] ||
    "Developer";
  const username = typeof meta.username === "string" ? meta.username : null;

  const base = {
    fullName,
    username,
    bio: null,
    avatarUrl: typeof meta.avatar_url === "string" ? meta.avatar_url : null,
    location: null,
    skills: [] as string[],
    interests: [] as string[],
    collaborationPrefs: [] as string[],
  };

  return {
    id: user.id,
    ...base,
    email: user.email ?? "",
    coverUrl: null,
    website: null,
    githubUsername: null,
    experienceLevel: "intermediate",
    availability: "open",
    onboardingCompleted: false,
    completionPercentage: computeProfileCompletion(base),
  };
}

export async function getAuthenticatedShellData(): Promise<{
  user: User | null;
  profile: UserProfileRecord | null;
  notifications: ShellNotificationItem[];
  unreadCount: number;
  schemaReady: boolean;
}> {
  await io();
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      user: null,
      profile: null,
      notifications: [],
      unreadCount: 0,
      schemaReady: true,
    };
  }

  let schemaReady = true;
  let profile = buildFallbackProfile(user);

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError) {
    schemaReady = false;
  } else if (profileRow) {
    const row = profileRow as ProfileRow;
    let userSkills: string[] = [];

    const { data: skillRows } = await supabase
      .from("user_skills")
      .select("skills(name)")
      .eq("user_id", user.id);

    if (Array.isArray(skillRows)) {
      userSkills = skillRows
        .map((item) => {
          const nested = item.skills as { name?: string } | { name?: string }[] | null;
          if (Array.isArray(nested)) return nested[0]?.name ?? null;
          return nested?.name ?? null;
        })
        .filter((name): name is string => Boolean(name));
    }

    const fullName = row.full_name || profile.fullName;
    const username = row.username ?? profile.username;
    const interests = row.interests ?? [];
    const collaborationPrefs = row.collaboration_prefs ?? [];

    profile = {
      id: user.id,
      fullName,
      username,
      email: row.email || user.email || "",
      avatarUrl: row.avatar_url ?? profile.avatarUrl,
      coverUrl: row.cover_url ?? null,
      bio: row.bio ?? null,
      location: row.location ?? null,
      website: row.website ?? null,
      githubUsername: row.github_username ?? null,
      experienceLevel: row.experience_level ?? "intermediate",
      availability: row.availability ?? "open",
      interests,
      collaborationPrefs,
      skills: userSkills,
      onboardingCompleted: Boolean(row.onboarding_completed),
      completionPercentage: computeProfileCompletion({
        fullName,
        username,
        bio: row.bio ?? null,
        avatarUrl: row.avatar_url ?? profile.avatarUrl,
        location: row.location ?? null,
        skills: userSkills,
        interests,
        collaborationPrefs,
      }),
    };
  }

  let notifications: ShellNotificationItem[] = [];
  let unreadCount = 0;

  const { data: notifRows, error: notifError } = await supabase
    .from("notifications")
    .select("id, type, title, body, link, is_read, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(6);

  if (!notifError && Array.isArray(notifRows)) {
    notifications = notifRows.map((n) => ({
      id: String(n.id),
      type: String(n.type),
      title: String(n.title),
      body: n.body ? String(n.body) : null,
      link: n.link ? String(n.link) : null,
      isRead: Boolean(n.is_read),
      createdAt: String(n.created_at),
    }));
    unreadCount = notifications.filter((n) => !n.isRead).length;
  }

  return {
    user,
    profile,
    notifications,
    unreadCount,
    schemaReady,
  };
}

export async function getDashboardPayload(
  profile: UserProfileRecord,
  schemaReady: boolean
): Promise<DashboardPayload> {
  await io();
  const emptyStats: DashboardStats = {
    totalProjects: 0,
    activeCollaborations: 0,
    pendingInvitations: 0,
    connections: 0,
    tasksCompleted: 0,
  };

  if (!schemaReady) {
    return {
      profile,
      stats: emptyStats,
      activeProjects: [],
      recommendedDevelopers: [],
      recommendedProjects: [],
      recentActivity: [],
      schemaReady: false,
    };
  }

  const supabase = await createClient();

  const [
    ownedProjectsRes,
    memberProjectsRes,
    pendingInvitesRes,
    followsRes,
    completedTasksRes,
    otherProfilesRes,
    publicProjectsRes,
    notificationsRes,
  ] = await Promise.all([
    supabase
      .from("projects")
      .select("id, owner_id, title, short_description, cover_url, technologies, status, open_positions, updated_at")
      .eq("owner_id", profile.id)
      .order("updated_at", { ascending: false }),
    supabase
      .from("project_members")
      .select("project_id, projects(id, owner_id, title, short_description, cover_url, technologies, status, open_positions, updated_at)")
      .eq("user_id", profile.id),
    supabase
      .from("project_invitations")
      .select("id, project_id, created_at, projects(title)", { count: "exact" })
      .eq("invitee_id", profile.id)
      .eq("status", "pending"),
    supabase
      .from("follows")
      .select("following_id")
      .eq("follower_id", profile.id),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("assigned_to", profile.id)
      .eq("status", "completed"),
    supabase
      .from("profiles")
      .select("id, full_name, username, avatar_url, bio, location, experience_level, availability, interests, collaboration_prefs")
      .neq("id", profile.id)
      .limit(12),
    supabase
      .from("projects")
      .select("id, owner_id, title, short_description, cover_url, technologies, status, open_positions, updated_at")
      .eq("visibility", "public")
      .neq("owner_id", profile.id)
      .order("updated_at", { ascending: false })
      .limit(8),
    supabase
      .from("notifications")
      .select("id, type, title, body, link, is_read, created_at")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(8),
  ]);

  const projectMap = new Map<string, ProjectRow>();
  if (Array.isArray(ownedProjectsRes.data)) {
    for (const p of ownedProjectsRes.data as ProjectRow[]) {
      projectMap.set(p.id, p);
    }
  }

  let collaborationCount = 0;
  if (Array.isArray(memberProjectsRes.data)) {
    for (const m of memberProjectsRes.data) {
      const nested = m.projects as ProjectRow | ProjectRow[] | null;
      const proj = Array.isArray(nested) ? nested[0] : nested;
      if (proj) {
        projectMap.set(proj.id, proj);
        if (proj.status === "active") collaborationCount += 1;
      }
    }
  }

  // Count active owned projects toward active collaborations as well
  for (const p of projectMap.values()) {
    if (p.owner_id === profile.id && p.status === "active") {
      collaborationCount += 1;
    }
  }

  const allUserProjects = Array.from(projectMap.values());
  const projectIds = allUserProjects.map((p) => p.id);

  const memberCountByProject = new Map<string, number>();
  const taskProgressByProject = new Map<string, { total: number; done: number }>();

  if (projectIds.length > 0) {
    const [membersCountRes, projectTasksRes] = await Promise.all([
      supabase
        .from("project_members")
        .select("project_id")
        .in("project_id", projectIds),
      supabase
        .from("tasks")
        .select("project_id, status")
        .in("project_id", projectIds),
    ]);

    if (Array.isArray(membersCountRes.data)) {
      for (const row of membersCountRes.data) {
        memberCountByProject.set(
          row.project_id,
          (memberCountByProject.get(row.project_id) ?? 0) + 1
        );
      }
    }

    if (Array.isArray(projectTasksRes.data)) {
      for (const row of projectTasksRes.data) {
        const entry = taskProgressByProject.get(row.project_id) ?? {
          total: 0,
          done: 0,
        };
        entry.total += 1;
        if (row.status === "completed") entry.done += 1;
        taskProgressByProject.set(row.project_id, entry);
      }
    }
  }

  const activeProjects: DashboardProjectCard[] = allUserProjects
    .filter((p) => p.status === "active" || p.status === "planning")
    .slice(0, 4)
    .map((p) => {
      const taskStats = taskProgressByProject.get(p.id);
      const progress =
        taskStats && taskStats.total > 0
          ? Math.round((taskStats.done / taskStats.total) * 100)
          : p.status === "completed"
          ? 100
          : 0;

      return {
        id: p.id,
        title: p.title,
        shortDescription: p.short_description,
        coverUrl: p.cover_url,
        technologies: p.technologies ?? [],
        status: p.status,
        teamMemberCount: Math.max(1, memberCountByProject.get(p.id) ?? 1),
        progressPercentage: progress,
        openPositions: p.open_positions ?? 0,
        ownerName: profile.fullName,
        ownerUsername: profile.username,
      };
    });

  const followingIds = new Set<string>(
    Array.isArray(followsRes.data)
      ? followsRes.data.map((f) => String(f.following_id))
      : []
  );

  // Compute recommended developers ranked by shared skills & interests
  const userSkillSet = new Set(profile.skills.map((s) => s.toLowerCase()));
  const userInterestSet = new Set(profile.interests.map((i) => i.toLowerCase()));
  const otherProfiles = (otherProfilesRes.data ?? []) as ProfileRow[];

  const devSkillsMap = new Map<string, string[]>();
  if (otherProfiles.length > 0) {
    const devIds = otherProfiles.map((d) => d.id);
    const { data: devSkillRows } = await supabase
      .from("user_skills")
      .select("user_id, skills(name)")
      .in("user_id", devIds);

    if (Array.isArray(devSkillRows)) {
      for (const row of devSkillRows) {
        const nested = row.skills as { name?: string } | { name?: string }[] | null;
        const skillName = Array.isArray(nested) ? nested[0]?.name : nested?.name;
        if (skillName) {
          const list = devSkillsMap.get(row.user_id) ?? [];
          list.push(skillName);
          devSkillsMap.set(row.user_id, list);
        }
      }
    }
  }

  const recommendedDevelopers: RecommendedDeveloperCard[] = otherProfiles
    .map((dev) => {
      const skills = devSkillsMap.get(dev.id) ?? [];
      const matchingSkills = skills.filter((s) =>
        userSkillSet.has(s.toLowerCase())
      ).length;
      const matchingInterests = (dev.interests ?? []).filter((i) =>
        userInterestSet.has(i.toLowerCase())
      ).length;

      return {
        score: matchingSkills * 2 + matchingInterests,
        card: {
          id: dev.id,
          fullName: dev.full_name || dev.username || "Developer",
          username: dev.username ?? null,
          avatarUrl: dev.avatar_url ?? null,
          bio: dev.bio ?? null,
          location: dev.location ?? null,
          experienceLevel: dev.experience_level ?? "intermediate",
          availability: dev.availability ?? "open",
          skills,
          matchingSkillsCount: matchingSkills,
          isFollowing: followingIds.has(dev.id),
        } satisfies RecommendedDeveloperCard,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.card);

  // Recommended projects (not already joined/owned)
  const joinedIds = new Set(projectIds);
  const candidateProjects = ((publicProjectsRes.data ?? []) as ProjectRow[]).filter(
    (p) => !joinedIds.has(p.id)
  );

  const ownerMap = new Map<string, { full_name: string | null; username: string | null }>();
  if (candidateProjects.length > 0) {
    const ownerIds = Array.from(new Set(candidateProjects.map((p) => p.owner_id)));
    const { data: ownerRows } = await supabase
      .from("profiles")
      .select("id, full_name, username")
      .in("id", ownerIds);
    if (Array.isArray(ownerRows)) {
      for (const o of ownerRows) {
        ownerMap.set(o.id, { full_name: o.full_name, username: o.username });
      }
    }
  }

  const recommendedProjects: DashboardProjectCard[] = candidateProjects
    .map((p) => {
      const techs = p.technologies ?? [];
      const skillMatches = techs.filter((t) =>
        userSkillSet.has(t.toLowerCase())
      ).length;
      const owner = ownerMap.get(p.owner_id);

      return {
        score: skillMatches,
        card: {
          id: p.id,
          title: p.title,
          shortDescription: p.short_description,
          coverUrl: p.cover_url,
          technologies: techs,
          status: p.status,
          teamMemberCount: 1,
          progressPercentage: 0,
          openPositions: p.open_positions ?? 0,
          ownerName: owner?.full_name || owner?.username || "DevConnect Member",
          ownerUsername: owner?.username ?? null,
        } satisfies DashboardProjectCard,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map((item) => item.card);

  const recentActivity: ActivityFeedItem[] = Array.isArray(notificationsRes.data)
    ? notificationsRes.data.map((n) => ({
        id: String(n.id),
        type:
          n.type === "follower" ||
          n.type === "project_update" ||
          n.type === "comment" ||
          n.type === "invitation" ||
          n.type === "task"
            ? n.type
            : "system",
        title: String(n.title),
        description: n.body ? String(n.body) : null,
        timestamp: String(n.created_at),
        href: n.link ? String(n.link) : null,
        isRead: Boolean(n.is_read),
      }))
    : [];

  return {
    profile,
    stats: {
      totalProjects: allUserProjects.length,
      activeCollaborations: collaborationCount,
      pendingInvitations: pendingInvitesRes.count ?? 0,
      connections: followingIds.size,
      tasksCompleted: completedTasksRes.count ?? 0,
    },
    activeProjects,
    recommendedDevelopers,
    recommendedProjects,
    recentActivity,
    schemaReady: true,
  };
}

