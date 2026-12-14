// Classic crafting station Anvil (station 0): opens the crafting window once the starter quest has taught the skill
function start() {
    if (cm.getCraftLevel(0) < 1) {
        cm.sendOk("You need to learn this craft first. Finish the apprentice quest for it, then come back.");
    } else {
        cm.openCrafting(0);
    }
    cm.dispose();
}
