// Classic NPC 401 JM From tha Streetz: a Leatherworking trainer. Classic has no shop here, only the apprentice quests and a greeting.
function start() {
    cm.sendOk(cm.getCraftLevel(4) >= 1 ? "Heh heh. So? Are the skills I taught you useful or what?" : "What do I do for a living? Heh. Believe it or not, I'm a leatherworking master that people actually know around these streets. Judging by that look on your face, you don't buy it, huh? Tch.");
    cm.dispose();
}
