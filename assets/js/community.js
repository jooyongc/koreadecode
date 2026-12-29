/**
 * Korea Decode — Community (Editorial + Q&A)
 *
 * Hash routes on the home page (/):
 *   #/                 → All (one top question per board, feed, then Editor's Decode)
 *   #/guides           → Editor's Guides grid (blog posts from Supabase)
 *   #/d/<board>        → one board's feed
 *   #/post/<id>        → post detail with nested comments
 *   ?sort=latest       → Latest tab (default Trending)
 *
 * Posts/comments/votes: Supabase (community_* tables, anonymous nickname
 * board, see scripts/create-community.sql). If those tables are not there
 * the page falls back to seed content + localStorage.
 * Editorial cards read real blog posts from Supabase.
 */

import {
  BOARDS, BOARD_GROUPS, AUTHORS, SPOTLIGHT, SEED_POSTS, SEED_COMMENTS,
  BOARD_RELATED_GUIDE, KRW_PER_USD,
} from './community-data.js';

const LS_VOTES = 'kd_community_votes';
const LS_POSTS = 'kd_community_posts';
const LS_COMMENTS = 'kd_community_comments';
const LS_VOTES_DB = 'kd_community_votes_db';
const LS_NAME = 'kd_community_name';
const LS_REPORTS = 'kd_community_reports';
const LS_CACHE = 'kd_community_cache';
const LS_SPOTLIGHT = 'kd_community_spotlight';
const FLAIRS = ['Question', 'Tip', 'Haul', 'Price Check'];
const DEFAULT_IMAGE = 'https://images.unsplash.com/photo-1538485399081-7191377e8241?auto=format&fit=crop&w=480&q=70';

/* ------------------------------------------------------------------ */
/* Helpers                                                            */
/* ------------------------------------------------------------------ */

const $ = (sel, root = document) => root.querySelector(sel);

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readLS(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: keep working in memory */
  }
}

function formatKRW(n) {
  return `₩${Number(n).toLocaleString('en-US')}`;
}

function formatUSD(krw) {
  return `$${(Number(krw) / KRW_PER_USD).toFixed(2)}`;
}

