// Classic NPC 602 Chrishrama: a Arcforge trainer. Classic has no shop here, only the apprentice quests and a greeting.
function start() {
    cm.sendOk(cm.getCraftLevel(5) >= 1 ? "It's been years and years since Sabitrama and I first came here. Yet we still haven't discovered the truth..." : "It's been years and years since Sabitrama and I first came here. Yet we still haven't discovered the truth...");
    cm.dispose();
}
