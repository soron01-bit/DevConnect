export type ExperienceLevel = "beginner" | "intermediate" | "advanced";
export type AvailabilityStatus = "open" | "busy" | "not_looking";

export interface UserProfileRecord {
  id: string;
  fullName: string;
  username: string | null;
  email: string;
  avatarUrl: string | null;
  coverUrl: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  githubUsername: string | null;
  experienceLevel: ExperienceLevel;
  availability: AvailabilityStatus;
  interests: string[];
  collaborationPrefs: string[];
  skills: string[];
  onboardingCompleted: boolean;
  completionPercentage: number;
}

export interface DashboardStats {
  totalProjects: number;
  activeCollaborations: number;
  pendingInvitations: number;
  connections: number;
  tasksCompleted: number;
}

export interface DashboardProjectCard {
  id: string;
  title: string;
  shortDescription: string;
  coverUrl: string | null;
  technologies: string[];
  status: string;
  teamMemberCount: number;
  progressPercentage: number;
  openPositions: number;
  ownerName: string;
  ownerUsername: string | null;
}

export interface RecommendedDeveloperCard {
  id: string;
  fullName: string;
  username: string | null;
  avatarUrl: string | null;
  bio: string | null;
  location: string | null;
  experienceLevel: ExperienceLevel;
  availability: AvailabilityStatus;
  skills: string[];
  matchingSkillsCount: number;
  isFollowing: boolean;
}

export interface ActivityFeedItem {
  id: string;
  type: "follower" | "project_update" | "comment" | "invitation" | "task" | "system";
  title: string;
  description: string | null;
  timestamp: string;
  href: string | null;
  isRead: boolean;
}

export interface ShellNotificationItem {
  id: string;
  type: string;
  title: string;
  body: string | null;
  link: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface DashboardPayload {
  profile: UserProfileRecord;
  stats: DashboardStats;
  activeProjects: DashboardProjectCard[];
  recommendedDevelopers: RecommendedDeveloperCard[];
  recommendedProjects: DashboardProjectCard[];
  recentActivity: ActivityFeedItem[];
  schemaReady: boolean;
}

