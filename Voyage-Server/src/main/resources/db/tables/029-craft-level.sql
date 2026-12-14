-- Crafting level beside the exp (the crafting skills are not loadable skills).
ALTER TABLE craftexp ADD COLUMN level INT NOT NULL DEFAULT '0';
