-- DevConnect Phase 2 Migration: Core Profiles, Skills, Follows, Projects, Tasks & Notifications
-- Run after 001_profiles.sql (idempotent: safe to re-run)

-- 1. Extend public.profiles with developer collaboration fields
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  username text unique,
  email text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists cover_url text,
  add column if not exists bio text,
  add column if not exists location text,
  add column if not exists website text,
  add column if not exists github_username text,
  add column if not exists experience_level text default 'intermediate' check (experience_level in ('beginner', 'intermediate', 'advanced')),
  add column if not exists availability text default 'open' check (availability in ('open', 'busy', 'not_looking')),
  add column if not exists interests text[] not null default '{}',
  add column if not exists collaboration_prefs text[] not null default '{}',
  add column if not exists onboarding_completed boolean not null default false,
  add column if not exists profile_visibility text not null default 'public' check (profile_visibility in ('public', 'members_only', 'private'));

create index if not exists idx_profiles_username on public.profiles (username);
create index if not exists idx_profiles_updated_at on public.profiles (updated_at desc);

-- 2. Skills catalog & user_skills
create table if not exists public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  category text not null default 'general' check (category in ('language', 'framework', 'tool', 'domain', 'general')),
  created_at timestamptz not null default now()
);

alter table public.skills enable row level security;

drop policy if exists "Skills are readable by authenticated users" on public.skills;
create policy "Skills are readable by authenticated users"
  on public.skills for select
  to authenticated
  using (true);

drop policy if exists "Authenticated users can insert custom skills" on public.skills;
create policy "Authenticated users can insert custom skills"
  on public.skills for insert
  to authenticated
  with check (char_length(trim(name)) between 1 and 40);

create table if not exists public.user_skills (
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  proficiency text not null default 'intermediate' check (proficiency in ('beginner', 'intermediate', 'advanced')),
  created_at timestamptz not null default now(),
  primary key (user_id, skill_id)
);

create index if not exists idx_user_skills_user on public.user_skills (user_id);
create index if not exists idx_user_skills_skill on public.user_skills (skill_id);

alter table public.user_skills enable row level security;

drop policy if exists "User skills are readable by authenticated users" on public.user_skills;
create policy "User skills are readable by authenticated users"
  on public.user_skills for select
  to authenticated
  using (true);

drop policy if exists "Users can manage their own skills" on public.user_skills;
create policy "Users can manage their own skills"
  on public.user_skills for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- 3. Follows
create table if not exists public.follows (
  follower_id uuid not null references public.profiles (id) on delete cascade,
  following_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  constraint no_self_follow check (follower_id <> following_id)
);

create index if not exists idx_follows_follower on public.follows (follower_id);
create index if not exists idx_follows_following on public.follows (following_id);

alter table public.follows enable row level security;

drop policy if exists "Follows are viewable by authenticated users" on public.follows;
create policy "Follows are viewable by authenticated users"
  on public.follows for select
  to authenticated
  using (true);

drop policy if exists "Users can follow others" on public.follows;
create policy "Users can follow others"
  on public.follows for insert
  to authenticated
  with check (auth.uid() = follower_id);

drop policy if exists "Users can unfollow others" on public.follows;
create policy "Users can unfollow others"
  on public.follows for delete
  to authenticated
  using (auth.uid() = follower_id);

-- 4. Projects & Members & Invitations
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  title text not null,
  short_description text not null,
  detailed_description text,
  cover_url text,
  category text not null default 'web',
  difficulty text not null default 'intermediate' check (difficulty in ('beginner', 'intermediate', 'advanced')),
  visibility text not null default 'public' check (visibility in ('public', 'private')),
  recruitment_status text not null default 'open' check (recruitment_status in ('open', 'closed', 'paused')),
  status text not null default 'active' check (status in ('planning', 'active', 'completed', 'archived')),
  team_size_limit integer not null default 5,
  open_positions integer not null default 2,
  technologies text[] not null default '{}',
  github_url text,
  live_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_owner on public.projects (owner_id);
create index if not exists idx_projects_visibility_updated on public.projects (visibility, updated_at desc);

create table if not exists public.project_members (
  project_id uuid not null references public.projects (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'maintainer', 'member')),
  joined_at timestamptz not null default now(),
  primary key (project_id, user_id)
);

create index if not exists idx_project_members_user on public.project_members (user_id);

alter table public.projects enable row level security;
alter table public.project_members enable row level security;

-- Helper functions prevent circular RLS recursion between projects and project_members
create or replace function public.is_project_owner(_project_id uuid, _user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.projects
    where id = _project_id and owner_id = _user_id
  );
$$;

create or replace function public.is_project_member(_project_id uuid, _user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.project_members
    where project_id = _project_id and user_id = _user_id
  );
