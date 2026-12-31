-- DevConnect Migration 004: 1-5 Star Project Ratings & Reviews
-- Run in Supabase Dashboard -> SQL Editor after 001, 002, and 003 (idempotent)

create table if not exists public.project_ratings (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  rater_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  review text check (review is null or char_length(trim(review)) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, rater_id)
);

create index if not exists idx_project_ratings_project
  on public.project_ratings (project_id, updated_at desc);

create index if not exists idx_project_ratings_rater
  on public.project_ratings (rater_id);

alter table public.project_ratings enable row level security;

drop trigger if exists project_ratings_updated_at on public.project_ratings;
create trigger project_ratings_updated_at
  before update on public.project_ratings
  for each row
  execute function public.set_profiles_updated_at();

-- Viewable by authenticated users on accessible projects (public, owner, or member)
drop policy if exists "Project ratings viewable for accessible projects" on public.project_ratings;
create policy "Project ratings viewable for accessible projects"
  on public.project_ratings for select
  to authenticated
  using (
    public.is_public_project(project_id)
    or public.is_project_owner(project_id, auth.uid())
    or public.is_project_member(project_id, auth.uid())
  );

-- Only non-owners can insert a rating on public or member projects
drop policy if exists "Non-owners can rate accessible projects" on public.project_ratings;
create policy "Non-owners can rate accessible projects"
  on public.project_ratings for insert
  to authenticated
  with check (
    auth.uid() = rater_id
    and not public.is_project_owner(project_id, auth.uid())
    and (
      public.is_public_project(project_id)
      or public.is_project_member(project_id, auth.uid())
    )
  );

-- Raters can update their own rating (still excluding owners)
drop policy if exists "Users can update own project rating" on public.project_ratings;
create policy "Users can update own project rating"
  on public.project_ratings for update
  to authenticated
  using (auth.uid() = rater_id)
  with check (
    auth.uid() = rater_id
    and not public.is_project_owner(project_id, auth.uid())
  );

-- Raters can delete their own rating
drop policy if exists "Users can delete own project rating" on public.project_ratings;
create policy "Users can delete own project rating"
  on public.project_ratings for delete
  to authenticated
  using (auth.uid() = rater_id);

do $$
begin
  alter publication supabase_realtime add table public.project_ratings;
exception when duplicate_object then null;
end $$;

