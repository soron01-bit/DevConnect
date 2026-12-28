-- DevConnect Full Platform Migration (Phases 3-9)
-- Run after 001_profiles.sql and 002_phase2_core.sql (idempotent)

-- 1. Profile additions for privacy & presence
alter table public.profiles
  add column if not exists show_online_status boolean not null default true,
  add column if not exists allow_messages_from text not null default 'everyone' check (allow_messages_from in ('everyone', 'connections', 'none')),
  add column if not exists last_seen_at timestamptz default now();

-- 2. Developer Experience & Education
create table if not exists public.user_experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null,
  company text not null,
  period text not null,
  description text,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_experiences_user on public.user_experiences (user_id);
alter table public.user_experiences enable row level security;

drop policy if exists "Experiences viewable by authenticated users" on public.user_experiences;
create policy "Experiences viewable by authenticated users"
  on public.user_experiences for select to authenticated using (true);

drop policy if exists "Users manage own experiences" on public.user_experiences;
create policy "Users manage own experiences"
  on public.user_experiences for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.user_education (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  institution text not null,
  degree text not null,
  period text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_user_education_user on public.user_education (user_id);
alter table public.user_education enable row level security;

drop policy if exists "Education viewable by authenticated users" on public.user_education;
create policy "Education viewable by authenticated users"
  on public.user_education for select to authenticated using (true);

drop policy if exists "Users manage own education" on public.user_education;
create policy "Users manage own education"
  on public.user_education for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 3. Project Extensions: Skills, Join Requests, Task Comments, Activity, Files, Saved Projects
create table if not exists public.project_skills (
  project_id uuid not null references public.projects (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete cascade,
  primary key (project_id, skill_id)
);

alter table public.project_skills enable row level security;

drop policy if exists "Project skills viewable by authenticated users" on public.project_skills;
create policy "Project skills viewable by authenticated users"
  on public.project_skills for select to authenticated
  using (
    public.is_public_project(project_id)
    or public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

drop policy if exists "Project owners manage project skills" on public.project_skills;
create policy "Project owners manage project skills"
  on public.project_skills for all to authenticated
  using (public.is_project_owner(project_id, auth.uid()))
  with check (public.is_project_owner(project_id, auth.uid()));

create table if not exists public.project_join_requests (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  applicant_id uuid not null references public.profiles (id) on delete cascade,
  role_applied text default 'Contributor',
  message text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, applicant_id)
);

create index if not exists idx_join_requests_project on public.project_join_requests (project_id, status);
alter table public.project_join_requests enable row level security;

drop policy if exists "Applicants and project owners view join requests" on public.project_join_requests;
create policy "Applicants and project owners view join requests"
  on public.project_join_requests for select to authenticated
  using (
    auth.uid() = applicant_id
    or public.is_project_owner(project_id, auth.uid())
  );

drop policy if exists "Users can create own join requests" on public.project_join_requests;
create policy "Users can create own join requests"
  on public.project_join_requests for insert to authenticated
  with check (auth.uid() = applicant_id);

drop policy if exists "Owners can review join requests" on public.project_join_requests;
create policy "Owners can review join requests"
  on public.project_join_requests for update to authenticated
  using (public.is_project_owner(project_id, auth.uid()));

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_task_comments_task on public.task_comments (task_id, created_at asc);
alter table public.task_comments enable row level security;

drop policy if exists "Project members view and add task comments" on public.task_comments;
create policy "Project members view and add task comments"
  on public.task_comments for all to authenticated
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (public.is_project_owner(t.project_id, auth.uid()) or public.is_project_member(t.project_id, auth.uid()))
    )
  )
  with check (
    auth.uid() = author_id
    and exists (
      select 1 from public.tasks t
      where t.id = task_id
        and (public.is_project_owner(t.project_id, auth.uid()) or public.is_project_member(t.project_id, auth.uid()))
    )
  );

