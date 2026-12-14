// Classic NPC 303 Francois: a Tailoring trainer. Classic has no shop here, only the apprentice quests and a greeting.
function start() {
    cm.sendOk(cm.getCraftLevel(2) >= 1 ? "Oh? If it isn't my first human apprentice, #h #. So, how's life as a tailor treating you?" : "Ever wondered who creates the fairies' beautiful garments? Heh... That would be me, the tailor of this village.");
    cm.dispose();
}
