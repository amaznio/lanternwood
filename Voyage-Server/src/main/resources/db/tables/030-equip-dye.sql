-- Palette dyes: a packed hue / saturation / brightness shift on a cash equip (0 = the original colours).
ALTER TABLE inventoryequipment
    ADD COLUMN dye INT NOT NULL DEFAULT '0';
