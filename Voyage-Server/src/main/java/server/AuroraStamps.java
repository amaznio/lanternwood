package server;

import client.Character;
import client.Client;
import client.inventory.Inventory;
import client.inventory.Item;
import client.inventory.InventoryType;
import client.inventory.manipulator.InventoryManipulator;
import server.CashShop.CashItemFactory;

import java.util.Optional;

/**
 * Classic's Aurora Stamps: an unwanted Mystery Fashion Crate prize (before it is worn), or an unopened Signature Style
 * outfit set, is exchanged for stamps (one, or two for a set), and the stamps buy Aurora Mystery Fashion Crates.
 */
public final class AuroraStamps {
    public static final int STAMP = 2430044;
    public static final int AURORA_CRATE = 5222100;
    public static final int CRATE_PRICE = 20;
    /** The Signature Style Collection's outfit-set boxes (Use tab). */
    private static final int SET_FIRST = 2430028, SET_LAST = 2430042;

    private AuroraStamps() {
    }

    /** How many stamps this item is worth (0 when it can't be exchanged). */
    public static int valueOf(InventoryType type, int itemId) {
        if (type.isEquipTab() && CashItemFactory.isCrateReward(itemId)) {
            return 1;
        }
        if (type == InventoryType.USE && itemId >= SET_FIRST && itemId <= SET_LAST) {
            return 2;
        }
        return 0;
    }

    /** Takes the item in that slot and gives its stamps. Null on success, else what to tell the player. */
    public static String exchange(Client c, InventoryType type, short slot, int itemId) {
        Character chr = c.getPlayer();
        Inventory inv = chr.getInventory(type);
        Item item = slot > 0 ? inv.getItem(slot) : null;
        if (item == null || item.getItemId() != itemId) {
            return "That item is no longer there.";
        }
        int value = valueOf(type, itemId);
        if (value <= 0) {
            return "This item can't be exchanged for Aurora Stamps.";
        }
        Inventory use = chr.getInventory(InventoryType.USE);
        Item held = use.findById(STAMP);
        boolean room = held != null && held.getQuantity() + value <= 1000 || use.getNextFreeSlot() > -1;
        if (!room) {
            return "Please make room in your Use inventory first.";
        }
        InventoryManipulator.removeFromSlot(c, type, slot, item.getQuantity(), false);
        InventoryManipulator.addById(c, STAMP, (short) value);
        return null;
    }

    /** Buys n Aurora Mystery Fashion Crates with stamps: each one opens at once into a prize. Null on success. */
    public static String buyCrates(Client c, int n) {
        Character chr = c.getPlayer();
        int cost = CRATE_PRICE * n;
        if (chr.getInventory(InventoryType.USE).countById(STAMP) < cost) {
            return "You don't have enough Aurora Stamps.";
        }
        Inventory equip = chr.getInventory(InventoryType.DECO);   // the prizes are cash equipment
        if (equip.getNumFreeSlot() < n) {
            return "Please make room in your Deco inventory first (" + n + " free slot" + (n > 1 ? "s" : "") + ").";
        }
        InventoryManipulator.removeById(c, InventoryType.USE, STAMP, cost, false, false);
        for (int i = 0; i < n; i++) {
            Optional<Item> prize = CashItemFactory.getRandomCrateReward(AURORA_CRATE);
            prize.ifPresent(item -> InventoryManipulator.addFromDrop(c, item, true));
        }
        return null;
    }
}
