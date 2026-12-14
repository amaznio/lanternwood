// Classic NPC 704 Cave Fairy's Storage: opens the player's storage, as Scrooge (800009) does
function start() {
    cm.getPlayer().getStorage().sendStorage(cm.getClient(), 704);
    cm.dispose();
}
