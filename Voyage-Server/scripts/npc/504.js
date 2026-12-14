// Classic NPC 504 Silas Irons: a Smithing trainer. Classic has no shop here, only the apprentice quests and a greeting.
function start() {
    cm.sendOk(cm.getCraftLevel(0) >= 1 ? "Oh... If it isn't my apprentice, #h #. You've been keeping up with the smithing techniques I taught you, right?" : "I may not look like it, but I'm a well-known master blacksmith here in #m10004000#.");
    cm.dispose();
}
