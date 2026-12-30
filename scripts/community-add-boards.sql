-- ============================================
-- Korea Decode — Community: allow the new boards
-- 게시판 21개. batch-02.sql에 같은 내용이 들어 있음. 다시 실행해도 안전.
-- Boards are also listed in assets/js/community-data.js (BOARDS);
-- keep both lists in sync when adding a board.
-- ============================================

alter table koreadecode.community_posts drop constraint if exists community_posts_board_slug_check;
alter table koreadecode.community_posts add constraint community_posts_board_slug_check
  check (board_slug in ('firsttrip','daiso','oliveyoung','skinclinic','ktx','subway','myeongdong','busan','jeju','jeonju','pharmacy','money','esim','livingalone','studyinkorea','kpop','food','stay','work','daytrips','kdrama'));