function formatCount(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, '')}k`;
  return String(n);
}

function timeAgo(iso) {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function ageHours(iso) {
  return Math.max(0, (Date.now() - new Date(iso).getTime()) / 3600000);
}

// Editor answers cite a source: show its address as a short link
function linkSources(html) {
  return html.replace(/https:\/\/[^\s<]+/g, (url) => {
    const host = url.slice(8).split(/[/?#]/)[0].replace(/^www\./, '');
    return `<a class="cm-source" href="${url}" target="_blank" rel="nofollow noopener">${host}</a>`;
  });
}

function paragraphs(text) {
  return String(text || '')
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function stripHtml(html) {
  const div = document.createElement('div');
  div.innerHTML = html || '';
  return (div.textContent || '').replace(/\s+/g, ' ').trim();
}

function boardBySlug(slug) {
  return BOARDS.find((b) => b.slug === slug);
}

let toastTimer;
function toast(message) {
  const el = $('#cm-toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

async function copyText(text, okMessage) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
  toast(okMessage);
}

/* ------------------------------------------------------------------ */
/* Store                                                              */
/* ------------------------------------------------------------------ */

const POST_COLS = 'id, is_faq, board_slug, author_name, author_role, author_note, flair, title, body, thumbnail_url, spec_korean_name, spec_romanized, spec_price_krw, spec_local_tip, vote_count, created_at';
const COMMENT_COLS = 'id, post_id, parent_id, author_name, author_role, author_note, body, is_local_answer, vote_count, created_at';

function mapPost(r) {
  return {
    id: r.id,
    board: r.board_slug,
    author: { handle: r.author_name, role: r.author_role || 'member', note: r.author_note || undefined },
    isFaq: Boolean(r.is_faq),
    flair: r.flair,
    title: r.title,
    body: r.body || '',
    thumbnail: r.thumbnail_url || undefined,
    spec: r.spec_korean_name
      ? { koreanName: r.spec_korean_name, romanized: r.spec_romanized || '', priceKRW: r.spec_price_krw, localTip: r.spec_local_tip || '' }
      : undefined,
    votes: r.vote_count || 0,
    createdAt: r.created_at,
  };
}

function mapComment(r) {
  return {
    id: r.id,
    postId: r.post_id,
    parentId: r.parent_id || null,
    author: { handle: r.author_name, role: r.author_role || 'member', note: r.author_note || undefined },
    body: r.body,
    isLocalAnswer: Boolean(r.is_local_answer),
    votes: r.vote_count || 0,
    createdAt: r.created_at,
  };
}

function friendlyError(error) {
  const msg = String(error?.message || '');
  if (/too many/i.test(msg)) return 'Too many actions in a short time. Please wait a moment.';
  if (/not found/i.test(msg)) return 'That post is no longer available.';
  return 'Could not save. Please check your input and try again.';
}

/**
 * Two modes:
 *  - 'db'    : community_posts / community_comments in Supabase (shared by everyone).
 *              Writes go through the community_add_post / community_add_comment /
 *              community_vote functions (scripts/create-community.sql).
 *  - 'local' : fallback when the tables are not there yet — seed data plus
 *              this browser's localStorage, as in Phase 1.
 */
const store = {
  mode: 'local',
  votes: readLS(LS_VOTES, {}),
  userPosts: readLS(LS_POSTS, []),
  userComments: readLS(LS_COMMENTS, []),
  dbPosts: [],
  dbComments: [],
  reports: readLS(LS_REPORTS, {}),

  hasReported(type, id) {
    return Boolean(this.reports[`${type}:${id}`]);
  },
  /** Returns true if the item is now hidden (3+ reports). */
  async report(type, id) {
    if (this.mode === 'db') {
      const data = await sbRpc('community_report', { p_type: type, p_id: id });
      if (data === true) {
        if (type === 'post') this.dbPosts = this.dbPosts.filter((p) => p.id !== id);
        else this.dbComments = this.dbComments.filter((c) => c.id !== id);
      }
    }
    this.reports[`${type}:${id}`] = 1;
    writeLS(LS_REPORTS, this.reports);
  },

  /** Last good DB snapshot from this browser, so repeat visits render instantly. */
  loadCache() {
    const cache = readLS(LS_CACHE, null);
    if (!cache || !Array.isArray(cache.posts)) return false;
    this.dbPosts = cache.posts;
    this.dbComments = cache.comments || [];
    this.mode = 'db';
    this.votes = readLS(LS_VOTES_DB, {});
    return true;
  },

  async load() {
    try {
      const cols = (c) => c.replace(/\s+/g, '');
      const postsPath = (c) => `community_posts?select=${cols(c)}&order=created_at.desc&limit=1000`;
      const [posts, comments] = await Promise.all([
        // is_faq arrives with scripts/community-faq.sql; until that runs, read without it
        sbGet(postsPath(POST_COLS)).catch((err) => {
          if (!/is_faq/.test(err?.message || '')) throw err;
          return sbGet(postsPath(POST_COLS.replace('is_faq, ', '')));
        }),
        sbGet(`community_comments?select=${cols(COMMENT_COLS)}&order=created_at.asc&limit=3000`),
      ]);
      this.dbPosts = (posts || []).map(mapPost);
      this.dbComments = (comments || []).map(mapComment);
      this.mode = 'db';
      this.votes = readLS(LS_VOTES_DB, {});
      writeLS(LS_CACHE, { at: Date.now(), posts: this.dbPosts, comments: this.dbComments });
    } catch (err) {
      console.warn('[Community] Using local mode:', err?.message || err);
      this.mode = 'local';
    }
  },

  posts() {
    return this.mode === 'db' ? this.dbPosts : [...this.userPosts, ...SEED_POSTS];
  },
  post(id) {
    return this.posts().find((p) => p.id === id);
  },
  allComments() {
    return this.mode === 'db' ? this.dbComments : [...SEED_COMMENTS, ...this.userComments];
  },
  comments(postId) {
    return this.allComments().filter((c) => c.postId === postId);
  },
  item(type, id) {
    return type === 'post' ? this.post(id) : this.allComments().find((c) => c.id === id);
  },
  hasVoted(type, id) {
    return Boolean(this.votes[`${type}:${id}`]);
  },
  score(type, item) {
    // In db mode the server count already includes this browser's vote
    return item.votes + (this.mode === 'local' && this.hasVoted(type, item.id) ? 1 : 0);
  },
  saveVotes() {
    writeLS(this.mode === 'db' ? LS_VOTES_DB : LS_VOTES, this.votes);
  },

  /** Toggle this browser's upvote. Returns the new on/off state. */
  async toggleVote(type, id) {
    const key = `${type}:${id}`;
    const on = !this.votes[key];
    if (on) this.votes[key] = 1;
    else delete this.votes[key];
    this.saveVotes();
    if (this.mode !== 'db') return on;

    const item = this.item(type, id);
    if (item) item.votes = Math.max(0, item.votes + (on ? 1 : -1));
    let data;
    let error;
    try {
      data = await sbRpc('community_vote', { p_type: type, p_id: id, p_delta: on ? 1 : -1 });
    } catch (err) {
      error = err;
    }
    if (error) {
      if (on) delete this.votes[key];
      else this.votes[key] = 1;
      this.saveVotes();
      if (item) item.votes = Math.max(0, item.votes + (on ? -1 : 1));
      throw error;
    }
    if (item && typeof data === 'number') item.votes = data;
    return on;
  },

  async addPost(f) {
    if (this.mode === 'db') {
      const data = await sbRpc('community_add_post', {
        p_board: f.board,
        p_author: f.author,
        p_flair: f.flair,
        p_title: f.title,
        p_body: f.body,
        p_thumbnail: f.thumbnail || null,
        p_korean_name: f.spec?.koreanName || null,
        p_price_krw: f.spec?.priceKRW || null,
        p_local_tip: f.spec?.localTip || null,
      });
      const post = mapPost(data);
      post.held = Boolean(data.hidden);
      if (!post.held) this.dbPosts.unshift(post);
      return post;
    }
    const post = {
      id: `u-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      board: f.board,
      author: { handle: f.author, role: 'member' },
      flair: f.flair,
      title: f.title,
      body: f.body,
      thumbnail: f.thumbnail || undefined,
      spec: f.spec,
      votes: 0,
      createdAt: new Date().toISOString(),
    };
    this.userPosts.unshift(post);
    writeLS(LS_POSTS, this.userPosts);
    return post;
  },

  async addComment(f) {
    if (this.mode === 'db') {
      const data = await sbRpc('community_add_comment', {
        p_post: f.postId,
        p_parent: f.parentId,
        p_author: f.author,
        p_body: f.body,
      });
      const comment = mapComment(data);
      comment.held = Boolean(data.hidden);
      if (!comment.held) this.dbComments.push(comment);
      return comment;
    }
    const comment = {
      id: `uc-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      postId: f.postId,
      parentId: f.parentId,
      author: { handle: f.author, role: 'member' },
      body: f.body,
      votes: 0,
      createdAt: new Date().toISOString(),
    };
    this.userComments.push(comment);
    writeLS(LS_COMMENTS, this.userComments);
    return comment;
  },
};

/* Nickname used for posts and comments (no login) */
function getNickname() {
  try { return localStorage.getItem(LS_NAME) || ''; } catch { return ''; }
}
function setNickname(name) {
  try { localStorage.setItem(LS_NAME, name); } catch { /* ignore */ }
}
function validNickname(name) {
  return name.length >= 2 && name.length <= 24;
}

/* ------------------------------------------------------------------ */
/* Editorial (real blog posts from Supabase)                          */
/* ------------------------------------------------------------------ */

const editorial = {
  spotlight: SPOTLIGHT.map((s) => ({ ...s, href: '/#/guides' })),
  ready: false, // false = show skeletons instead of the fallback cards
  guides: null, // null = not loaded yet, [] = none / failed
  loading: false,
};

function blogUrl(post) {
  return post.slug ? `/blog/${post.slug}` : `/post.html?id=${post.id}`;
}

function readMinutes(content) {
  const words = stripHtml(content).split(' ').filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

function excerptOf(content, max = 120) {
  const text = stripHtml(content);
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}…` : text;
}

function tagForCategory(category) {
  const c = String(category || '').toLowerCase();
  if (c.includes('food') || c.includes('eat')) return 'FOOD';
  if (c.includes('culture') || c.includes('pop') || c.includes('drama')) return 'CULTURE';
  return 'GUIDE';
}

function toEditorialCard(post, tag) {
  return {
    tag: tag || tagForCategory(post.category),
    title: post.title,
    excerpt: excerptOf(post.content),
    image: post.image || DEFAULT_IMAGE,
    readMinutes: readMinutes(post.content),
    href: blogUrl(post),
  };
}

/* Plain REST calls to Supabase (PostgREST). Avoids downloading supabase-js
   from esm.sh before anything can render. The publishable key is public by design
   (same as assets/js/supabase-config.js); RLS and the community_* functions
   decide what it may read and write. */
const SB_URL = 'https://dhdjuldbdzbeddsggroh.supabase.co';
const SB_KEY = 'sb_publishable_JnOpnSKDdp-nxt1ADGlRsQ_PTrzphBn';
// koreadecode 테이블·함수는 schema koreadecode 에 있다 (GET 은 Accept-Profile, POST 는 Content-Profile)
const SB_HEADERS = { apikey: SB_KEY, 'Accept-Profile': 'koreadecode', 'Content-Profile': 'koreadecode' };

async function sbGet(path) {
  const res = await fetch(`${SB_URL}/rest/v1/${path}`, { headers: SB_HEADERS });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || `HTTP ${res.status}`);
  return body;
}

