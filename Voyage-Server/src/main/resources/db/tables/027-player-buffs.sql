-- Buffs kept across logout: the source (a skill or an item), the skill level, and how long it had run.
CREATE TABLE playerbuffs
(
    id         INT     NOT NULL AUTO_INCREMENT,
    charid     INT     NOT NULL,
    sourceid   INT     NOT NULL,
    isskill    TINYINT NOT NULL DEFAULT '0',
    skilllevel INT     NOT NULL DEFAULT '0',
    usedtime   INT     NOT NULL DEFAULT '0',
    PRIMARY KEY (id)
);
