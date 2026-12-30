-- ============================================
-- Korea Decode — Community board (simple anonymous board)
--
-- No login, no Worker, no extra secret:
--   * Anyone can READ visible posts/comments (RLS select policy).
--   * Nobody can INSERT/UPDATE tables directly.
--   * Writes go only through 3 SECURITY DEFINER functions that validate
--     input and rate-limit per IP: community_add_post, community_add_comment,
--     community_vote.
--   * Spam: posts/comments with links, phone numbers or spam keywords are
--     saved with hidden = true (held for review). 3 reports from different
--     IPs hide a post/comment automatically.
--   * Moderation: hidden = true/false in the Supabase dashboard
--     (filter by hidden = true to review held or reported items).
--   * Badges: set author_role = 'editor' | 'local' (and author_note) in the
--     dashboard. The functions always write 'member'.
--
-- Run once in the Supabase SQL editor, then run scripts/seed-community.sql.
-- ============================================

create table if not exists public.community_posts (
  id text primary key default gen_random_uuid()::text,
  board_slug text not null check (board_slug in ('daiso','oliveyoung','skinclinic','ktx','subway','myeongdong','busan','jeju','jeonju','pharmacy','money','esim','livingalone','studyinkorea','kpop','food','stay','work','daytrips','kdrama')),
  author_name text not null check (char_length(author_name) between 2 and 24),
  author_role text not null default 'member' check (author_role in ('editor','local','member')),
  author_note text,
  flair text not null default 'Question' check (flair in ('Question','Tip','Haul','Price Check')),
  title text not null check (char_length(title) between 6 and 200),
  body text not null default '' check (char_length(body) <= 5000),
  thumbnail_url text check (thumbnail_url is null or thumbnail_url ~* '^https://'),
  spec_korean_name text check (spec_korean_name is null or char_length(spec_korean_name) <= 80),
  spec_romanized text check (spec_romanized is null or char_length(spec_romanized) <= 120),
  spec_price_krw integer check (spec_price_krw is null or spec_price_krw between 1 and 100000000),
  spec_local_tip text check (spec_local_tip is null or char_length(spec_local_tip) <= 240),
  vote_count integer not null default 0 check (vote_count >= 0),
  hidden boolean not null default false,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists community_posts_created_idx on public.community_posts (created_at desc);

create table if not exists public.community_comments (
  id text primary key default gen_random_uuid()::text,
  post_id text not null references public.community_posts (id) on delete cascade,
  parent_id text references public.community_comments (id) on delete cascade,
  author_name text not null check (char_length(author_name) between 2 and 24),
  author_role text not null default 'member' check (author_role in ('editor','local','member')),
  author_note text,
  body text not null check (char_length(body) between 1 and 5000),
  is_local_answer boolean not null default false,
  vote_count integer not null default 0 check (vote_count >= 0),
  hidden boolean not null default false,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists community_comments_post_idx on public.community_comments (post_id);

-- Write log for rate limiting (kept small: rows older than 1 day are pruned)
create table if not exists public.community_rate (
  ip_hash text not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index if not exists community_rate_idx on public.community_rate (ip_hash, action, created_at desc);

-- One report per IP per target
create table if not exists public.community_reports (
  ip_hash text not null,
  target_type text not null check (target_type in ('post', 'comment')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (ip_hash, target_type, target_id)
);

-- --- RLS: read visible rows only; no direct writes ---
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_rate enable row level security;
alter table public.community_reports enable row level security;

drop policy if exists "community_posts_read" on public.community_posts;
create policy "community_posts_read" on public.community_posts for select using (hidden = false);
drop policy if exists "community_comments_read" on public.community_comments;
create policy "community_comments_read" on public.community_comments for select using (hidden = false);
-- community_rate / community_reports: no policies → not readable or writable by anon

-- ip_hash must never be exposed to the public API
revoke select on public.community_posts from anon, authenticated;
revoke select on public.community_comments from anon, authenticated;
grant select (id, board_slug, author_name, author_role, author_note, flair, title, body, thumbnail_url,
  spec_korean_name, spec_romanized, spec_price_krw, spec_local_tip, vote_count, hidden, created_at)
  on public.community_posts to anon, authenticated;
grant select (id, post_id, parent_id, author_name, author_role, author_note, body, is_local_answer,
  vote_count, hidden, created_at)
  on public.community_comments to anon, authenticated;

-- --- Helpers ---
create or replace function public.community_ip_hash()
returns text language sql stable as $$
  select encode(extensions.digest(
    coalesce(
      nullif(current_setting('request.headers', true), '')::json->>'cf-connecting-ip',
      split_part(nullif(current_setting('request.headers', true), '')::json->>'x-forwarded-for', ',', 1),
      'unknown'
    ) || ':koreadecode-community', 'sha256'), 'hex');
$$;

-- Raises if this IP did more than max_count of action in the window
create or replace function public.community_throttle(p_action text, p_max integer, p_window interval)
returns text language plpgsql security definer set search_path = public as $$
declare
  h text := public.community_ip_hash();
  n integer;
begin
  delete from community_rate where created_at < now() - interval '1 day';
  select count(*) into n from community_rate
    where ip_hash = h and action = p_action and created_at > now() - p_window;
  if n >= p_max then
    raise exception 'Too many requests. Please wait a moment.' using errcode = 'P0001';
  end if;
  insert into community_rate (ip_hash, action) values (h, p_action);
  return h;
end $$;

-- Spam check: links, phone numbers, messenger handles, gambling/loan/adult keywords.
-- Edit the keyword list here; matches are held (hidden = true), not rejected,
-- so false positives can be released from the dashboard.
create or replace function public.community_is_spam(p_text text)
returns boolean language sql immutable as $$
  select coalesce(p_text, '') ~* any (array[
    'https?://', 'www\.',
    '[a-z0-9-]+\.(com|net|org|kr|co|io|me|ly|xyz|shop|site|top|link|info|biz|club|online|store|vip|cc|to|gg)(/|\M)',
    '(\+82|0)1[016789][ .-]?[0-9]{3,4}[ .-]?[0-9]{4}',
    'telegram', '텔레그램', 'whats ?app', 'wechat', '위챗', 'line ?id', '카톡', '카카오톡', '오픈채팅', '오픈톡',
    '바카라', '카지노', 'casino', '토토', '슬롯', 'slot ?game', 'betting', '베팅', '먹튀',
    '대출', 'loan', '급전', '코인 ?리딩', 'crypto ?signal', 'forex', '부업', '재택 ?알바',
    'viagra', '비아그라', '시알리스', 'escort', '출장 ?(안마|마사지)', '조건 ?만남', 'onlyfans', 'porn', '야동',
    'dm ?me', 'click here', 'buy followers', '팔로워 ?구매'
  ]);
$$;

-- --- Write functions (the only way to write) ---
create or replace function public.community_add_post(
  p_board text, p_author text, p_flair text, p_title text, p_body text default '',
  p_thumbnail text default null, p_korean_name text default null,
  p_price_krw integer default null, p_local_tip text default null
) returns public.community_posts
language plpgsql security definer set search_path = public as $$
declare
  h text;
  row community_posts;
begin
  h := community_throttle('post', 5, interval '10 minutes');
  if nullif(btrim(p_korean_name), '') is not null and p_price_krw is null then
    raise exception 'Price is required with a Korean name card.' using errcode = 'P0001';
  end if;
  insert into community_posts (board_slug, author_name, flair, title, body, thumbnail_url,
    spec_korean_name, spec_price_krw, spec_local_tip, ip_hash, hidden)
  values (p_board, btrim(p_author), coalesce(p_flair, 'Question'), btrim(p_title), coalesce(btrim(p_body), ''),
    nullif(btrim(p_thumbnail), ''), nullif(btrim(p_korean_name), ''),
    case when nullif(btrim(p_korean_name), '') is null then null else p_price_krw end,
    case when nullif(btrim(p_korean_name), '') is null then null else nullif(btrim(p_local_tip), '') end, h,
    community_is_spam(concat_ws(' ', p_author, p_title, p_body, p_korean_name, p_local_tip)))
  returning * into row;
  row.ip_hash := null;
  return row;
end $$;

create or replace function public.community_add_comment(
  p_post text, p_parent text, p_author text, p_body text
) returns public.community_comments
language plpgsql security definer set search_path = public as $$
declare
  h text;
  row community_comments;
begin
  h := community_throttle('comment', 10, interval '5 minutes');
  if not exists (select 1 from community_posts where id = p_post and hidden = false) then
    raise exception 'Post not found.' using errcode = 'P0001';
  end if;
  if p_parent is not null and not exists (
    select 1 from community_comments where id = p_parent and post_id = p_post and hidden = false
  ) then
    raise exception 'Comment not found.' using errcode = 'P0001';
  end if;
  insert into community_comments (post_id, parent_id, author_name, body, ip_hash, hidden)
  values (p_post, p_parent, btrim(p_author), btrim(p_body), h,
    community_is_spam(concat_ws(' ', p_author, p_body)))
  returning * into row;
  row.ip_hash := null;
  return row;
end $$;

-- p_delta: +1 (upvote) or -1 (undo). Returns the new count.
create or replace function public.community_vote(p_type text, p_id text, p_delta integer)
returns integer language plpgsql security definer set search_path = public as $$
declare
  n integer;
begin
  if p_delta not in (1, -1) then
    raise exception 'Invalid vote.' using errcode = 'P0001';
  end if;
  perform community_throttle('vote', 60, interval '10 minutes');
  if p_type = 'post' then
    update community_posts set vote_count = greatest(0, vote_count + p_delta)
      where id = p_id and hidden = false returning vote_count into n;
  elsif p_type = 'comment' then
    update community_comments set vote_count = greatest(0, vote_count + p_delta)
      where id = p_id and hidden = false returning vote_count into n;
  else
    raise exception 'Invalid vote.' using errcode = 'P0001';
  end if;
  return n;
end $$;

-- Report a post/comment. 3 reports from different IPs hide it. Returns true if now hidden.
create or replace function public.community_report(p_type text, p_id text)
returns boolean language plpgsql security definer set search_path = public as $$
declare
  h text;
  n integer;
begin
  if p_type not in ('post', 'comment') then
    raise exception 'Invalid report.' using errcode = 'P0001';
  end if;
  h := community_throttle('report', 20, interval '10 minutes');
  insert into community_reports (ip_hash, target_type, target_id) values (h, p_type, p_id)
    on conflict do nothing;
  select count(*) into n from community_reports where target_type = p_type and target_id = p_id;
  if n >= 3 then
    if p_type = 'post' then
      update community_posts set hidden = true where id = p_id;
    else
      update community_comments set hidden = true where id = p_id;
    end if;
    return true;
  end if;
  return false;
end $$;

revoke all on function public.community_throttle(text, integer, interval) from public, anon, authenticated;
grant execute on function public.community_add_post(text, text, text, text, text, text, text, integer, text) to anon, authenticated;
grant execute on function public.community_add_comment(text, text, text, text) to anon, authenticated;
grant execute on function public.community_vote(text, text, integer) to anon, authenticated;
grant execute on function public.community_report(text, text) to anon, authenticated;
