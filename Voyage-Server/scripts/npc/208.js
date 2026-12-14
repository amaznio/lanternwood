// Classic NPC 208 Vicious: a Woodcrafting trainer. Classic has no shop here, only the apprentice quests and a greeting.
function start() {
    cm.sendOk(cm.getCraftLevel(3) >= 1 ? "Oh? If it isn't my apprentice, #h #. Are you putting your woodcrafting skills to good use?" : "I'm the town carpenter. Woodcrafting is a well-developed craft here in #m10001000#.");
    cm.dispose();
}