$$;

create or replace function public.is_public_project(_project_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.projects
    where id = _project_id and visibility = 'public'
  );
$$;

drop policy if exists "Public or member projects are viewable" on public.projects;
create policy "Public or member projects are viewable"
  on public.projects for select
  to authenticated
  using (
    visibility = 'public'
    or owner_id = auth.uid()
    or public.is_project_member(id, auth.uid())
  );

drop policy if exists "Owners can insert projects" on public.projects;
create policy "Owners can insert projects"
  on public.projects for insert
  to authenticated
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can update projects" on public.projects;
create policy "Owners can update projects"
  on public.projects for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

drop policy if exists "Owners can delete projects" on public.projects;
create policy "Owners can delete projects"
  on public.projects for delete
  to authenticated
  using (auth.uid() = owner_id);

drop policy if exists "Project members are viewable for accessible projects" on public.project_members;
create policy "Project members are viewable for accessible projects"
  on public.project_members for select
  to authenticated
  using (
    user_id = auth.uid()
    or public.is_project_owner(project_id, auth.uid())
    or public.is_public_project(project_id)
  );

drop policy if exists "Project owners manage members" on public.project_members;
create policy "Project owners manage members"
  on public.project_members for all
  to authenticated
  using (public.is_project_owner(project_id, auth.uid()))
  with check (public.is_project_owner(project_id, auth.uid()));

create table if not exists public.project_invitations (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  inviter_id uuid not null references public.profiles (id) on delete cascade,
  invitee_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_project_invitations_invitee on public.project_invitations (invitee_id, status);

alter table public.project_invitations enable row level security;

drop policy if exists "Users see their own invitations" on public.project_invitations;
create policy "Users see their own invitations"
  on public.project_invitations for select
  to authenticated
  using (auth.uid() = invitee_id or auth.uid() = inviter_id);

drop policy if exists "Owners can send invitations" on public.project_invitations;
create policy "Owners can send invitations"
  on public.project_invitations for insert
  to authenticated
  with check (
    auth.uid() = inviter_id
    and public.is_project_owner(project_id, auth.uid())
  );

drop policy if exists "Invitees or inviters can update invitations" on public.project_invitations;
create policy "Invitees or inviters can update invitations"
  on public.project_invitations for update
  to authenticated
  using (auth.uid() = invitee_id or auth.uid() = inviter_id);

-- 5. Tasks (for project progress and completed task metrics)
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  description text,
  status text not null default 'todo' check (status in ('backlog', 'todo', 'in_progress', 'in_review', 'completed')),
  priority text not null default 'medium' check (priority in ('low', 'medium', 'high', 'urgent')),
  assigned_to uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  due_date timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_project_status on public.tasks (project_id, status);
create index if not exists idx_tasks_assigned_to on public.tasks (assigned_to);

alter table public.tasks enable row level security;

drop policy if exists "Project members view tasks" on public.tasks;
create policy "Project members view tasks"
  on public.tasks for select
  to authenticated
  using (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

drop policy if exists "Project members manage tasks" on public.tasks;
create policy "Project members manage tasks"
  on public.tasks for all
  to authenticated
  using (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  )
  with check (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

-- 6. Notifications (for top nav bell + recent activity)
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  type text not null,
  title text not null,
  body text,
  link text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user_created on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists "Users read only their notifications" on public.notifications;
create policy "Users read only their notifications"
  on public.notifications for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users update only their notifications" on public.notifications;
create policy "Users update only their notifications"
  on public.notifications for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete only their notifications" on public.notifications;
create policy "Users delete only their notifications"
  on public.notifications for delete
  to authenticated
  using (auth.uid() = user_id);

-- 7. Seed curated technical skills catalog
insert into public.skills (name, slug, category) values
  ('TypeScript', 'typescript', 'language'),
  ('JavaScript', 'javascript', 'language'),
  ('Python', 'python', 'language'),
  ('Rust', 'rust', 'language'),
  ('Go', 'go', 'language'),
  ('SQL', 'sql', 'language'),
  ('Next.js', 'nextjs', 'framework'),
  ('React', 'react', 'framework'),
  ('Node.js', 'nodejs', 'framework'),
  ('Tailwind CSS', 'tailwindcss', 'framework'),
  ('FastAPI', 'fastapi', 'framework'),
  ('PyTorch', 'pytorch', 'framework'),
  ('PostgreSQL', 'postgresql', 'tool'),
  ('Supabase', 'supabase', 'tool'),
  ('Docker', 'docker', 'tool'),
  ('Git', 'git', 'tool'),
  ('GraphQL', 'graphql', 'tool'),
  ('Three.js', 'threejs', 'framework')
on conflict (slug) do nothing;

