-- ============================================
-- Korea Decode — 커뮤니티 운영(관리자 화면 /admin/ → Community)
--
-- 12/17 서울 DB(koreadecode 스키마)에 이미 적용함. 다시 실행해도 안전.
-- 정본: koreabylocal 저장소 supabase/migrations/20261217090000_security_hardening.sql
--
-- 운영자 = koreadecode.admins 에 든 계정(koreadecode.is_admin()).
-- 예전 판은 public 스키마에 auth 전원을 운영자로 넣었는데, 지금은 koreabylocal 과
-- 로그인을 같이 써서 그러면 가입자 누구나 운영자가 되므로 그 방식은 쓰지 않는다.
-- 관리자 추가: insert into koreadecode.admins (user_id) select id from auth.users where email = '...';
-- ============================================

-- ============================================================

CREATE OR REPLACE FUNCTION koreadecode.community_assert_moderator()
returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if not koreadecode.is_admin() then
    raise exception 'Not allowed.' using errcode = '42501';
  end if;
end $$;

CREATE OR REPLACE FUNCTION koreadecode.community_admin_list(p_filter text default 'held', p_limit integer default 100)
returns json language plpgsql stable security definer set search_path = '' as $$
declare
  result json;
  lim integer := least(greatest(coalesce(p_limit, 100), 1), 300);
begin
  perform koreadecode.community_assert_moderator();
  if p_filter not in ('held', 'reported', 'recent') then
    raise exception 'Invalid filter.' using errcode = 'P0001';
  end if;
  with items as (
    select 'post'::text as type, p.id, p.id as post_id, p.board_slug, p.author_name, p.author_role,
           p.title, p.body, p.hidden, p.vote_count, p.created_at
      from koreadecode.community_posts p
    union all
    select 'comment', c.id, c.post_id, p.board_slug, c.author_name, c.author_role,
           p.title, c.body, c.hidden, c.vote_count, c.created_at
      from koreadecode.community_comments c join koreadecode.community_posts p on p.id = c.post_id
  ), counted as (
    select i.*, (select count(*) from koreadecode.community_reports r
                  where r.target_type = i.type and r.target_id = i.id)::int as reports
      from items i
  )
  select coalesce(json_agg(row_to_json(x)), '[]'::json) into result from (
    select * from counted
     where case p_filter when 'held' then hidden when 'reported' then reports > 0 else true end
     order by created_at desc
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
    'posts_today', (select count(*) from koreadecode.community_posts where created_at > now() - interval '24 hours'),
    'comments_today', (select count(*) from koreadecode.community_comments where created_at > now() - interval '24 hours')
  );
end $$;

CREATE OR REPLACE FUNCTION koreadecode.community_admin_set_hidden(p_type text, p_id text, p_hidden boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform koreadecode.community_assert_moderator();
  if p_type = 'post' then
    update koreadecode.community_posts set hidden = p_hidden where id = p_id;
  elsif p_type = 'comment' then
    update koreadecode.community_comments set hidden = p_hidden where id = p_id;
  else
    raise exception 'Invalid type.' using errcode = 'P0001';
  end if;
  if not found then
    raise exception 'Not found.' using errcode = 'P0002';
  end if;
  if not p_hidden then
    delete from koreadecode.community_reports where target_type = p_type and target_id = p_id;
  end if;
end $$;

CREATE OR REPLACE FUNCTION koreadecode.community_admin_delete(p_type text, p_id text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  perform koreadecode.community_assert_moderator();
  if p_type = 'post' then
    delete from koreadecode.community_reports where target_type = 'comment'
      and target_id in (select id from koreadecode.community_comments where post_id = p_id);
    delete from koreadecode.community_posts where id = p_id;
  elsif p_type = 'comment' then
    delete from koreadecode.community_reports where target_type = 'comment'
      and target_id in (
        with recursive t as (
          select id from koreadecode.community_comments where id = p_id
          union all
          select c.id from koreadecode.community_comments c join t on c.parent_id = t.id
        ) select id from t);
    delete from koreadecode.community_comments where id = p_id;
  else
    raise exception 'Invalid type.' using errcode = 'P0001';
  end if;
  if not found then
    raise exception 'Not found.' using errcode = 'P0002';
  end if;
  delete from koreadecode.community_reports where target_type = p_type and target_id = p_id;
end $$;

REVOKE ALL ON FUNCTION koreadecode.community_assert_moderator() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION koreadecode.community_admin_list(text, integer) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION koreadecode.community_admin_counts() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION koreadecode.community_admin_set_hidden(text, text, boolean) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION koreadecode.community_admin_delete(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION koreadecode.community_assert_moderator() TO authenticated;
GRANT EXECUTE ON FUNCTION koreadecode.community_admin_list(text, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION koreadecode.community_admin_counts() TO authenticated;
GRANT EXECUTE ON FUNCTION koreadecode.community_admin_set_hidden(text, text, boolean) TO authenticated;
GRANT EXECUTE ON FUNCTION koreadecode.community_admin_delete(text, text) TO authenticated;
