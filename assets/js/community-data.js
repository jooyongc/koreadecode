/**
 * Korea Decode — Community seed data (Phase 1)
 *
 * Static boards, authors, posts and comments. Votes and user-created posts
 * live in localStorage (see community.js). Phase 2 moves this to Supabase
 * (schema: scripts/create-community.sql).
 */

const hoursAgo = (n) => new Date(Date.now() - n * 3600 * 1000).toISOString();
const img = (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=480&q=70`;

/** Fixed rate used for the "≈ $" price hint. Labelled approx. in the UI. */
export const KRW_PER_USD = 1335;

/** Board groups, in display order (select optgroups + sidebar headings). */
export const BOARD_GROUPS = [
  { key: 'shop', label: 'Shopping & Beauty' },
  { key: 'move', label: 'Plan & Get Around' },
  { key: 'place', label: 'Places' },
  { key: 'live', label: 'Living in Korea' },
  { key: 'culture', label: 'K-Culture' },
];

// members: only for the original seed boards; new boards show no count
export const BOARDS = [
  // Shopping & Beauty
  { slug: 'daiso', group: 'shop', name: 'd/daiso', emoji: '🛒', members: 18400,
    description: '₩1,000–₩5,000 finds, hotel-room hacks and what to skip at Daiso.' },
  { slug: 'oliveyoung', group: 'shop', name: 'd/oliveyoung', emoji: '🧴', members: 32100,
    description: 'Hauls, dupes, tax-refund tips and what locals actually repurchase.' },
  { slug: 'skinclinic', group: 'shop', name: 'd/skinclinic', emoji: '✨',
    description: 'Dermatology and skin clinics: what to book, fair prices, English-friendly clinics and aftercare.' },
  // Plan & Get Around
  { slug: 'firsttrip', group: 'move', name: 'd/firsttrip', emoji: '🧳',
    description: 'First trip to Korea: K-ETA and visas, when to go, budget, safety and itineraries.' },
  { slug: 'ktx', group: 'move', name: 'd/ktx', emoji: '🚄',
    description: 'KTX & SRT: booking on Korail, Korail Pass, which station, seats and luggage.' },
  { slug: 'subway', group: 'move', name: 'd/subway', emoji: '🚇',
    description: 'Subway, buses, T-money, airport rail and late-night taxis (Kakao T).' },
  { slug: 'stay', group: 'move', name: 'd/stay', emoji: '🛏️',
    description: 'Where to stay: neighborhoods, hanok stays, hostels, motels and hotel check-in questions.' },
  // Places
  { slug: 'myeongdong', group: 'place', name: 'd/myeongdong', emoji: '🏮', members: 15200,
    description: 'Street food prices, money exchange and not getting overcharged.' },
  { slug: 'busan', group: 'place', name: 'd/busan', emoji: '🌊',
    description: 'Haeundae, Gamcheon, seafood markets, day trips and getting there from Seoul.' },
  { slug: 'jeju', group: 'place', name: 'd/jeju', emoji: '🍊',
    description: 'Flights, car rental vs bus, Hallasan, beaches and where to stay on the island.' },
  { slug: 'jeonju', group: 'place', name: 'd/jeonju', emoji: '🏯',
    description: 'Hanok Village, bibimbap at the source, hanbok rental and a weekend from Seoul.' },
  { slug: 'daytrips', group: 'place', name: 'd/daytrips', emoji: '🚌',
    description: 'Day trips from Seoul and Busan: Suwon, Sokcho, Gangneung, Gyeongju and how to get there.' },
  // Living in Korea
  { slug: 'pharmacy', group: 'live', name: 'd/pharmacy', emoji: '💊', members: 12900,
    description: 'Korean names for common meds, what to say at the 약국, and when to see a doctor.' },
  { slug: 'money', group: 'live', name: 'd/money', emoji: '💳',
    description: 'Exchange rates, foreign cards, WOWPASS, ATMs and tax refunds.' },
  { slug: 'esim', group: 'live', name: 'd/esim', emoji: '📱',
    description: 'eSIM and SIM cards, plus the apps you need: Naver Map, Kakao T, Papago, Baemin.' },
  { slug: 'livingalone', group: 'live', name: 'd/livingalone', emoji: '🏠', members: 9800,
    description: 'Trash rules, 원룸 life, utilities and daily admin for long stays.' },
  { slug: 'studyinkorea', group: 'live', name: 'd/studyinkorea', emoji: '🎓', members: 6300,
    description: 'Language schools, D-2/D-4 visas, dorms and campus life.' },
  { slug: 'work', group: 'live', name: 'd/work', emoji: '💼',
    description: 'Work visas, teaching English, working holiday, digital nomads and paperwork.' },
  // K-Culture
  { slug: 'food', group: 'culture', name: 'd/food', emoji: '🍜',
    description: 'What to eat, how to order, Korean BBQ, street food, cafes and dietary needs.' },
  { slug: 'kdrama', group: 'culture', name: 'd/kdrama', emoji: '🎬',
    description: 'What to watch, filming locations and the things you only see in dramas.' },
  { slug: 'kpop', group: 'culture', name: 'd/kpop', emoji: '🎤',
    description: 'Concert ticketing, fan cafés, album shops, pop-ups and filming spots.' },
];

/** Which editorial guide to suggest next to a board's posts. */
export const BOARD_RELATED_GUIDE = {
  firsttrip: 'myeongdong',
  ktx: 'jeonju',
  jeonju: 'jeonju',
  busan: 'jeonju',
  jeju: 'jeonju',
  kpop: 'bts',
  kdrama: 'bts',
  food: 'myeongdong',
  stay: 'myeongdong',
  daytrips: 'jeonju',
  work: 'jeonju',
  daiso: 'myeongdong',
  oliveyoung: 'myeongdong',
  pharmacy: 'myeongdong',
  myeongdong: 'myeongdong',
  livingalone: 'jeonju',
  studyinkorea: 'bts',
};

export const AUTHORS = {
  misspark: { handle: 'MissPark', role: 'editor' },
  jiwon: { handle: 'jiwon_mapo', role: 'local' },
  pharmacistKim: { handle: 'yaksa_kim', role: 'local', note: 'Pharmacist' },
  minho: { handle: 'minho.seongsu', role: 'local' },
  sarah: { handle: 'sarah_in_seoul', role: 'member' },
  tomas: { handle: 'tomas.travels', role: 'member' },
  aiko: { handle: 'aiko_nyc', role: 'member' },
  dev: { handle: 'dev_on_d4', role: 'member' },
  lena: { handle: 'lena.k', role: 'member' },
};

/**
 * Editor's Decode spotlight. `match` is used to find the real blog post in
 * Supabase (title ILIKE); the rest is the fallback if the query fails.
 */
export const SPOTLIGHT = [
  {
    key: 'jeonju',
    match: '%Jeonju%',
    tag: 'GUIDE',
    title: 'Jeonju Travel Guide',
    excerpt: 'Hanok village, bibimbap at the source and the slow side of Korea — a weekend plan from Seoul.',
    image: img('photo-1538485399081-7191377e8241'),
    readMinutes: 7,
  },
  {
    key: 'bts',
    match: '%BTS%Gwanghwamun%',
    tag: 'CULTURE',
    title: 'BTS Live at Gwanghwamun',
    excerpt: 'What happened in the square, how to get there and where fans gathered afterwards.',
    image: img('photo-1517154421773-0529f29ea451'),
    readMinutes: 5,
  },
  {
    key: 'myeongdong',
    match: '%Myeongdong%First-Time%',
    tag: 'GUIDE',
    title: 'Myeongdong Travel Guide for First-Time Visitors',
    excerpt: 'Shopping streets, street food, money exchange and how not to get overcharged.',
    image: img('photo-1601621915196-2621bfb0cd6e'),
    readMinutes: 8,
  },
];

export const SEED_POSTS = [
  {
    id: 'p-oy-haul',
    board: 'oliveyoung',
    author: AUTHORS.aiko,
    flair: 'Haul',
    title: 'My ₩68k Olive Young haul — what was actually worth it after 2 weeks',
    body:
      'Spent ₩68,400 at the Myeongdong flagship (got the tax refund at the counter, so closer to ₩62k). Two weeks in, here is the honest ranking.\n\n' +
      'Repurchase: Round Lab Dokdo toner, Torriden serum, the Olive Young own-brand cotton pads. Fine but overhyped: the viral pink lip tint (transfers everywhere). Skip: the sheet-mask 10-pack — the ₩1,000 Daiso ones were basically the same.\n\n' +
      'Tip: the 1+1 and 2+1 shelves rotate on the 1st of the month. Check the app before you go.',
    thumbnail: img('photo-1556228578-8c89e6adf883'),
    spec: {
      koreanName: '라운드랩 독도 토너',
      romanized: 'Round Lab Dokdo Toner 200ml',
      priceKRW: 15900,
      localTip: 'Often 1+1 during Olive Young Sale weeks (early Mar, Jun, Sep, Dec). Show your passport for instant tax refund over ₩15,000.',
    },
    votes: 412,
    createdAt: hoursAgo(5),
  },
  {
    id: 'p-cold-meds',
    board: 'pharmacy',
    author: AUTHORS.tomas,
    flair: 'Question',
    title: 'Caught a cold on day 2 — what can I buy at a pharmacy without a prescription?',
    body:
      'Sore throat, runny nose, mild fever. I am near Hongdae. I do not speak Korean — what do I ask for, and is there anything like DayQuil?\n\n' +
      'Also, are pharmacies open on Sunday?',
    spec: {
      koreanName: '판콜에이',
      romanized: 'Pancol-A (cold syrup vials)',
      priceKRW: 3500,
      localTip: 'Say "감기약 주세요" (gamgi-yak juseyo). Look for the green 약 sign; Sunday pharmacies are listed as 휴일지킴이약국 on Naver Map.',
    },
    votes: 287,
    createdAt: hoursAgo(9),
  },
  {
    id: 'p-daiso-hotel',
    board: 'daiso',
    author: AUTHORS.jiwon,
    flair: 'Tip',
    title: 'Daiso ₩1,000–₩5,000 finds that make a tiny Seoul hotel room livable',
    body:
      'Locals use Daiso for everything. If your hotel room is the size of a closet, these help:\n\n' +
      '• Folding hangers (₩2,000) — hang them on the bathroom door.\n• Over-the-door hooks (₩1,000).\n• Travel bottle set (₩3,000) for refilling hotel shampoo.\n• Collapsible laundry bag (₩2,000).\n• Multi-plug with USB (₩5,000) — Korean rooms never have enough sockets.\n\n' +
      'The Myeongdong Daiso has 12 floors. Go to floor 3 for travel stuff and save yourself 40 minutes.',
    thumbnail: img('photo-1586023492125-27b2c045efd7'),
    spec: {
      koreanName: '접이식 옷걸이',
      romanized: 'jeobisik otgeori (folding hanger)',
      priceKRW: 2000,
      localTip: 'Daiso is cash or card only — no tax refund. Prices are printed on the shelf, never on the item.',
    },
    votes: 356,
    createdAt: hoursAgo(14),
  },
  {
    id: 'p-myeongdong-food',
    board: 'myeongdong',
    author: AUTHORS.minho,
    flair: 'Price Check',
    title: 'Myeongdong street food prices are wild — here is a fair-price list (Nov 2026)',
    body:
      'Walked the main street last night and wrote down prices. If you see much higher than this, walk 2 stalls further.\n\n' +
      '• Egg bread (계란빵): ₩2,000–₩3,000\n• Tteokbokki cup: ₩4,000–₩5,000\n• Grilled lobster tail: ₩15,000–₩20,000 (tourist item, skip)\n• Hotteok: ₩2,000\n• Strawberry tanghulu: ₩4,000\n\n' +
      'Stalls open around 4–5pm. Most take card now but cash is faster.',
    thumbnail: img('photo-1517154421773-0529f29ea451'),
    spec: {
      koreanName: '계란빵',
      romanized: 'gyeran-ppang (egg bread)',
      priceKRW: 2000,
      localTip: 'Cheapest and best version is from the carts near Euljiro-ipgu Exit 6, not the main strip.',
    },
    votes: 198,
    createdAt: hoursAgo(26),
  },
  {
    id: 'p-trash-bags',
    board: 'livingalone',
    author: AUTHORS.dev,
    flair: 'Question',
    title: 'Just moved into a 원룸 — where do I buy 종량제 봉투 and which size?',
    body:
      'My landlord said I will get fined if I use normal bags. Do I buy them at a convenience store? And do bags from Gangnam work if I live in Mapo?\n\n' +
      'Also no idea what to do with food waste.',
    spec: {
      koreanName: '종량제 봉투 10L',
      romanized: 'jongnyangje bongtu (volume-rate trash bag)',
      priceKRW: 250,
      localTip: 'Bags are district-specific (구). Buy at any CU/GS25 in your own 구. Food waste goes in the separate yellow 음식물 bag.',
    },
    votes: 143,
    createdAt: hoursAgo(31),
  },
  {
    id: 'p-sunscreen',
    board: 'oliveyoung',
    author: AUTHORS.lena,
    flair: 'Question',
    title: 'Sensitive skin: pharmacy sunscreen or Olive Young? Getting overwhelmed',
    body:
      'I react to most chemical filters. Should I go to a pharmacy (약국) for the French brands, or is Olive Young fine? Budget around ₩30k.',
    thumbnail: img('photo-1556229010-6c3f2c9ca5f8'),
    spec: {
      koreanName: '라로슈포제 안뗄리오스',
      romanized: 'La Roche-Posay Anthelios',
      priceKRW: 28000,
      localTip: 'Olive Young usually beats pharmacy prices. Ask staff for "무기자차" (mineral-only sunscreen).',
    },
    votes: 121,
    createdAt: hoursAgo(3),
  },
];

export const SEED_COMMENTS = [
  // Olive Young haul
  { id: 'c1', postId: 'p-oy-haul', parentId: null, author: AUTHORS.jiwon, isLocalAnswer: true, votes: 96, createdAt: hoursAgo(4),
    body: 'Good list! One local trick: download the Olive Young Global app and set it to English — the "Today\'s Special" deal is often 30–40% off and you can pick up in-store.' },
  { id: 'c2', postId: 'p-oy-haul', parentId: 'c1', author: AUTHORS.aiko, votes: 21, createdAt: hoursAgo(3.5),
    body: 'Wait, in-store pickup works for foreigners? Going back tomorrow.' },
  { id: 'c3', postId: 'p-oy-haul', parentId: 'c2', author: AUTHORS.jiwon, votes: 18, createdAt: hoursAgo(3),
    body: 'Yes, just show the QR in the app at the counter. Myeongdong and Hongdae branches both do it.' },
  { id: 'c4', postId: 'p-oy-haul', parentId: null, author: AUTHORS.sarah, votes: 12, createdAt: hoursAgo(2),
    body: 'Agree on the sheet masks. The Mediheal ones at Daiso are the exact same SKU.' },

  // Cold meds
  { id: 'c5', postId: 'p-cold-meds', parentId: null, author: AUTHORS.pharmacistKim, isLocalAnswer: true, votes: 154, createdAt: hoursAgo(8),
    body: 'Pharmacist here. For your symptoms ask for 판콜에이 (syrup vials, ₩3,500) for the runny nose, and 타이레놀 (Tylenol, ₩3,000) for fever. Do not take both if they contain acetaminophen — show the box to the pharmacist and they will check. If the fever is over 38.5°C for more than 2 days, please visit a clinic (의원).' },
  { id: 'c6', postId: 'p-cold-meds', parentId: 'c5', author: AUTHORS.tomas, votes: 22, createdAt: hoursAgo(7),
    body: 'This is so helpful, thank you. Can I show this comment on my phone?' },
  { id: 'c7', postId: 'p-cold-meds', parentId: 'c6', author: AUTHORS.pharmacistKim, votes: 30, createdAt: hoursAgo(6.5),
    body: 'Yes — just show the Korean names. Pharmacists in Hongdae are used to it.' },
  { id: 'c8', postId: 'p-cold-meds', parentId: null, author: AUTHORS.sarah, votes: 15, createdAt: hoursAgo(6),
    body: 'Also try 쌍화탕 (ssanghwa-tang) from the convenience store fridge. Warm herbal drink, very comforting.' },

  // Daiso
  { id: 'c9', postId: 'p-daiso-hotel', parentId: null, author: AUTHORS.tomas, votes: 33, createdAt: hoursAgo(12),
    body: 'The multi-plug saved my trip. Bonus: the ₩3,000 slippers for hotels that don\'t give you any.' },
  { id: 'c10', postId: 'p-daiso-hotel', parentId: 'c9', author: AUTHORS.jiwon, votes: 14, createdAt: hoursAgo(11),
    body: 'Yes! Floor 4 has the slippers next to the bathroom section.' },
  { id: 'c11', postId: 'p-daiso-hotel', parentId: null, author: AUTHORS.aiko, votes: 8, createdAt: hoursAgo(10),
    body: 'Is the 12-floor one worth it vs a normal Daiso?' },
  { id: 'c12', postId: 'p-daiso-hotel', parentId: 'c11', author: AUTHORS.minho, isLocalAnswer: true, votes: 19, createdAt: hoursAgo(9),
    body: 'Only if you like browsing. Same prices everywhere — the neighbourhood one near your hotel is much calmer.' },

  // Myeongdong
  { id: 'c13', postId: 'p-myeongdong-food', parentId: null, author: AUTHORS.sarah, votes: 27, createdAt: hoursAgo(24),
    body: 'Can confirm the lobster is a trap, ₩20k for a few bites.' },
  { id: 'c14', postId: 'p-myeongdong-food', parentId: null, author: AUTHORS.lena, votes: 9, createdAt: hoursAgo(20),
    body: 'Is there anywhere to sit and eat?' },
  { id: 'c15', postId: 'p-myeongdong-food', parentId: 'c14', author: AUTHORS.minho, isLocalAnswer: true, votes: 16, createdAt: hoursAgo(19),
    body: 'Not really on the strip. Grab your food and walk 3 minutes to the Myeongdong Cathedral steps — locals eat there.' },

  // Trash bags
  { id: 'c16', postId: 'p-trash-bags', parentId: null, author: AUTHORS.jiwon, isLocalAnswer: true, votes: 71, createdAt: hoursAgo(30),
    body: 'Bags only work in the 구 (district) printed on them, so Gangnam bags will not work in Mapo. Buy at any convenience store in Mapo — ask "종량제 봉투 10리터 주세요". For food waste, buy the yellow 음식물 쓰레기 bags or a sticker for the building bin.' },
  { id: 'c17', postId: 'p-trash-bags', parentId: 'c16', author: AUTHORS.dev, votes: 6, createdAt: hoursAgo(29),
    body: 'What day do I put it out?' },
  { id: 'c18', postId: 'p-trash-bags', parentId: 'c17', author: AUTHORS.jiwon, votes: 11, createdAt: hoursAgo(28),
    body: 'Check the sign at your building entrance — usually Sun–Fri after 8pm. Recycling (재활용) is often a specific day.' },

  // Sunscreen
  { id: 'c19', postId: 'p-sunscreen', parentId: null, author: AUTHORS.pharmacistKim, isLocalAnswer: true, votes: 24, createdAt: hoursAgo(2),
    body: 'For filter sensitivity, ask for 무기자차 (mineral). Olive Young has a whole shelf, and it is usually cheaper than the pharmacy. Patch-test on your jaw first.' },
  { id: 'c20', postId: 'p-sunscreen', parentId: null, author: AUTHORS.aiko, votes: 5, createdAt: hoursAgo(1),
    body: 'Round Lab birch mineral sunscreen worked for my rosacea.' },
];
