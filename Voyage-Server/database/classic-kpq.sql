-- 1st Accompaniment (Classic's Kerning party quest): the coupon and the pass drop from the stage's monsters, as the
-- v83 ones' did (Classic's Coupon is item 4001001 and its Pass 4001002; v83's 4001007/4001008 are other items here).
-- Ligator (800000) drops Coupons; Jr. Necki (800001), Curse Eye (800002) and King Slime (800003) each drop a Pass.
DELETE FROM drop_data WHERE dropperid IN (800000,800001,800002,800003) AND itemid IN (4001001,4001002);
INSERT INTO drop_data (dropperid,itemid,minimum_quantity,maximum_quantity,questid,chance) VALUES
(800000,4001001,1,1,0,200000),
(800001,4001002,1,1,0,999999),
(800002,4001002,1,1,0,999999),
(800003,4001002,1,1,0,999999);
