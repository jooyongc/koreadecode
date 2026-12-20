-- ============================================
-- Korea Decode — Community: allow the new boards
-- 12/17 서울 DB(koreadecode 스키마)에 이미 적용함. 다시 실행해도 안전.
-- Boards are also listed in assets/js/community-data.js (BOARDS);
-- keep both lists in sync when adding a board.
-- ============================================

alter table koreadecode.community_posts drop constraint if exists community_posts_board_slug_check;
alter table koreadecode.community_posts add constraint community_posts_board_slug_check
  check (board_slug in ('firsttrip','daiso','oliveyoung','skinclinic','ktx','subway','myeongdong','busan','jeju','jeonju','pharmacy','money','esim','livingalone','studyinkorea','kpop'));
