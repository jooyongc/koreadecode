-- ============================================
-- Korea Decode — Community: allow the new boards
-- Run once in the Supabase SQL editor (safe to re-run).
-- Boards are also listed in assets/js/community-data.js (BOARDS);
-- keep both lists in sync when adding a board.
-- ============================================

alter table public.community_posts drop constraint if exists community_posts_board_slug_check;
alter table public.community_posts add constraint community_posts_board_slug_check
  check (board_slug in ('daiso','oliveyoung','skinclinic','ktx','subway','myeongdong','busan','jeju','jeonju','pharmacy','money','esim','livingalone','studyinkorea','kpop'));
