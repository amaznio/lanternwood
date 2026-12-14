// Classic crafting station Leatherworking Bench (station 4): opens the crafting window once the starter quest has taught the skill
function start() {
    if (cm.getCraftLevel(4) < 1) {
        cm.sendOk("You need to learn this craft first. Finish the apprentice quest for it, then come back.");
    } else {
        cm.openCrafting(4);
    }
    cm.dispose();
}