async function sbRpc(name, args) {
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { ...SB_HEADERS, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message || `HTTP ${res.status}`);
  return body;
}

const BLOG_COLS = 'id,title,slug,category,image,content,created_at';

async function loadSpotlight() {
  try {
    const results = await Promise.all(SPOTLIGHT.map((s) =>
      sbGet(`posts?select=${BLOG_COLS}&status=eq.published&title=ilike.${encodeURIComponent(s.match.replace(/%/g, '*'))}&order=created_at.desc&limit=1`)
        .catch(() => [])
    ));
    editorial.spotlight = SPOTLIGHT.map((s, i) => {
      const row = results[i]?.[0];
      return row ? { ...s, ...toEditorialCard(row, s.tag) } : { ...s, href: '/#/guides' };
    });
    writeLS(LS_SPOTLIGHT, { at: Date.now(), cards: editorial.spotlight });
  } catch (err) {
    console.warn('[Community] Spotlight fallback:', err);
  }
  editorial.ready = true;
  rerenderEditorial();
}

async function loadGuides() {
  if (editorial.guides || editorial.loading) return;
  editorial.loading = true;
  try {
    const data = await sbGet(`posts?select=${BLOG_COLS}&status=eq.published&order=created_at.desc&limit=12`);
    editorial.guides = (data || []).map((p) => toEditorialCard(p));
  } catch (err) {
    console.warn('[Community] Guides fallback:', err);
    editorial.guides = editorial.spotlight;
  }
  editorial.loading = false;
  rerenderEditorial();
}

function rerenderEditorial() {
  const r = parseRoute();
  if (r.view === 'feed' || r.view === 'guides' || r.view === 'post') render();
}

/* ------------------------------------------------------------------ */
/* Routing                                                            */
/* ------------------------------------------------------------------ */

const ui = {
  query: '',
  collapsed: new Set(),
  replyingTo: null, // comment id with open inline reply box
  ready: false, // true once posts are loaded
  limit: 20, // posts shown in the feed; "More questions" adds another page
  feedKey: '',
};
const PAGE_SIZE = 20;

function parseRoute() {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const params = new URLSearchParams(qs || '');
  const sort = params.get('sort') === 'latest' ? 'latest' : 'trending';
  const parts = path.split('/').filter(Boolean);

  if (parts[0] === 'post' && parts[1]) return { view: 'post', postId: decodeURIComponent(parts[1]), sort };
  if (parts[0] === 'guides') return { view: 'guides', board: 'guides', sort };
  if (parts[0] === 'd' && boardBySlug(parts[1])) return { view: 'feed', board: parts[1], sort };
  return { view: 'feed', board: 'all', sort };
}

// The community is the home page. From any other page, links go back to '/'.
const LINK_BASE = (window.location.pathname === '/' || window.location.pathname === '/index.html') ? '' : '/';

function go(href) {
  if (href.startsWith('#')) window.location.hash = href;
  else window.location.href = href;
}

function boardHash(board, sort = 'trending') {
  const base = board === 'all' ? '#/' : board === 'guides' ? '#/guides' : `#/d/${board}`;
  return LINK_BASE + (sort === 'latest' ? `${base}?sort=latest` : base);
}

function postHash(id) {
  return `${LINK_BASE}#/post/${encodeURIComponent(id)}`;
}

function postShareUrl(id) {
  return `${window.location.origin}/#/post/${encodeURIComponent(id)}`;
}

/* ------------------------------------------------------------------ */
/* Render: shared pieces                                              */
/* ------------------------------------------------------------------ */

function authorBadge(author) {
  if (author.role === 'editor') {
    return `<span class="cm-badge cm-badge-editor">Editor</span><span class="cm-handle">${esc(author.handle)}</span>`;
  }
  if (author.role === 'local') {
    const note = author.note ? ` · ${esc(author.note)}` : '';
    return `<span class="cm-badge cm-badge-local"><i class="ph-bold ph-check"></i> Verified Seoul Local${note}</span><span class="cm-handle">${esc(author.handle)}</span>`;
  }
  return `<span class="cm-handle">${esc(author.handle)}</span>`;
}

// Questions collected from what people often search on Google, posted by the editors
function faqBadge(post) {
  return post.isFaq
    ? '<span class="cm-badge cm-badge-faq" title="A question people often search on Google, posted by Korea Decode. Answers come from Miss Park and readers.">Popular question</span>'
    : '';
}

function specBar(spec, compact = false) {
  if (!spec || !spec.koreanName) return '';
  const price = spec.priceKRW
    ? `<div class="cm-spec-cell">
        <span class="cm-spec-label">Price <em>approx.</em></span>
        <span class="cm-spec-value">${formatKRW(spec.priceKRW)} <span class="cm-spec-usd">≈ ${formatUSD(spec.priceKRW)}</span></span>
      </div>`
    : '';
  const tip = spec.localTip
    ? `<div class="cm-spec-cell cm-spec-tip">
        <span class="cm-spec-label">Local Tip</span>
        <span class="cm-spec-text">${esc(spec.localTip)}</span>
      </div>`
    : '';
  return `
    <div class="cm-spec ${compact ? 'cm-spec-compact' : ''}">
      <div class="cm-spec-cell cm-spec-name">
        <span class="cm-spec-label">한글명</span>
        <span class="cm-spec-ko" lang="ko">${esc(spec.koreanName)}</span>
        ${spec.romanized ? `<span class="cm-spec-rom">${esc(spec.romanized)}</span>` : ''}
        <button type="button" class="cm-copy" data-action="copy-ko" data-text="${esc(spec.koreanName)}" aria-label="Copy Korean name ${esc(spec.koreanName)}">
          <i class="ph ph-copy"></i> Copy
        </button>
      </div>
      ${price}
      ${tip}
    </div>`;
}

function reportButton(type, id) {
  const done = store.hasReported(type, id);
  return `<button type="button" class="cm-action cm-report" data-action="report" data-type="${type}" data-id="${esc(id)}" ${done ? 'disabled' : ''}>
    <i class="ph ph-flag"></i> ${done ? 'Reported' : 'Report'}</button>`;
}

