-- Korea Decode — Community seed content (run once, after create-community.sql)
-- Generated from assets/js/community-data.js. Safe to re-run (on conflict do nothing).

insert into public.community_posts (id, board_slug, author_name, author_role, author_note, flair, title, body, thumbnail_url, spec_korean_name, spec_romanized, spec_price_krw, spec_local_tip, vote_count, created_at) values
  ('p-oy-haul', 'oliveyoung', 'aiko_nyc', 'member', null, 'Haul', 'My ₩68k Olive Young haul — what was actually worth it after 2 weeks', 'Spent ₩68,400 at the Myeongdong flagship (got the tax refund at the counter, so closer to ₩62k). Two weeks in, here is the honest ranking.

Repurchase: Round Lab Dokdo toner, Torriden serum, the Olive Young own-brand cotton pads. Fine but overhyped: the viral pink lip tint (transfers everywhere). Skip: the sheet-mask 10-pack — the ₩1,000 Daiso ones were basically the same.

Tip: the 1+1 and 2+1 shelves rotate on the 1st of the month. Check the app before you go.', 'https://images.unsplash.com/photo-1556228578-8c89e6adf883?auto=format&fit=crop&w=480&q=70', '라운드랩 독도 토너', 'Round Lab Dokdo Toner 200ml', 15900, 'Often 1+1 during Olive Young Sale weeks (early Mar, Jun, Sep, Dec). Show your passport for instant tax refund over ₩15,000.', 412, now() - interval '5 hours'),
  ('p-cold-meds', 'pharmacy', 'tomas.travels', 'member', null, 'Question', 'Caught a cold on day 2 — what can I buy at a pharmacy without a prescription?', 'Sore throat, runny nose, mild fever. I am near Hongdae. I do not speak Korean — what do I ask for, and is there anything like DayQuil?

Also, are pharmacies open on Sunday?', null, '판콜에이', 'Pancol-A (cold syrup vials)', 3500, 'Say "감기약 주세요" (gamgi-yak juseyo). Look for the green 약 sign; Sunday pharmacies are listed as 휴일지킴이약국 on Naver Map.', 287, now() - interval '9 hours'),
  ('p-daiso-hotel', 'daiso', 'jiwon_mapo', 'local', null, 'Tip', 'Daiso ₩1,000–₩5,000 finds that make a tiny Seoul hotel room livable', 'Locals use Daiso for everything. If your hotel room is the size of a closet, these help:

• Folding hangers (₩2,000) — hang them on the bathroom door.
• Over-the-door hooks (₩1,000).
• Travel bottle set (₩3,000) for refilling hotel shampoo.
• Collapsible laundry bag (₩2,000).
• Multi-plug with USB (₩5,000) — Korean rooms never have enough sockets.

The Myeongdong Daiso has 12 floors. Go to floor 3 for travel stuff and save yourself 40 minutes.', 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=480&q=70', '접이식 옷걸이', 'jeobisik otgeori (folding hanger)', 2000, 'Daiso is cash or card only — no tax refund. Prices are printed on the shelf, never on the item.', 356, now() - interval '14 hours'),
  ('p-myeongdong-food', 'myeongdong', 'minho.seongsu', 'local', null, 'Price Check', 'Myeongdong street food prices are wild — here is a fair-price list (Nov 2026)', 'Walked the main street last night and wrote down prices. If you see much higher than this, walk 2 stalls further.

• Egg bread (계란빵): ₩2,000–₩3,000
• Tteokbokki cup: ₩4,000–₩5,000
• Grilled lobster tail: ₩15,000–₩20,000 (tourist item, skip)
• Hotteok: ₩2,000
• Strawberry tanghulu: ₩4,000

Stalls open around 4–5pm. Most take card now but cash is faster.', 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=480&q=70', '계란빵', 'gyeran-ppang (egg bread)', 2000, 'Cheapest and best version is from the carts near Euljiro-ipgu Exit 6, not the main strip.', 198, now() - interval '26 hours'),
  ('p-trash-bags', 'livingalone', 'dev_on_d4', 'member', null, 'Question', 'Just moved into a 원룸 — where do I buy 종량제 봉투 and which size?', 'My landlord said I will get fined if I use normal bags. Do I buy them at a convenience store? And do bags from Gangnam work if I live in Mapo?

Also no idea what to do with food waste.', null, '종량제 봉투 10L', 'jongnyangje bongtu (volume-rate trash bag)', 250, 'Bags are district-specific (구). Buy at any CU/GS25 in your own 구. Food waste goes in the separate yellow 음식물 bag.', 143, now() - interval '31 hours'),
  ('p-sunscreen', 'oliveyoung', 'lena.k', 'member', null, 'Question', 'Sensitive skin: pharmacy sunscreen or Olive Young? Getting overwhelmed', 'I react to most chemical filters. Should I go to a pharmacy (약국) for the French brands, or is Olive Young fine? Budget around ₩30k.', 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=480&q=70', '라로슈포제 안뗄리오스', 'La Roche-Posay Anthelios', 28000, 'Olive Young usually beats pharmacy prices. Ask staff for "무기자차" (mineral-only sunscreen).', 121, now() - interval '3 hours')
on conflict (id) do nothing;

insert into public.community_comments (id, post_id, parent_id, author_name, author_role, author_note, body, is_local_answer, vote_count, created_at) values
  ('c1', 'p-oy-haul', null, 'jiwon_mapo', 'local', null, 'Good list! One local trick: download the Olive Young Global app and set it to English — the "Today''s Special" deal is often 30–40% off and you can pick up in-store.', true, 96, now() - interval '4 hours'),
  ('c2', 'p-oy-haul', 'c1', 'aiko_nyc', 'member', null, 'Wait, in-store pickup works for foreigners? Going back tomorrow.', false, 21, now() - interval '3.5 hours'),
  ('c3', 'p-oy-haul', 'c2', 'jiwon_mapo', 'local', null, 'Yes, just show the QR in the app at the counter. Myeongdong and Hongdae branches both do it.', false, 18, now() - interval '3 hours'),
  ('c4', 'p-oy-haul', null, 'sarah_in_seoul', 'member', null, 'Agree on the sheet masks. The Mediheal ones at Daiso are the exact same SKU.', false, 12, now() - interval '2 hours'),
  ('c5', 'p-cold-meds', null, 'yaksa_kim', 'local', 'Pharmacist', 'Pharmacist here. For your symptoms ask for 판콜에이 (syrup vials, ₩3,500) for the runny nose, and 타이레놀 (Tylenol, ₩3,000) for fever. Do not take both if they contain acetaminophen — show the box to the pharmacist and they will check. If the fever is over 38.5°C for more than 2 days, please visit a clinic (의원).', true, 154, now() - interval '8 hours'),
  ('c6', 'p-cold-meds', 'c5', 'tomas.travels', 'member', null, 'This is so helpful, thank you. Can I show this comment on my phone?', false, 22, now() - interval '7 hours'),
  ('c7', 'p-cold-meds', 'c6', 'yaksa_kim', 'local', 'Pharmacist', 'Yes — just show the Korean names. Pharmacists in Hongdae are used to it.', false, 30, now() - interval '6.5 hours'),
  ('c8', 'p-cold-meds', null, 'sarah_in_seoul', 'member', null, 'Also try 쌍화탕 (ssanghwa-tang) from the convenience store fridge. Warm herbal drink, very comforting.', false, 15, now() - interval '6 hours'),
  ('c9', 'p-daiso-hotel', null, 'tomas.travels', 'member', null, 'The multi-plug saved my trip. Bonus: the ₩3,000 slippers for hotels that don''t give you any.', false, 33, now() - interval '12 hours'),
  ('c10', 'p-daiso-hotel', 'c9', 'jiwon_mapo', 'local', null, 'Yes! Floor 4 has the slippers next to the bathroom section.', false, 14, now() - interval '11 hours'),
  ('c11', 'p-daiso-hotel', null, 'aiko_nyc', 'member', null, 'Is the 12-floor one worth it vs a normal Daiso?', false, 8, now() - interval '10 hours'),
  ('c12', 'p-daiso-hotel', 'c11', 'minho.seongsu', 'local', null, 'Only if you like browsing. Same prices everywhere — the neighbourhood one near your hotel is much calmer.', true, 19, now() - interval '9 hours'),
  ('c13', 'p-myeongdong-food', null, 'sarah_in_seoul', 'member', null, 'Can confirm the lobster is a trap, ₩20k for a few bites.', false, 27, now() - interval '24 hours'),
  ('c14', 'p-myeongdong-food', null, 'lena.k', 'member', null, 'Is there anywhere to sit and eat?', false, 9, now() - interval '20 hours'),
  ('c15', 'p-myeongdong-food', 'c14', 'minho.seongsu', 'local', null, 'Not really on the strip. Grab your food and walk 3 minutes to the Myeongdong Cathedral steps — locals eat there.', true, 16, now() - interval '19 hours'),
  ('c16', 'p-trash-bags', null, 'jiwon_mapo', 'local', null, 'Bags only work in the 구 (district) printed on them, so Gangnam bags will not work in Mapo. Buy at any convenience store in Mapo — ask "종량제 봉투 10리터 주세요". For food waste, buy the yellow 음식물 쓰레기 bags or a sticker for the building bin.', true, 71, now() - interval '30 hours'),
  ('c17', 'p-trash-bags', 'c16', 'dev_on_d4', 'member', null, 'What day do I put it out?', false, 6, now() - interval '29 hours'),
  ('c18', 'p-trash-bags', 'c17', 'jiwon_mapo', 'local', null, 'Check the sign at your building entrance — usually Sun–Fri after 8pm. Recycling (재활용) is often a specific day.', false, 11, now() - interval '28 hours'),
  ('c19', 'p-sunscreen', null, 'yaksa_kim', 'local', 'Pharmacist', 'For filter sensitivity, ask for 무기자차 (mineral). Olive Young has a whole shelf, and it is usually cheaper than the pharmacy. Patch-test on your jaw first.', true, 24, now() - interval '2 hours'),
  ('c20', 'p-sunscreen', null, 'aiko_nyc', 'member', null, 'Round Lab birch mineral sunscreen worked for my rosacea.', false, 5, now() - interval '1 hours')
on conflict (id) do nothing;
