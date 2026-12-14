-- Classic-only shop NPCs, which have no stock in the data. Each copies the shop of a like NPC; the furnishing shops sell their town's furniture (Classic items 3000000-3000085) at 100 mesos each.
-- Raymond, Henesys Town General Store, as Max (City General Store, Kerning)
INSERT INTO shops (shopid, npcid) VALUES (232, 232);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) SELECT 232, itemid, price, pitch, position FROM shopitems WHERE shopid = 428;
-- Flint, Henesys Town Scroll Shop, as El Moth (Scroll Seller)
INSERT INTO shops (shopid, npcid) VALUES (234, 234);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) SELECT 234, itemid, price, pitch, position FROM shopitems WHERE shopid = 318;
-- Ben, Kerning City Scroll Shop, as Tulcus (Scroll Seller)
INSERT INTO shops (shopid, npcid) VALUES (430, 430);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) SELECT 430, itemid, price, pitch, position FROM shopitems WHERE shopid = 416;
-- Luma, Forgotten Hollow Grocer, as Luna (Henesys Grocer)
INSERT INTO shops (shopid, npcid) VALUES (700, 700);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) SELECT 700, itemid, price, pitch, position FROM shopitems WHERE shopid = 212;
-- Torin, Forgotten Hollow Armor Seller, as Harry (Perion Armor Seller)
INSERT INTO shops (shopid, npcid) VALUES (709, 709);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) SELECT 709, itemid, price, pitch, position FROM shopitems WHERE shopid = 508;
-- Sylka, Wandering Peddler, as the 24 Hr Mobile Store
INSERT INTO shops (shopid, npcid) VALUES (716, 716);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) SELECT 716, itemid, price, pitch, position FROM shopitems WHERE shopid = 614;
-- Oak, Henesys Town Furnishings
INSERT INTO shops (shopid, npcid) VALUES (233, 233);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) VALUES
(233,3000000,100,0,104),
(233,3000001,100,0,108),
(233,3000002,100,0,112),
(233,3000003,100,0,116),
(233,3000004,100,0,120),
(233,3000005,100,0,124),
(233,3000006,100,0,128),
(233,3000007,100,0,132),
(233,3000008,100,0,136),
(233,3000009,100,0,140),
(233,3000010,100,0,144),
(233,3000011,100,0,148),
(233,3000012,100,0,152),
(233,3000013,100,0,156),
(233,3000014,100,0,160),
(233,3000015,100,0,164),
(233,3000016,100,0,168),
(233,3000017,100,0,172),
(233,3000018,100,0,176),
(233,3000019,100,0,180),
(233,3000020,100,0,184),
(233,3000021,100,0,188),
(233,3000022,100,0,192),
(233,3000023,100,0,196),
(233,3000024,100,0,200),
(233,3000025,100,0,204);
-- Weston, Kerning City Furnishings
INSERT INTO shops (shopid, npcid) VALUES (429, 429);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) VALUES
(429,3000026,100,0,104),
(429,3000027,100,0,108),
(429,3000028,100,0,112),
(429,3000029,100,0,116),
(429,3000030,100,0,120),
(429,3000031,100,0,124),
(429,3000032,100,0,128),
(429,3000033,100,0,132),
(429,3000034,100,0,136),
(429,3000035,100,0,140),
(429,3000036,100,0,144),
(429,3000037,100,0,148),
(429,3000038,100,0,152),
(429,3000039,100,0,156),
(429,3000040,100,0,160),
(429,3000041,100,0,164),
(429,3000042,100,0,168),
(429,3000043,100,0,172),
(429,3000044,100,0,176),
(429,3000045,100,0,180),
(429,3000046,100,0,184),
(429,3000047,100,0,188),
(429,3000048,100,0,192),
(429,3000049,100,0,196),
(429,3000050,100,0,200),
(429,3000051,100,0,204);
-- Nyroth, Hollow Furnishings
INSERT INTO shops (shopid, npcid) VALUES (707, 707);
INSERT INTO shopitems (shopid, itemid, price, pitch, position) VALUES
(707,3000064,100,0,104),
(707,3000065,100,0,108),
(707,3000066,100,0,112),
(707,3000067,100,0,116),
(707,3000068,100,0,120),
(707,3000072,100,0,124),
(707,3000073,100,0,128),
(707,3000074,100,0,132),
(707,3000075,100,0,136),
(707,3000076,100,0,140),
(707,3000077,100,0,144),
(707,3000078,100,0,148),
(707,3000079,100,0,152),
(707,3000080,100,0,156),
(707,3000081,100,0,160),
(707,3000082,100,0,164),
(707,3000083,100,0,168),
(707,3000084,100,0,172),
(707,3000085,100,0,176);