function votePill(type, item, extraClass = '') {
  const active = store.hasVoted(type, item.id);
  return `
    <button type="button" class="cm-vote ${active ? 'active' : ''} ${extraClass}" data-action="vote" data-type="${type}" data-id="${esc(item.id)}" aria-pressed="${active}" aria-label="Upvote">
      <i class="ph-bold ph-arrow-fat-up"></i><span>${formatCount(store.score(type, item))}</span>
    </button>`;
}

function editorialSkeleton() {
  return `
    <div class="cm-ed-card cm-skeleton" aria-hidden="true">
      <div class="cm-ed-img"></div>
      <div class="cm-ed-body"><span class="cm-sk-line w40"></span><span class="cm-sk-line"></span><span class="cm-sk-line w70"></span></div>
    </div>`;
}

function spotlightCards() {
  return editorial.ready
    ? editorial.spotlight.map(editorialCard).join('')
    : SPOTLIGHT.map(editorialSkeleton).join('');
}

function editorialCard(card) {
  return `
    <a class="cm-ed-card" href="${esc(card.href)}">
      <div class="cm-ed-img"><img src="${esc(card.image)}" alt="" loading="lazy"></div>
      <div class="cm-ed-body">
        <span class="cm-tag">${esc(card.tag)}</span>
        <h3>${esc(card.title)}</h3>
        <p>${esc(card.excerpt)}</p>
        <span class="cm-ed-read"><i class="ph ph-clock"></i> ${card.readMinutes} min read</span>
      </div>
    </a>`;
}

/* ------------------------------------------------------------------ */
/* Render: board navigation                                           */
/* ------------------------------------------------------------------ */

function navItems() {
  return [
    { key: 'all', label: 'All', emoji: '🔥' },
    ...BOARDS.map((b) => ({ key: b.slug, label: b.name, emoji: b.emoji, members: b.members, group: b.group })),
    { key: 'guides', label: "Editor's Guides", emoji: '📰', group: 'blog' },
  ];
}

function renderNav(route) {
  const current = route.view === 'post' ? store.post(route.postId)?.board : route.board;
  const items = navItems();

  let lastGroup = null;
  $('#cm-sidebar-list').innerHTML = items.map((it) => {
    let heading = '';
    if (it.group && it.group !== lastGroup) {
      lastGroup = it.group;
      const g = BOARD_GROUPS.find((x) => x.key === it.group);
      heading = `<span class="cm-side-group">${esc(g ? g.label : 'Blog')}</span>`;
    }
    return `${heading}
    <a href="${boardHash(it.key)}" class="cm-side-item ${current === it.key ? 'active' : ''}" ${current === it.key ? 'aria-current="page"' : ''}>
      <span class="cm-side-emoji" aria-hidden="true">${it.emoji}</span>
      <span class="cm-side-label">${esc(it.label)}</span>
      ${it.members ? `<span class="cm-side-members">${formatCount(it.members)}</span>` : ''}
    </a>`;
  }).join('');

  $('#cm-pills').innerHTML = items.map((it) => `
    <a href="${boardHash(it.key)}" class="cm-pill ${current === it.key ? 'active' : ''}" ${current === it.key ? 'aria-current="page"' : ''}>
      <span aria-hidden="true">${it.emoji}</span> ${esc(it.label)}
    </a>`).join('');

  const activePill = $('#cm-pills .cm-pill.active');
  if (activePill) activePill.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}

/* ------------------------------------------------------------------ */
/* Render: feed                                                       */
/* ------------------------------------------------------------------ */

function matchesQuery(post, q) {
  if (!q) return true;
  const board = boardBySlug(post.board);
  const hay = [
    post.title, post.body, post.flair,
    post.spec?.koreanName, post.spec?.romanized, post.spec?.localTip,
    post.board, board?.name,
  ].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((term) => hay.includes(term));
}

function hotScore(post) {
  return store.score('post', post) / Math.pow(ageHours(post.createdAt) + 2, 1.5);
}

// One question per board for the front page: most answered, then most upvoted, then newest
function topQuestions(posts) {
  const rank = (p) => [store.comments(p.id).length, store.score('post', p), new Date(p.createdAt).getTime()];
  const better = (a, b) => {
    const [x, y] = [rank(a), rank(b)];
    const i = x.findIndex((v, k) => v !== y[k]);
    return i >= 0 && x[i] > y[i];
  };
  return BOARDS.map((board) => {
    const top = posts.filter((p) => p.board === board.slug).reduce((best, p) => (!best || better(p, best) ? p : best), null);
    return top && { board, post: top };
  }).filter(Boolean);
}

function topSection(posts) {
  const rows = topQuestions(posts);
  if (!rows.length) return '';
  return `
    <section class="cm-top" aria-labelledby="cm-top-title">
      <div class="cm-section-head"><h2 id="cm-top-title" class="cm-eyebrow">Top question in each board</h2></div>
      <div class="cm-top-grid">${rows.map(({ board, post }) => {
    const count = store.comments(post.id).length;
    return `
        <article class="cm-top-item" data-action="open-post" data-id="${esc(post.id)}">
          <div class="cm-top-head">
            <a class="cm-top-board" href="${boardHash(board.slug)}">${board.emoji} ${esc(board.name)}</a>
            <span class="cm-top-count"><i class="ph ph-chat-circle" aria-hidden="true"></i> ${count}<span class="sr-only"> comments</span></span>
          </div>
          <h3><a href="${postHash(post.id)}">${esc(post.title)}</a></h3>
        </article>`;
  }).join('')}
      </div>
    </section>`;
}

function postCard(post) {
  const board = boardBySlug(post.board);
  const count = store.comments(post.id).length;
  const excerpt = String(post.body || '').split(/\n{2,}/)[0];
  return `
    <article class="cm-card" data-action="open-post" data-id="${esc(post.id)}">
      <div class="cm-card-main">
        <div class="cm-meta">
          <a class="cm-board-pill" href="${boardHash(post.board)}">${board ? `${board.emoji} ${esc(board.name)}` : esc(post.board)}</a>
          ${authorBadge(post.author)}${faqBadge(post)}
          <span class="cm-dot" aria-hidden="true">·</span>
          <time datetime="${esc(post.createdAt)}">${timeAgo(post.createdAt)}</time>
        </div>
        ${post.flair ? `<span class="cm-flair cm-flair-${esc(post.flair.toLowerCase().replace(/\s+/g, '-'))}">${esc(post.flair)}</span>` : ''}
        <h3 class="cm-card-title"><a href="${postHash(post.id)}">${esc(post.title)}</a></h3>
        ${excerpt ? `<p class="cm-card-excerpt">${esc(excerpt)}</p>` : ''}
      </div>
      ${post.thumbnail ? `<div class="cm-card-thumb"><img src="${esc(post.thumbnail)}" alt="" loading="lazy"></div>` : ''}
      <div class="cm-card-spec">${specBar(post.spec, true)}</div>
      <div class="cm-actions">
        ${votePill('post', post)}
        <a class="cm-action" href="${postHash(post.id)}"><i class="ph ph-chat-circle"></i> ${count} ${count === 1 ? 'comment' : 'comments'}</a>
        <button type="button" class="cm-action" data-action="share" data-id="${esc(post.id)}"><i class="ph ph-share-network"></i> Share</button>
      </div>
    </article>`;
}

