-- ============================================
-- Korea Decode — Community moderation for the admin page (/admin/ → Community)
--
-- Run once in the Supabase SQL editor, after scripts/create-community.sql.
-- Safe to re-run.
--
-- Who can moderate: accounts listed in community_moderators. Running this
-- script adds every account that exists in Supabase Auth right now (normally
-- just the admin login). Accounts created later are NOT moderators until you
-- add them:  insert into public.community_moderators (user_id)
--            select id from auth.users where email = '...';
-- ============================================

create table if not exists public.community_moderators (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.community_moderators enable row level security;
-- no policies: only the functions below (security definer) read it

insert into public.community_moderators (user_id)
  select id from auth.users
  on conflict do nothing;

create or replace function public.community_assert_moderator()
returns void language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null
     or not exists (select 1 from community_moderators where user_id = auth.uid()) then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end $$;

-- List posts/comments for review.
--   p_filter: 'held'     → hidden = true (spam filter or 3 reports)
--             'reported' → at least one report, newest first
--             'recent'   → everything, newest first
-- Returns a JSON array; ip_hash is never returned.
create or replace function public.community_admin_list(p_filter text default 'held', p_limit integer default 100)
returns json language plpgsql stable security definer set search_path = public as $$
declare
  result json;
  lim integer := least(greatest(coalesce(p_limit, 100), 1), 300);
begin
  perform community_assert_moderator();
  if p_filter not in ('held', 'reported', 'recent') then
    raise exception 'Invalid filter.' using errcode = 'P0001';
  end if;

  with items as (
    select 'post'::text as type, p.id, p.id as post_id, p.board_slug, p.author_name, p.author_role,
           p.title, p.body, p.hidden, p.vote_count, p.created_at
      from community_posts p
    union all
    select 'comment', c.id, c.post_id, p.board_slug, c.author_name, c.author_role,
           p.title, c.body, c.hidden, c.vote_count, c.created_at
      from community_comments c join community_posts p on p.id = c.post_id
  ), counted as (
    select i.*, (select count(*) from community_reports r
                  where r.target_type = i.type and r.target_id = i.id)::int as reports
      from items i
  )
  select coalesce(json_agg(row_to_json(x)), '[]'::json) into result from (
    select * from counted
     where case p_filter
             when 'held' then hidden
             when 'reported' then reports > 0
             else true
           end
     order by created_at desc
     limit lim
  ) x;

  return result;
end $$;

-- Counts for the admin menu badge and dashboard
create or replace function public.community_admin_counts()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  perform community_assert_moderator();
  return json_build_object(
    'held', (select count(*) from community_posts where hidden)
          + (select count(*) from community_comments where hidden),
    'reported', (select count(distinct (target_type, target_id)) from community_reports),
    'posts_today', (select count(*) from community_posts where created_at > now() - interval '24 hours'),
    'comments_today', (select count(*) from community_comments where created_at > now() - interval '24 hours')
  );
end $$;

-- Publish (p_hidden = false) or hide (p_hidden = true).
-- Publishing also clears the item's reports, so old reports can't hide it again.
create or replace function public.community_admin_set_hidden(p_type text, p_id text, p_hidden boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform community_assert_moderator();
  if p_type = 'post' then
    update community_posts set hidden = p_hidden where id = p_id;
  elsif p_type = 'comment' then
    update community_comments set hidden = p_hidden where id = p_id;
  else
    raise exception 'Invalid type.' using errcode = 'P0001';
  end if;
  if not found then
    raise exception 'Not found.' using errcode = 'P0002';
  end if;
  if not p_hidden then
    delete from community_reports where target_type = p_type and target_id = p_id;
  end if;
end $$;

-- Delete for good (a post's comments go with it).
create or replace function public.community_admin_delete(p_type text, p_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform community_assert_moderator();
  if p_type = 'post' then
    delete from community_reports where target_type = 'comment'
      and target_id in (select id from community_comments where post_id = p_id);
    delete from community_posts where id = p_id;
  elsif p_type = 'comment' then
    delete from community_reports where target_type = 'comment'
      and target_id in (
        with recursive t as (
          select id from community_comments where id = p_id
          union all
          select c.id from community_comments c join t on c.parent_id = t.id
        ) select id from t);
    delete from community_comments where id = p_id;
  else
    raise exception 'Invalid type.' using errcode = 'P0001';
  end if;
  if not found then
    raise exception 'Not found.' using errcode = 'P0002';
  end if;
  delete from community_reports where target_type = p_type and target_id = p_id;
end $$;

revoke all on function public.community_assert_moderator() from public, anon;
revoke all on function public.community_admin_list(text, integer) from public, anon;
revoke all on function public.community_admin_counts() from public, anon;
revoke all on function public.community_admin_set_hidden(text, text, boolean) from public, anon;
revoke all on function public.community_admin_delete(text, text) from public, anon;
grant execute on function public.community_assert_moderator() to authenticated;
grant execute on function public.community_admin_list(text, integer) to authenticated;
grant execute on function public.community_admin_counts() to authenticated;
grant execute on function public.community_admin_set_hidden(text, text, boolean) to authenticated;
grant execute on function public.community_admin_delete(text, text) to authenticated;
