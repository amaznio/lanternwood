-- Crafting mastery: the total exp a character has in each crafting skill.
CREATE TABLE craftexp
(
    characterid INT NOT NULL,
    skillid     INT NOT NULL,
    exp         INT NOT NULL DEFAULT '0',
    PRIMARY KEY (characterid, skillid),
    FOREIGN KEY (characterid) REFERENCES characters (id) ON DELETE CASCADE
);
