-- ============================================
-- Korea Decode — Community tables (Phase 2)
-- Not applied yet. Phase 1 ships with static seed data
-- (assets/js/community-data.js) and localStorage votes.
-- Run in the Supabase SQL editor when moving the community to the DB.
-- ============================================

-- --- Profiles: role + badge ---
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null check (char_length(handle) between 2 and 32),
  role text not null default 'member' check (role in ('editor', 'local', 'member')),
  badge_text text,              -- e.g. 'Pharmacist'
  created_at timestamptz not null default now()
);

-- --- Boards ---
create table if not exists public.boards (
  slug text primary key,
  name text not null,
  emoji text not null,
  description text not null default '',
  member_count integer not null default 0
);

-- --- Posts ---
create table if not exists public.community_posts (
  id uuid primary key default gen_random_uuid(),
  board_slug text not null references public.boards (slug),
  author_id uuid not null references public.profiles (id) on delete cascade,
  flair text check (flair in ('Question', 'Tip', 'Haul', 'Price Check')),
  title text not null check (char_length(title) between 6 and 200),
  body text not null default '' check (char_length(body) <= 5000),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~* '^https://'),
  spec_korean_name text,
  spec_romanized text,
  spec_price_krw integer check (spec_price_krw is null or spec_price_krw > 0),
  spec_local_tip text,
  vote_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists community_posts_board_created_idx on public.community_posts (board_slug, created_at desc);

-- --- Comments (nested via parent_id) ---
create table if not exists public.community_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.community_posts (id) on delete cascade,
  parent_id uuid references public.community_comments (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 5000),
  is_local_answer boolean not null default false,
  vote_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments (post_id);

-- --- Votes ---
create table if not exists public.community_votes (
  user_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

-- --- is_local_answer is set by the server from the author's role, never by the client ---
create or replace function public.community_set_local_answer()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  new.is_local_answer := exists (
    select 1 from public.profiles p
    where p.id = new.author_id and p.role in ('local', 'editor')
  ) and new.parent_id is null;
  new.vote_count := 0;
  return new;
end $$;

drop trigger if exists community_comments_local_answer on public.community_comments;
create trigger community_comments_local_answer
  before insert on public.community_comments
  for each row execute function public.community_set_local_answer();

-- --- Keep vote_count in sync with community_votes ---
create or replace function public.community_sync_votes()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  t text := coalesce(new.target_type, old.target_type);
  tid uuid := coalesce(new.target_id, old.target_id);
  delta integer := case when tg_op = 'INSERT' then 1 else -1 end;
begin
  if t = 'post' then
    update public.community_posts set vote_count = vote_count + delta where id = tid;
  else
    update public.community_comments set vote_count = vote_count + delta where id = tid;
  end if;
  return null;
end $$;

drop trigger if exists community_votes_sync on public.community_votes;
create trigger community_votes_sync
  after insert or delete on public.community_votes
  for each row execute function public.community_sync_votes();

-- --- Row Level Security ---
alter table public.profiles enable row level security;
alter table public.boards enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_votes enable row level security;

-- Public read
create policy "profiles_read" on public.profiles for select using (true);
create policy "boards_read" on public.boards for select using (true);
create policy "posts_read" on public.community_posts for select using (true);
create policy "comments_read" on public.community_comments for select using (true);
create policy "votes_read_own" on public.community_votes for select using (auth.uid() = user_id);

-- Profiles: users create/update their own row, but cannot change their role
create policy "profiles_insert_own" on public.profiles for insert
  with check (auth.uid() = id and role = 'member' and badge_text is null);
create policy "profiles_update_own" on public.profiles for update
  using (auth.uid() = id)
  with check (
    auth.uid() = id
    and role = (select p.role from public.profiles p where p.id = auth.uid())
    and badge_text is not distinct from (select p.badge_text from public.profiles p where p.id = auth.uid())
  );

-- Posts & comments: signed-in users write as themselves, start at 0 votes
create policy "posts_insert_own" on public.community_posts for insert
  with check (auth.uid() = author_id and vote_count = 0);
create policy "posts_delete_own" on public.community_posts for delete
  using (auth.uid() = author_id);
create policy "comments_insert_own" on public.community_comments for insert
  with check (auth.uid() = author_id);
create policy "comments_delete_own" on public.community_comments for delete
  using (auth.uid() = author_id);

-- Votes: one per user per target
create policy "votes_insert_own" on public.community_votes for insert
  with check (auth.uid() = user_id);
create policy "votes_delete_own" on public.community_votes for delete
  using (auth.uid() = user_id);

-- Boards seed (matches assets/js/community-data.js)
insert into public.boards (slug, name, emoji, description, member_count) values
  ('daiso', 'd/daiso', '🛒', '₩1,000–₩5,000 finds, hotel-room hacks and what to skip at Daiso.', 18400),
  ('oliveyoung', 'd/oliveyoung', '🧴', 'Hauls, dupes, tax-refund tips and what locals actually repurchase.', 32100),
  ('pharmacy', 'd/pharmacy', '💊', 'Korean names for common meds, what to say at the 약국, and when to see a doctor.', 12900),
  ('myeongdong', 'd/myeongdong', '🏮', 'Street food prices, money exchange and not getting overcharged.', 15200),
  ('livingalone', 'd/livingalone', '🏠', 'Trash rules, 원룸 life, utilities and daily admin for long stays.', 9800),
  ('studyinkorea', 'd/studyinkorea', '🎓', 'Language schools, D-2/D-4 visas, dorms and campus life.', 6300)
on conflict (slug) do nothing;
