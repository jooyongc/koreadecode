# DB

## Purpose
Supabase PostgreSQL 데이터베이스 스키마 및 보안 정책을 정의한다.

## Current State
Supabase 프로젝트 `dhdjuldbdzbeddsggroh`(서울)에서 운영 중. RLS 활성화.
테이블·함수는 `koreadecode` 스키마에 있다(2026-12 이관 때 `public`에서 옮김). REST 호출은 `Accept-Profile: koreadecode` / `Content-Profile: koreadecode` 헤더, supabase-js 는 `db: { schema: 'koreadecode' }` 옵션을 쓴다.

## Tables

### `posts`
블로그 포스트 콘텐츠 저장. WordPress에서 마이그레이션된 데이터 포함.
- 카테고리: K-Food, K-Beauty, Travel, K-Pop, Culture

### `ai_config`
AI Decode 기능 설정값 저장.
- 모델 선택, 프롬프트 템플릿, 기능 on/off

### `ai_decode_logs`
AI 질문/응답 로그 기록.

### `ai_rate_limits`
사용자별 AI 요청 횟수 제한.
- IP 기반 rate limiting

### `affiliate_presets`
어필리에이트 쇼트코드 프리셋. `[affiliate preset="id"]` 쇼트코드의 렌더 대상.
- 주요 컬럼: `id`(PK slug), `label`, `provider`, `category`, `code`, `is_active`, `click_count`
- 스키마: `scripts/create-affiliate-presets.sql`

### `hotel_deals`
Gondola 기반 호텔 딜 원본. Travel 수익화의 기초 데이터.
- 주요 컬럼: `city`, `hotel_name`, `check_in`, `nights`, `cash_price`, `points_price`, `cpp`, `provider`, `deeplink`, `preset_id`(FK → affiliate_presets), `status`, `featured`, `source`
- 인덱스: `city`, `status`, `check_in`, `featured`(partial), `points_price`(partial)
- 스키마: `scripts/create-hotel-deals.sql`

### `deal_snapshots`
호텔 딜의 가격/포인트 이력. 트렌드 분석 및 가격 변동 감지용.
- 주요 컬럼: `deal_id`(FK → hotel_deals), `captured_at`, `cash_price`, `points_price`, `cpp`, `diff`(jsonb)
- 스키마: `scripts/create-deal-snapshots.sql`

### `affiliate_click_logs`
어필리에이트 클릭 로그. GA 보완 및 파트너 리포트 대조용.
- 주요 컬럼: `post_slug`, `preset_id`, `deal_id`, `clicked_at`, `referrer`, `user_agent_hash`, `country_code`
- RLS: anon insert-only, authenticated read/manage (PII 방지)
- 스키마: `scripts/create-affiliate-click-logs.sql`

### Community (`community_posts`, `community_comments`, `community_rate`, `community_reports`)
`/community/` 익명 닉네임 게시판. 로그인·Worker·추가 Secret 없음.
- 스키마: `scripts/create-community.sql` → 시드: `scripts/seed-community.sql` (Supabase SQL Editor에서 순서대로 1회 실행, 재실행해도 안전)
- 읽기: anon이 `hidden = false`인 행만 select (`ip_hash` 컬럼은 권한 제외)
- 쓰기: 테이블 직접 insert/update 불가. `community_add_post` / `community_add_comment` / `community_vote` (SECURITY DEFINER) 함수로만 가능 — 입력 검증 + IP 해시 기준 rate limit (글 5개/10분, 댓글 10개/5분, 추천 60회/10분)
- 스팸: 링크·전화번호·메신저(카톡/텔레그램 등)·도박/대출/성인 키워드가 있으면 `hidden = true`로 저장(검토 대기, 작성자에게는 "review 중" 안내). 키워드는 `community_is_spam()`에서 수정. 폼에 봇용 숨은 입력칸(honeypot)
- 신고: `community_report` — 서로 다른 IP 3곳이 신고하면 자동 숨김 (`community_reports` 테이블, anon 접근 불가)
- 검토: `/admin/` → Community 메뉴 (보류 / 신고 / 최근). 공개·숨김·삭제는 `community_admin_*` 함수로만 가능하고, `community_moderators`에 있는 계정만 쓸 수 있음. 설치: `scripts/community-admin.sql` 1회 실행 (그 시점의 Auth 계정이 운영자로 등록됨)
- 운영: 글/댓글 숨기기 = 대시보드에서 `hidden = true`. 배지 = `author_role`을 `editor`/`local`로, `author_note`(예: Pharmacist). 로컬 답변 표시 = `is_local_answer = true`
- 테이블이 없으면 프론트는 시드 데이터 + localStorage 모드로 자동 폴백
- 아래 "쓰기는 Workers에서만" 규칙의 예외: 쓰기는 위 DB 함수가 검증하는 경로로만 허용
- 인기 질문(FAQ): `is_faq = true` 글은 사이트에 "Popular question" 배지로 표시. 구글 자동완성 기반 질문을 Korea Decode가 올림(답은 Miss Park 댓글). 설치: `scripts/community-faq.sql` 1회 → 배치 `scripts/faq/batch-XX.sql` 실행
- 예약 공개: `created_at`이 미래인 글은 그 시각까지 사이트에 안 보임(restrictive RLS `community_posts_published`). 어드민 Community → Scheduled 탭에서 확인
- 다음 배치 만들기: `scripts/faq/questions-XX.tsv`(board, title, body) 작성 → `python3 scripts/faq/build.py scripts/faq/questions-XX.tsv 시작일 > scripts/faq/batch-XX.sql` (하루 10개, 07:30–23:00 KST, 같은 제목은 건너뜀)

## Current Rules
- 모든 테이블에 **RLS (Row Level Security)** 활성화
- 프론트엔드는 `anon` 역할로 접근 — 읽기만 허용
- 쓰기 작업은 Cloudflare Workers (service role 또는 API 경유)에서만 수행
- 스키마 변경은 `supabase-setup.sql` 및 `scripts/` 디렉토리의 SQL 파일로 관리

## Schema Reference
- 전체 스키마: `/supabase-setup.sql`
- 마이그레이션 스크립트: `/scripts/backfill-slugs.sql`, `/scripts/create-affiliate-presets.sql`

## Related Docs
- [ARCHITECTURE.md](ARCHITECTURE.md)
- [AI_SYSTEMS.md](AI_SYSTEMS.md)