create table if not exists public.project_activity (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  details text,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_activity_project on public.project_activity (project_id, created_at desc);
alter table public.project_activity enable row level security;

drop policy if exists "Project members view activity" on public.project_activity;
create policy "Project members view activity"
  on public.project_activity for select to authenticated
  using (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

drop policy if exists "Project members log activity" on public.project_activity;
create policy "Project members log activity"
  on public.project_activity for insert to authenticated
  with check (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

create table if not exists public.project_files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  uploaded_by uuid references public.profiles (id) on delete set null,
  file_name text not null,
  file_url text not null,
  file_type text,
  file_size bigint,
  created_at timestamptz not null default now()
);

create index if not exists idx_project_files_project on public.project_files (project_id, created_at desc);
alter table public.project_files enable row level security;

drop policy if exists "Project members manage files" on public.project_files;
create policy "Project members manage files"
  on public.project_files for all to authenticated
  using (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  )
  with check (
    public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

create table if not exists public.saved_projects (
  user_id uuid not null references public.profiles (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, project_id)
);

alter table public.saved_projects enable row level security;

drop policy if exists "Users manage own saved projects" on public.saved_projects;
create policy "Users manage own saved projects"
  on public.saved_projects for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Messaging (Conversations, Members, Messages, Attachments)
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  title text,
  is_group boolean not null default false,
  project_id uuid references public.projects (id) on delete cascade,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  last_read_at timestamptz default now(),
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create index if not exists idx_conversation_members_user on public.conversation_members (user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  content text not null,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_messages_conversation_created on public.messages (conversation_id, created_at asc);

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  file_name text not null,
  file_url text not null,
  file_type text,
  file_size bigint,
  created_at timestamptz not null default now()
);

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;

-- Helper prevents self-referencing RLS recursion on conversation_members
create or replace function public.is_conversation_member(_conversation_id uuid, _user_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members
    where conversation_id = _conversation_id and user_id = _user_id
  );
$$;

drop policy if exists "Members view own conversations" on public.conversations;
create policy "Members view own conversations"
  on public.conversations for select to authenticated
  using (
    created_by = auth.uid()
    or public.is_conversation_member(id, auth.uid())
  );

drop policy if exists "Authenticated users create conversations" on public.conversations;
create policy "Authenticated users create conversations"
  on public.conversations for insert to authenticated
  with check (auth.uid() = created_by);

drop policy if exists "Members view conversation memberships" on public.conversation_members;
create policy "Members view conversation memberships"
  on public.conversation_members for select to authenticated
  using (
    user_id = auth.uid()
    or public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists "Creators or members add conversation members" on public.conversation_members;
create policy "Creators or members add conversation members"
  on public.conversation_members for insert to authenticated
  with check (
    user_id = auth.uid()
    or exists (select 1 from public.conversations c where c.id = conversation_id and c.created_by = auth.uid())
  );

drop policy if exists "Members update own read timestamp" on public.conversation_members;
create policy "Members update own read timestamp"
  on public.conversation_members for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Members read messages in own conversations" on public.messages;
create policy "Members read messages in own conversations"
  on public.messages for select to authenticated
  using (public.is_conversation_member(conversation_id, auth.uid()));

drop policy if exists "Members send messages in own conversations" on public.messages;
create policy "Members send messages in own conversations"
  on public.messages for insert to authenticated
  with check (
    auth.uid() = sender_id
    and public.is_conversation_member(conversation_id, auth.uid())
  );

drop policy if exists "Senders can delete own messages" on public.messages;
create policy "Senders can delete own messages"
  on public.messages for update to authenticated
  using (auth.uid() = sender_id) with check (auth.uid() = sender_id);

drop policy if exists "Members view and add message attachments" on public.message_attachments;
create policy "Members view and add message attachments"
  on public.message_attachments for all to authenticated
  using (
    exists (
      select 1 from public.messages m
      join public.conversation_members cm on cm.conversation_id = m.conversation_id
      where m.id = message_id and cm.user_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.messages m
      where m.id = message_id and m.sender_id = auth.uid()
    )
  );

-- 5. Community Feed (Posts, Likes, Comments, Comment Likes, Saved Posts)
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles (id) on delete cascade,
  content text not null,
  image_url text,
  github_repo_url text,
  project_id uuid references public.projects (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_posts_created on public.posts (created_at desc);
alter table public.posts enable row level security;

drop policy if exists "Posts readable by authenticated users" on public.posts;
create policy "Posts readable by authenticated users"
  on public.posts for select to authenticated using (true);

drop policy if exists "Users create own posts" on public.posts;
create policy "Users create own posts"
  on public.posts for insert to authenticated with check (auth.uid() = author_id);

drop policy if exists "Users update own posts" on public.posts;
create policy "Users update own posts"
  on public.posts for update to authenticated using (auth.uid() = author_id) with check (auth.uid() = author_id);

drop policy if exists "Users delete own posts" on public.posts;
create policy "Users delete own posts"
  on public.posts for delete to authenticated using (auth.uid() = author_id);

create table if not exists public.post_likes (
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

alter table public.post_likes enable row level security;
drop policy if exists "Post likes readable" on public.post_likes;
create policy "Post likes readable" on public.post_likes for select to authenticated using (true);
drop policy if exists "Users toggle own post likes" on public.post_likes;
create policy "Users toggle own post likes" on public.post_likes for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_comments_post on public.comments (post_id, created_at asc);
alter table public.comments enable row level security;
drop policy if exists "Comments readable" on public.comments;
create policy "Comments readable" on public.comments for select to authenticated using (true);
drop policy if exists "Users create own comments" on public.comments;
create policy "Users create own comments" on public.comments for insert to authenticated with check (auth.uid() = author_id);
drop policy if exists "Users delete own comments" on public.comments;
create policy "Users delete own comments" on public.comments for delete to authenticated using (auth.uid() = author_id);

create table if not exists public.comment_likes (
  comment_id uuid not null references public.comments (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (comment_id, user_id)
);

alter table public.comment_likes enable row level security;
drop policy if exists "Comment likes readable" on public.comment_likes;
create policy "Comment likes readable" on public.comment_likes for select to authenticated using (true);
drop policy if exists "Users toggle own comment likes" on public.comment_likes;
create policy "Users toggle own comment likes" on public.comment_likes for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.saved_posts (
  user_id uuid not null references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

alter table public.saved_posts enable row level security;
drop policy if exists "Users manage own saved posts" on public.saved_posts;
create policy "Users manage own saved posts" on public.saved_posts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 6. Notification Preferences & Allow inserting notifications for recipients
create table if not exists public.notification_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  email_followers boolean not null default true,
  email_projects boolean not null default true,
  email_messages boolean not null default false,
  in_app_all boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;
drop policy if exists "Users manage own notification preferences" on public.notification_preferences;
create policy "Users manage own notification preferences" on public.notification_preferences for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "Authenticated users can emit actor notifications" on public.notifications;
create policy "Authenticated users can emit actor notifications"
  on public.notifications for insert to authenticated
  with check (auth.uid() = actor_id);

-- 7. GitHub Integration, Moderation Reports & Admin Roles
create table if not exists public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  provider text not null check (provider in ('github')),
  provider_user_id text not null,
  provider_username text not null,
  access_token_encrypted text,
  connected_at timestamptz not null default now(),
  unique (user_id, provider)
);

alter table public.connected_accounts enable row level security;
-- Never expose tokens to arbitrary users; owner can view status/username only
drop policy if exists "Users manage own connected accounts" on public.connected_accounts;
create policy "Users manage own connected accounts"
  on public.connected_accounts for all to authenticated
  using (auth.uid() = user_id) with check (auth.uid() = user_id);

create table if not exists public.admin_roles (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  role text not null default 'moderator' check (role in ('moderator', 'admin', 'super_admin')),
  granted_at timestamptz not null default now()
);

alter table public.admin_roles enable row level security;
drop policy if exists "Users can check own admin role" on public.admin_roles;
create policy "Users can check own admin role"
  on public.admin_roles for select to authenticated
  using (auth.uid() = user_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('user', 'project', 'post', 'comment')),
  target_id uuid not null,
  reason text not null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  reviewed_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

alter table public.reports enable row level security;
drop policy if exists "Users create reports and view own reports" on public.reports;
create policy "Users create reports and view own reports"
  on public.reports for insert to authenticated with check (auth.uid() = reporter_id);

drop policy if exists "Reporters and admins view reports" on public.reports;
create policy "Reporters and admins view reports"
  on public.reports for select to authenticated
  using (
    auth.uid() = reporter_id
    or exists (select 1 from public.admin_roles ar where ar.user_id = auth.uid())
  );

drop policy if exists "Admins update reports" on public.reports;
create policy "Admins update reports"
  on public.reports for update to authenticated
  using (exists (select 1 from public.admin_roles ar where ar.user_id = auth.uid()));

-- 8. Storage Bucket (public media bucket with user-scoped folder policies)
insert into storage.buckets (id, name, public)
values ('devconnect-media', 'devconnect-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Authenticated users upload own media" on storage.objects;
create policy "Authenticated users upload own media"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'devconnect-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users update own media" on storage.objects;
create policy "Authenticated users update own media"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'devconnect-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'devconnect-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Authenticated users delete own media" on storage.objects;
create policy "Authenticated users delete own media"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'devconnect-media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Public read devconnect media" on storage.objects;
create policy "Public read devconnect media"
  on storage.objects for select to public
  using (bucket_id = 'devconnect-media');

-- 9. Enable Realtime publication on collaborative tables
do $$
begin
  alter publication supabase_realtime add table public.tasks;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.notifications;
exception when duplicate_object then null;
end $$;