function renderFeed(route) {
  const q = ui.query.trim();
  let posts = store.posts();
  if (route.board !== 'all') posts = posts.filter((p) => p.board === route.board);
  posts = posts.filter((p) => matchesQuery(p, q));
  posts.sort(route.sort === 'latest'
    ? (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    : (a, b) => hotScore(b) - hotScore(a));

  const board = boardBySlug(route.board);
  const heading = board
    ? `<section class="cm-board-head">
        <span class="cm-board-emoji" aria-hidden="true">${board.emoji}</span>
        <div>
          <h1>${esc(board.name)}</h1>
          <p>${esc(board.description)}</p>
          ${board.members ? `<span class="cm-board-members">${board.members.toLocaleString('en-US')} members</span>` : ''}
        </div>
      </section>`
    : `<section class="cm-board-head cm-board-head-all">
        <div>
          <span class="cm-eyebrow">KoreaDecode Community</span>
          <h1>Ask Seoul. <span class="accent">Locals answer.</span></h1>
          <p>Practical questions from people visiting and living in Korea, answered by verified Seoul locals and our editors.</p>
        </div>
      </section>`;

  const home = route.board === 'all' && !q;
  const top = home ? topSection(store.posts()) : '';
  const feedKey = `${route.board}|${route.sort}|${q}`;
  if (feedKey !== ui.feedKey) {
    ui.feedKey = feedKey;
    ui.limit = PAGE_SIZE;
  }

  const spotlight = home
    ? `<section class="cm-spotlight" aria-labelledby="cm-spot-title">
        <div class="cm-section-head">
          <h2 id="cm-spot-title" class="cm-eyebrow">Editor's Decode</h2>
          <a href="#/guides" class="cm-more">All guides <i class="ph ph-arrow-right"></i></a>
        </div>
        <div class="cm-spot-grid">${spotlightCards()}</div>
      </section>`
    : '';

  const tabs = `
    <div class="cm-tabs" role="tablist" aria-label="Sort posts">
      <a role="tab" href="${boardHash(route.board, 'trending')}" class="cm-tab ${route.sort === 'trending' ? 'active' : ''}" aria-selected="${route.sort === 'trending'}"><i class="ph ph-trend-up"></i> Trending</a>
      <a role="tab" href="${boardHash(route.board, 'latest')}" class="cm-tab ${route.sort === 'latest' ? 'active' : ''}" aria-selected="${route.sort === 'latest'}"><i class="ph ph-clock"></i> Latest</a>
      ${q ? `<span class="cm-results">${posts.length} result${posts.length === 1 ? '' : 's'} for “${esc(q)}”</span>` : ''}
    </div>`;

  let list;
  if (posts.length) {
    list = posts.slice(0, ui.limit).map(postCard).join('');
    if (posts.length > ui.limit) list += '<button type="button" class="cm-more-btn" data-action="more-posts">More questions</button>';
  } else if (q) {
    list = `<div class="cm-empty"><p>No posts match “${esc(q)}”.</p><button type="button" class="cm-btn-ask" data-action="open-create">+ Ask it yourself</button></div>`;
  } else {
    list = `<div class="cm-empty">
        <span class="cm-empty-emoji" aria-hidden="true">${board?.emoji || '💬'}</span>
        <p>No posts here yet.</p>
        <button type="button" class="cm-btn-ask" data-action="open-create" data-board="${esc(route.board)}">Ask the first question</button>
      </div>`;
  }

  $('#cm-view').innerHTML = `${heading}${top}<section class="cm-feed" aria-label="Posts">${tabs}<div class="cm-list">${list}</div></section>${spotlight}`;
}

function renderGuides() {
  if (!editorial.guides) loadGuides();
  const cards = editorial.guides
    ? editorial.guides.map(editorialCard).join('')
    : '<div class="cm-empty"><div class="spinner"></div></div>';
  $('#cm-view').innerHTML = `
    <section class="cm-board-head">
      <span class="cm-board-emoji" aria-hidden="true">📰</span>
      <div>
        <h1>Editor's Guides</h1>
        <p>Long-form Korea guides written in Seoul by Miss Park — real prices, real addresses.</p>
      </div>
    </section>
    <div class="cm-guides-grid">${cards}</div>`;
}

/* ------------------------------------------------------------------ */
/* Render: post detail + comments                                     */
/* ------------------------------------------------------------------ */

function buildTree(comments) {
  const byParent = new Map();
  comments.forEach((c) => {
    const key = c.parentId || 'root';
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(c);
  });
  const sortLevel = (list) => list.sort((a, b) =>
    (Number(Boolean(b.isLocalAnswer)) - Number(Boolean(a.isLocalAnswer)))
    || (store.score('comment', b) - store.score('comment', a)));
  const attach = (parentKey) => sortLevel(byParent.get(parentKey) || [])
    .map((c) => ({ ...c, children: attach(c.id) }));
  return attach('root');
}

function countDescendants(node) {
  return node.children.reduce((n, c) => n + 1 + countDescendants(c), 0);
}

function replyForm(parentId) {
  return `
    <form class="cm-reply-form cm-reply-inline" data-parent="${esc(parentId)}">
      <label class="sr-only" for="cm-reply-${esc(parentId)}">Reply</label>
      <textarea id="cm-reply-${esc(parentId)}" name="body" rows="3" placeholder="Write a reply..." required></textarea>
      <label class="sr-only" for="cm-nick-${esc(parentId)}">Nickname</label>
      <input type="text" class="cm-nick" id="cm-nick-${esc(parentId)}" name="nickname" minlength="2" maxlength="24" placeholder="Nickname" value="${esc(getNickname())}" required autocomplete="nickname">
      <div class="cm-reply-actions">
        <button type="button" class="cm-action" data-action="cancel-reply">Cancel</button>
        <button type="submit" class="cm-btn-primary">Reply</button>
      </div>
    </form>`;
}

function commentNode(node, depth = 0) {
  const collapsed = ui.collapsed.has(node.id);
  const hidden = countDescendants(node);
  return `
    <div class="cm-comment ${node.isLocalAnswer ? 'cm-comment-local' : ''} ${collapsed ? 'collapsed' : ''}" id="comment-${esc(node.id)}" data-depth="${depth}">
      <div class="cm-comment-head">
        <button type="button" class="cm-collapse" data-action="toggle-collapse" data-id="${esc(node.id)}" aria-expanded="${!collapsed}" aria-label="${collapsed ? 'Expand' : 'Collapse'} comment">
          <i class="ph-bold ${collapsed ? 'ph-plus' : 'ph-minus'}"></i>
        </button>
        ${authorBadge(node.author)}
        ${node.isLocalAnswer ? '<span class="cm-local-tag">✓ Local Answer</span>' : ''}
        <span class="cm-dot" aria-hidden="true">·</span>
        <time datetime="${esc(node.createdAt)}">${timeAgo(node.createdAt)}</time>
        ${collapsed && hidden ? `<span class="cm-hidden-count">+${hidden} more</span>` : ''}
      </div>
      ${collapsed ? '' : `
        <div class="cm-comment-body">${node.author.role === 'editor' ? linkSources(paragraphs(node.body)) : paragraphs(node.body)}</div>
        <div class="cm-comment-actions">
          ${votePill('comment', node, 'cm-vote-sm')}
          <button type="button" class="cm-action" data-action="reply" data-id="${esc(node.id)}"><i class="ph ph-arrow-bend-up-left"></i> Reply</button>
          ${reportButton('comment', node.id)}
        </div>
        ${ui.replyingTo === node.id ? replyForm(node.id) : ''}
        ${node.children.length ? `<div class="cm-children">${node.children.map((c) => commentNode(c, depth + 1)).join('')}</div>` : ''}
      `}
    </div>`;
}

function relatedGuide(boardSlug) {
  const key = BOARD_RELATED_GUIDE[boardSlug] || 'myeongdong';
  return editorial.spotlight.find((s) => s.key === key) || editorial.spotlight[0];
}

function renderPost(route) {
  const post = store.post(route.postId);
  if (!post) {
    $('#cm-view').innerHTML = `<div class="cm-empty"><p>This post could not be found.</p><a class="cm-btn-ask" href="#/">Back to Community</a></div>`;
    document.title = 'Community | Korea Decode';
    return;
  }
  const board = boardBySlug(post.board);
  const comments = store.comments(post.id);
  const tree = buildTree(comments);
  const guide = editorial.ready ? relatedGuide(post.board) : null;
  document.title = `${post.title} | Korea Decode Community`;

  $('#cm-view').innerHTML = `
    <div class="cm-detail">
      <div class="cm-detail-main">
        <a class="cm-back" href="${boardHash(post.board)}"><i class="ph ph-arrow-left"></i> Back to ${esc(board?.name || 'Community')}</a>
        <article class="cm-post">
          <div class="cm-meta">
            <a class="cm-board-pill" href="${boardHash(post.board)}">${board ? `${board.emoji} ${esc(board.name)}` : esc(post.board)}</a>
            ${authorBadge(post.author)}${faqBadge(post)}
            <span class="cm-dot" aria-hidden="true">·</span>
            <time datetime="${esc(post.createdAt)}">${timeAgo(post.createdAt)}</time>
          </div>
          ${post.flair ? `<span class="cm-flair cm-flair-${esc(post.flair.toLowerCase().replace(/\s+/g, '-'))}">${esc(post.flair)}</span>` : ''}
          <h1 class="cm-post-title">${esc(post.title)}</h1>
          ${post.thumbnail ? `<div class="cm-post-hero"><img src="${esc(post.thumbnail.replace('w=480', 'w=1200'))}" alt=""></div>` : ''}
          <div class="cm-post-body">${paragraphs(post.body)}</div>
          ${specBar(post.spec)}
          <div class="cm-actions">
            ${votePill('post', post)}
            <span class="cm-action cm-action-static"><i class="ph ph-chat-circle"></i> ${comments.length} ${comments.length === 1 ? 'comment' : 'comments'}</span>
            <button type="button" class="cm-action" data-action="share" data-id="${esc(post.id)}"><i class="ph ph-share-network"></i> Share</button>
            ${reportButton('post', post.id)}
          </div>
        </article>

        <form class="cm-reply-form" data-parent="">
          <label class="sr-only" for="cm-reply-root">Add a comment</label>
          <textarea id="cm-reply-root" name="body" rows="3" placeholder="Know the answer? Share what locals do..." required></textarea>
          <label class="sr-only" for="cm-nick-root">Nickname</label>
          <input type="text" class="cm-nick" id="cm-nick-root" name="nickname" minlength="2" maxlength="24" placeholder="Nickname" value="${esc(getNickname())}" required autocomplete="nickname">
          <div class="cm-reply-actions"><button type="submit" class="cm-btn-primary">Comment</button></div>
        </form>

        <section class="cm-comments" aria-label="Comments">
          ${tree.length ? tree.map((n) => commentNode(n)).join('') : '<div class="cm-empty cm-empty-sm"><p>No answers yet — be the first local to help.</p></div>'}
        </section>
      </div>

      <aside class="cm-detail-side">
        ${board ? `
        <div class="cm-side-card">
          <span class="cm-eyebrow">About ${esc(board.name)}</span>
          <div class="cm-side-card-head"><span class="cm-board-emoji" aria-hidden="true">${board.emoji}</span><strong>${esc(board.name)}</strong></div>
          <p>${esc(board.description)}</p>
          ${board.members ? `<span class="cm-board-members">${board.members.toLocaleString('en-US')} members</span>` : ''}
          <button type="button" class="cm-btn-ask cm-btn-block" data-action="open-create" data-board="${esc(board.slug)}">+ Ask in ${esc(board.name)}</button>
        </div>` : ''}
        ${guide ? `
        <div class="cm-side-card cm-side-guide">
          <span class="cm-eyebrow">Related Editor's Guide</span>
          ${editorialCard(guide)}
        </div>` : ''}
      </aside>
    </div>`;
}

/* ------------------------------------------------------------------ */
/* Main render                                                        */
/* ------------------------------------------------------------------ */

let lastRouteKey = '';

/* The Viator banner for post pages is created in index.html while the page
   loads (banners.js only renders banners that exist at that point). It waits
   in #cm-ad-park and is moved into the post's right column when one is open. */
function parkPostAd() {
  const ad = document.getElementById('cm-ad-post');
  const park = document.getElementById('cm-ad-park');
  if (ad && park && ad.parentElement !== park) park.appendChild(ad);
}

function placePostAd() {
  const ad = document.getElementById('cm-ad-post');
  const side = $('#cm-view .cm-detail-side');
  if (ad && side && window.matchMedia('(min-width: 1024px)').matches) side.appendChild(ad);
}

function render() {
  if (!ui.ready) return;
  const route = parseRoute();
  parkPostAd();
  renderNav(route);
  if (route.view !== 'post') document.title = 'Community — Ask Seoul Locals | Korea Decode';
  if (route.view === 'post') {
    renderPost(route);
    placePostAd();
  } else if (route.view === 'guides') renderGuides();
  else renderFeed(route);

  const key = `${route.view}:${route.postId || route.board}`;
  if (key !== lastRouteKey) {
    if (lastRouteKey) window.scrollTo({ top: 0 });
    lastRouteKey = key;
    ui.replyingTo = null;
  }
}

/* ------------------------------------------------------------------ */
/* Create modal                                                       */
/* ------------------------------------------------------------------ */

let lastFocus = null;

function openCreate(boardSlug) {
  const modal = $('#cm-modal');
  const form = $('#cm-create-form');
  form.reset();
  form.querySelectorAll('.cm-field-error').forEach((el) => { el.textContent = ''; });
  const route = parseRoute();
  const current = route.view === 'post' ? store.post(route.postId)?.board : route.board;
  const selected = boardBySlug(boardSlug) ? boardSlug : boardBySlug(current) ? current : BOARDS[0].slug;
  form.board.value = selected;
  form.nickname.value = getNickname();
  setSpecOpen(false);
  updateCreateUI();

  lastFocus = document.activeElement;
  modal.hidden = false;
  document.body.classList.add('cm-modal-open');
  requestAnimationFrame(() => form.board.focus());
}

function closeCreate() {
  const modal = $('#cm-modal');
  if (modal.hidden) return;
  modal.hidden = true;
  document.body.classList.remove('cm-modal-open');
  if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
}

function setSpecOpen(open) {
  const toggle = $('#cm-spec-toggle');
  toggle.setAttribute('aria-checked', String(open));
  $('#cm-spec-fields').hidden = !open;
}

function updateCreateUI() {
  const form = $('#cm-create-form');
  const board = boardBySlug(form.board.value);
  $('#cm-submit').textContent = `Post to ${board ? board.name : 'd/'}`;
  const krw = Number(form.priceKRW.value);
  $('#cm-usd').textContent = krw > 0 ? `≈ ${formatUSD(krw)} (approx.)` : '';
}

function trapFocus(e) {
  const panel = $('#cm-modal .cm-modal-panel');
  const focusables = [...panel.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
    .filter((el) => !el.disabled && el.offsetParent !== null);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}

function fieldError(name, message) {
  const el = $(`#cm-create-form [data-error-for="${name}"]`);
  if (el) el.textContent = message;
}

async function submitCreate(e) {
  e.preventDefault();
  const form = e.target;
  form.querySelectorAll('.cm-field-error').forEach((el) => { el.textContent = ''; });

  const boardSlug = form.board.value;
  const nickname = form.nickname.value.trim();
  const flair = form.flair.value || 'Question';
  const title = form.title.value.trim();
  const body = form.body.value.trim();
  const image = form.image.value.trim();
  const specOn = $('#cm-spec-toggle').getAttribute('aria-checked') === 'true';
  const koreanName = form.koreanName.value.trim();
  const priceKRW = Math.round(Number(form.priceKRW.value));
  const localTip = form.localTip.value.trim();

  let firstInvalid = null;
  const fail = (name, msg) => {
    fieldError(name, msg);
    if (!firstInvalid) firstInvalid = form[name];
  };

  if (!boardBySlug(boardSlug)) fail('board', 'Pick a board.');
  if (!validNickname(nickname)) fail('nickname', 'Nickname needs 2–24 characters.');
  if (title.length < 6) fail('title', 'Title needs at least 6 characters.');
  if (image && !/^https:\/\/\S+$/i.test(image)) fail('image', 'Use a full image URL starting with https://');
  if (specOn) {
    if (!koreanName) fail('koreanName', 'Add the Korean name (한글명).');
    if (!(priceKRW > 0)) fail('priceKRW', 'Add a price in KRW.');
  }
  if (firstInvalid) {
    firstInvalid.focus();
    return;
  }

  // Honeypot: real people never see this field; bots fill it. Pretend it worked.
  if (form.website.value) {
    closeCreate();
    return;
  }

  const submit = $('#cm-submit');
  submit.disabled = true;
  let created;
  try {
    created = await store.addPost({
      board: boardSlug,
      author: nickname,
      flair: FLAIRS.includes(flair) ? flair : 'Question',
      title,
      body,
      thumbnail: image || undefined,
      spec: specOn ? { koreanName, romanized: '', priceKRW, localTip } : undefined,
    });
  } catch (err) {
    fieldError('form', friendlyError(err));
    return;
  } finally {
    submit.disabled = false;
  }
  setNickname(nickname);
  if (created.held) {
    closeCreate();
    toast('Thanks! Your post is waiting for a quick review.');
    return;
  }
  ui.query = '';
  $('#cm-search').value = '';
  closeCreate();

  const target = boardHash(boardSlug, 'latest');
  if (window.location.hash === target) render();
  else window.location.hash = target;
  toast(`Posted to ${boardBySlug(boardSlug).name}`);
}

/* ------------------------------------------------------------------ */
/* Events                                                             */
/* ------------------------------------------------------------------ */

function onClick(e) {
  const actionEl = e.target.closest('[data-action]');
  if (!actionEl) return;
  const action = actionEl.dataset.action;

  // A card opens its post unless the click landed on a link or button inside it
  if (action === 'open-post') {
    if (e.target.closest('a, button, textarea, input')) return;
    if (window.getSelection()?.toString()) return;
    go(postHash(actionEl.dataset.id));
    return;
  }

  switch (action) {
    case 'more-posts':
      ui.limit += PAGE_SIZE;
      render();
      break;
    case 'vote': {
      const { type, id } = actionEl.dataset;
      const paint = () => {
        const on = store.hasVoted(type, id);
        actionEl.classList.toggle('active', on);
        actionEl.setAttribute('aria-pressed', String(on));
        const item = store.item(type, id);
        if (item) actionEl.querySelector('span').textContent = formatCount(store.score(type, item));
      };
      const pending = store.toggleVote(type, id);
      paint();
      actionEl.disabled = true;
      pending
        .catch((err) => toast(friendlyError(err)))
        .finally(() => { actionEl.disabled = false; paint(); });
      break;
    }
    case 'report': {
      const { type, id } = actionEl.dataset;
      if (!window.confirm(`Report this ${type} as spam or abuse?`)) break;
      actionEl.disabled = true;
      store.report(type, id)
        .then(() => { toast('Reported. Thanks for keeping the board clean.'); render(); })
        .catch((err) => { actionEl.disabled = false; toast(friendlyError(err)); });
      break;
    }
    case 'copy-ko':
      copyText(actionEl.dataset.text, `Copied ${actionEl.dataset.text} — show it at the counter`);
      break;
    case 'share':
      copyText(postShareUrl(actionEl.dataset.id), 'Link copied');
      break;
    case 'open-create':
      openCreate(actionEl.dataset.board);
      break;
    case 'close-create':
      closeCreate();
      break;
    case 'toggle-collapse': {
      const id = actionEl.dataset.id;
      if (ui.collapsed.has(id)) ui.collapsed.delete(id);
      else ui.collapsed.add(id);
      render();
      $(`#comment-${CSS.escape(id)} .cm-collapse`)?.focus();
      break;
    }
    case 'reply':
      ui.replyingTo = actionEl.dataset.id;
      render();
      $(`#cm-reply-${CSS.escape(ui.replyingTo)}`)?.focus();
      break;
    case 'cancel-reply': {
      const id = ui.replyingTo;
      ui.replyingTo = null;
      render();
      if (id) $(`#comment-${CSS.escape(id)} [data-action="reply"]`)?.focus();
      break;
    }
    case 'flair': {
      const form = $('#cm-create-form');
      form.flair.value = actionEl.dataset.value;
      form.querySelectorAll('.cm-chip').forEach((chip) => {
        const on = chip === actionEl;
        chip.classList.toggle('active', on);
        chip.setAttribute('aria-checked', String(on));
      });
      break;
    }
    case 'toggle-spec':
      setSpecOpen(actionEl.getAttribute('aria-checked') !== 'true');
      break;
    default:
      break;
  }
}

async function onSubmit(e) {
  const form = e.target;
  if (form.id === 'cm-create-form') {
    submitCreate(e);
    return;
  }
  if (!form.classList.contains('cm-reply-form')) return;
  e.preventDefault();
  const route = parseRoute();
  const body = form.body.value.trim();
  const nickname = form.nickname.value.trim();
  if (route.view !== 'post') return;
  if (!validNickname(nickname)) {
    toast('Nickname needs 2–24 characters.');
    form.nickname.focus();
    return;
  }
  if (!body) {
    form.body.focus();
    return;
  }
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  let comment;
  try {
    comment = await store.addComment({
      postId: route.postId,
      parentId: form.dataset.parent || null,
      author: nickname,
      body,
    });
  } catch (err) {
    button.disabled = false;
    toast(friendlyError(err));
    return;
  }
  setNickname(nickname);
  if (comment.held) {
    form.body.value = '';
    button.disabled = false;
    toast('Thanks! Your comment is waiting for a quick review.');
    return;
  }
  if (comment.parentId) ui.collapsed.delete(comment.parentId);
  ui.replyingTo = null;
  render();
  document.getElementById(`comment-${comment.id}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  toast('Comment posted');
}

function onKeydown(e) {
  const modal = $('#cm-modal');
  if (modal.hidden) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    closeCreate();
  } else if (e.key === 'Tab') {
    trapFocus(e);
  }
}

/* ------------------------------------------------------------------ */
/* Init                                                               */
/* ------------------------------------------------------------------ */

function fillCreateForm() {
  const form = $('#cm-create-form');
  form.board.innerHTML = BOARD_GROUPS.map((g) => `
    <optgroup label="${esc(g.label)}">
      ${BOARDS.filter((b) => b.group === g.key).map((b) => `<option value="${b.slug}">${b.emoji} ${esc(b.name)}</option>`).join('')}
    </optgroup>`).join('');
  $('#cm-flair-chips').innerHTML = FLAIRS.map((f, i) => `
    <button type="button" class="cm-chip ${i === 0 ? 'active' : ''}" role="radio" aria-checked="${i === 0}" data-action="flair" data-value="${f}">${f}</button>`).join('');
  form.addEventListener('reset', () => {
    requestAnimationFrame(() => {
      form.flair.value = FLAIRS[0];
      form.querySelectorAll('.cm-chip').forEach((chip, i) => {
        chip.classList.toggle('active', i === 0);
        chip.setAttribute('aria-checked', String(i === 0));
      });
      updateCreateUI();
    });
  });
  form.addEventListener('input', updateCreateUI);
  form.addEventListener('change', updateCreateUI);
}

/** Links from the home page: #/?q=<search> and #/?ask=1 (run on load and on hash changes) */
function consumeHashParams() {
  const [hashPath, hashQs] = window.location.hash.replace(/^#/, '').split('?');
  const params = new URLSearchParams(hashQs || '');
  const q = params.get('q');
  const ask = params.get('ask') === '1';
  if (q || ask) {
    params.delete('q');
    params.delete('ask');
    const rest = params.toString();
    history.replaceState(null, '', `#${hashPath || '/'}${rest ? `?${rest}` : ''}`);
  }
  if (q) {
    ui.query = q;
    const search = $('#cm-search');
    if (search) search.value = q;
  }
  render();
  if (ask) openCreate();
}

export async function initCommunity() {
  if (!$('#cm-view')) return;
  if (!ui.ready) {
    $('#cm-view').innerHTML = `<div class="cm-list" aria-busy="true">${'<div class="cm-card cm-skeleton" aria-hidden="true"><div class="cm-card-main"><span class="cm-sk-line w40"></span><span class="cm-sk-line"></span><span class="cm-sk-line w70"></span></div></div>'.repeat(3)}</div>`;
  }

  fillCreateForm();

  const search = $('#cm-search');
  let searchTimer;
  search.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      ui.query = search.value;
      // Search always covers every board, so jump to All when a query starts
      const route = parseRoute();
      const target = boardHash('all', route.sort);
      if (ui.query.trim() && (route.view !== 'feed' || route.board !== 'all')) window.location.hash = target;
      else render();
    }, 120);
  });
  $('#cm-search-form').addEventListener('submit', (e) => e.preventDefault());

  document.addEventListener('click', onClick);
  document.addEventListener('submit', onSubmit);
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('hashchange', () => (ui.ready ? consumeHashParams() : null));

  // Instant first paint from this browser's last snapshot, then refresh
  const spot = readLS(LS_SPOTLIGHT, null);
  if (spot && Array.isArray(spot.cards) && Date.now() - spot.at < 24 * 3600 * 1000) {
    editorial.spotlight = spot.cards;
    editorial.ready = true;
  }
  if (store.loadCache()) {
    ui.ready = true;
    consumeHashParams();
  }
  const snapshot = () => JSON.stringify([store.mode, store.dbPosts, store.dbComments]);
  const before = ui.ready ? snapshot() : null;
  loadSpotlight();
  await store.load();
  if (before && before === snapshot()) return; // nothing new: keep what's on screen
  ui.ready = true;
  consumeHashParams();
}

// Exposed for console debugging / Phase 2 migration checks
export const _internals = { store, AUTHORS, hotScore, buildTree };
