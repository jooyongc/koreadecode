-- ============================================
-- Korea Decode — Popular questions (FAQ) for the community
--
-- Run once in the Supabase SQL editor (koreadecode schema), BEFORE the
-- question batches (scripts/faq/*.sql). Safe to re-run.
--
-- What it does:
--   1. community_posts.is_faq: marks questions posted by Korea Decode from
--      Google's frequent searches. The site shows them with a "Popular
--      question" badge so readers can tell them apart from member posts.
--   2. Scheduled posts: a post whose created_at is in the future stays
--      invisible to the site until that time (restrictive RLS policy), so a
--      month of questions can be loaded at once and appear 10 a day.
--   3. New board d/firsttrip (first trip to Korea: visa, when to go, budget...).
--   4. Admin → Community: a "Scheduled" tab, and "All recent" no longer lists
--      posts that are not out yet.
-- ============================================

-- 1. FAQ flag
alter table koreadecode.community_posts add column if not exists is_faq boolean not null default false;
grant select (is_faq) on koreadecode.community_posts to anon, authenticated;

-- 2. Hide posts until their created_at. RESTRICTIVE = applies on top of the
--    existing read policy (hidden = false), whatever that policy is called.
drop policy if exists "community_posts_published" on koreadecode.community_posts;
create policy "community_posts_published" on koreadecode.community_posts
  as restrictive for select to anon, authenticated
  using (created_at <= now());

-- 3. Board list (keep in sync with assets/js/community-data.js BOARDS)
alter table koreadecode.community_posts drop constraint if exists community_posts_board_slug_check;
alter table koreadecode.community_posts add constraint community_posts_board_slug_check
  check (board_slug in ('firsttrip','daiso','oliveyoung','skinclinic','ktx','subway','myeongdong','busan','jeju','jeonju','pharmacy','money','esim','livingalone','studyinkorea','kpop','food','stay','work','daytrips','kdrama'));

-- 4. Admin list / counts with scheduled posts
--   p_filter: 'held' | 'reported' | 'recent' (already out) | 'scheduled' (not out yet, soonest first)
CREATE OR REPLACE FUNCTION koreadecode.community_admin_list(p_filter text default 'held', p_limit integer default 100)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  result json;
  lim integer := least(greatest(coalesce(p_limit, 100), 1), 300);
begin
  perform koreadecode.community_assert_moderator();
  if p_filter not in ('held', 'reported', 'recent', 'scheduled') then
    raise exception 'Invalid filter.' using errcode = 'P0001';
  end if;
  with items as (
    select 'post'::text as type, p.id, p.id as post_id, p.board_slug, p.author_name, p.author_role,
           p.title, p.body, p.hidden, p.is_faq, p.vote_count, p.created_at
      from koreadecode.community_posts p
    union all
    select 'comment', c.id, c.post_id, p.board_slug, c.author_name, c.author_role,
           p.title, c.body, c.hidden, false, c.vote_count, c.created_at
      from koreadecode.community_comments c join koreadecode.community_posts p on p.id = c.post_id
  ), counted as (
    select i.*, (i.created_at > now()) as scheduled,
           (select count(*) from koreadecode.community_reports r
             where r.target_type = i.type and r.target_id = i.id)::int as reports
      from items i
  )
  select coalesce(json_agg(row_to_json(x)), '[]'::json) into result from (
    select * from counted
     where case p_filter
             when 'held' then hidden
             when 'reported' then reports > 0
             when 'scheduled' then scheduled
             else not scheduled
           end
     order by case when p_filter = 'scheduled' then created_at end asc,
              created_at desc
     limit lim
  ) x;
  return result;
end $$;

CREATE OR REPLACE FUNCTION koreadecode.community_admin_counts()
returns json language plpgsql stable security definer set search_path = '' as $$
begin
  perform koreadecode.community_assert_moderator();
  return json_build_object(
    'held', (select count(*) from koreadecode.community_posts where hidden)
          + (select count(*) from koreadecode.community_comments where hidden),
    'reported', (select count(distinct (target_type, target_id)) from koreadecode.community_reports),
    'scheduled', (select count(*) from koreadecode.community_posts where created_at > now()),
    'posts_today', (select count(*) from koreadecode.community_posts
                     where created_at > now() - interval '24 hours' and created_at <= now()),
    'comments_today', (select count(*) from koreadecode.community_comments where created_at > now() - interval '24 hours')
  );
end $$;

REVOKE ALL ON FUNCTION koreadecode.community_admin_list(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION koreadecode.community_admin_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION koreadecode.community_admin_list(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION koreadecode.community_admin_counts() TO authenticated;
