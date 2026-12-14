// Classic NPC 503 Mr. Thunder: a Weaponcrafting trainer. Classic has no shop here, only the apprentice quests and a greeting.
function start() {
    cm.sendOk(cm.getCraftLevel(1) >= 1 ? "Well, well... If it isn't my apprentice, #h #. You've been polishing those weaponcrafting skills I taught you, right?" : "That rascal #p504#... Hard to believe that scrawny apprentice of mine has grown into a full-fledged blacksmith. Makes me proud though I can't help feeling a little lonely, haha!");
    cm.dispose();
}
