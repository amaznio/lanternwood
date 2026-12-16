package server;

import client.Character;
import client.Client;
import client.inventory.Dye;
import client.inventory.Equip;
import client.inventory.Inventory;
import client.inventory.InventoryType;
import client.inventory.Item;
import client.inventory.ModifyInventory;
import client.inventory.manipulator.InventoryManipulator;
import server.CashShop.CashItemFactory;
import tools.PacketCreator;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

/**
 * Classic's Palettes: a Mystery Palette rolls a random dye for one worn-once Deco item, a Palette Cleanser takes the dye
 * off again, and the Premium Palette (not here yet) lets the player choose it. A roll starts from the item's original
 * colours, never stacks on the last one. The Aurora Stamp shop sells the exchange coupons for the first two.
 */
public final class Palettes {
    public static final int CLEANSER = 5782001, MYSTERY = 5782002, PREMIUM = 5782003;
    public static final int MYSTERY_COUPON = 2430045, CLEANSER_COUPON = 2430046;
    public static final int MYSTERY_COUPON_STAMPS = 5, CLEANSER_COUPON_STAMPS = 10;
    /** How long a coupon, and the palette it turns into, lasts (days). */
    public static final int COUPON_DAYS = 14, PALETTE_DAYS = 30;

    private Palettes() {
    }

    public static boolean isPalette(int itemId) {
        return itemId == CLEANSER || itemId == MYSTERY || itemId == PREMIUM;
    }

    /**
     * Whether a Palette can dye this item: a permanent Deco equip from a Mystery Fashion Crate (the game's dyeable list),
     * not a ring or pet equipment, already worn once (untradeable).
     */
    public static boolean dyeable(Item item) {
        if (!(item instanceof Equip equip)) {
            return false;
        }
        int id = equip.getItemId();
        return ItemInformationProvider.getInstance().isCash(id) && CashItemFactory.isCrateReward(id)
                && equip.getExpiration() == -1 && equip.getRingId() < 0 && equip.getPetId() < 0 && equip.isUntradeable();
    }

    /** What a palette can be used on: the cash equipment you wear, then the Deco inventory. dyedOnly: those already dyed (a Cleanser). */
    public static List<Equip> candidates(Character chr, boolean dyedOnly) {
        List<Equip> out = new ArrayList<>();
        for (Item item : chr.getInventory(InventoryType.EQUIPPED).list()) {
            add(out, item, dyedOnly);
        }
        for (Item item : chr.getInventory(InventoryType.DECO).list()) {
            add(out, item, dyedOnly);
        }
        return out;
    }

    private static void add(List<Equip> out, Item item, boolean dyedOnly) {
        if (dyeable(item) && (!dyedOnly || Dye.isDyed(((Equip) item).getDye()))) {
            out.add((Equip) item);
        }
    }

    /** A random dye: hue 0-359, saturation and brightness -100..100, each even, and not the one the item already has. */
    public static int roll(int current) {
        ThreadLocalRandom r = ThreadLocalRandom.current();
        int dye;
        do {
            dye = Dye.pack(r.nextInt(360), r.nextInt(-100, 101), r.nextInt(-100, 101));
        } while (dye == current);
        return dye;
    }

    /**
     * Uses the palette on the item. Null on success, else what to tell the player. The palette is only used up when the
     * dye was put on.
     */
    public static String apply(Client c, int paletteId, Equip target) {
        Character chr = c.getPlayer();
        if (!isPalette(paletteId) || paletteId == PREMIUM) {
            return "That palette can't be used here.";
        }
        if (chr.getInventory(InventoryType.CASH).countById(paletteId) < 1) {
            return "You no longer have that palette.";
        }
        if (!stillHeld(chr, target) || !dyeable(target)) {
            return "That item can't be dyed.";
        }
        if (paletteId == CLEANSER) {
            if (!Dye.isDyed(target.getDye())) {
                return "That item has no color to remove.";
            }
            target.setDye(Dye.NONE);
        } else {
            target.setDye(roll(target.getDye()));
        }
        InventoryManipulator.removeById(c, InventoryType.CASH, paletteId, 1, false, false);
        refresh(c, target);
        return null;
    }

    /**
     * The Premium Palette: the player's own dye (hue 0-359, saturation and brightness -100..100, not all zero) on the
     * item, from the palette in that Cash slot. Null on success, else what to tell the player.
     */
    public static String applyPremium(Client c, short paletteSlot, Item target, int hue, int sat, int bri) {
        Character chr = c.getPlayer();
        Item palette = chr.getInventory(InventoryType.CASH).getItem(paletteSlot);
        if (palette == null || palette.getItemId() != PREMIUM || palette.getQuantity() < 1) {
            return "You no longer have that palette.";
        }
        if (hue < 0 || hue > 359 || sat < -100 || sat > 100 || bri < -100 || bri > 100 || (hue == 0 && sat == 0 && bri == 0)) {
            return "That is not a color the Palette can make.";
        }
        if (target == null || !stillHeld(chr, target) || !dyeable(target)) {
            return "That item can't be dyed.";
        }
        Equip equip = (Equip) target;
        int dye = Dye.pack(hue, sat, bri);
        if (dye == equip.getDye()) {
            return "The item already has that color.";
        }
        equip.setDye(dye);
        InventoryManipulator.removeFromSlot(c, InventoryType.CASH, paletteSlot, (short) 1, false);
        refresh(c, equip);
        return null;
    }

    private static boolean stillHeld(Character chr, Item item) {
        Inventory inv = chr.getInventory(item.getPosition() < 0 ? InventoryType.EQUIPPED : InventoryType.DECO);
        return inv.getItem(item.getPosition()) == item;
    }

    /** Shows the item again, with its dye, in the client's inventory (and on the map if it is worn): taken and put back in one packet. */
    public static void refresh(Client c, Equip item) {
        List<ModifyInventory> mods = new ArrayList<>();
        mods.add(new ModifyInventory(3, item));
        mods.add(new ModifyInventory(0, item));
        c.sendPacket(PacketCreator.modifyInventory(true, mods));
        if (item.getPosition() < 0) {
            c.getPlayer().equipChanged();
        }
    }

    /** Exchanges a coupon for its palette (30 days). Null on success. */
    public static String redeemCoupon(Client c, int couponId) {
        int palette = couponId == MYSTERY_COUPON ? MYSTERY : couponId == CLEANSER_COUPON ? CLEANSER : 0;
        if (palette == 0) {
            return "That is not a Palette coupon.";
        }
        Character chr = c.getPlayer();
        if (chr.getInventory(InventoryType.USE).countById(couponId) < 1) {
            return "You no longer have that coupon.";
        }
        Inventory cash = chr.getInventory(InventoryType.CASH);
        if (cash.getNextFreeSlot() < 0) {
            return "Please make room in your Cash inventory first.";
        }
        InventoryManipulator.removeById(c, InventoryType.USE, couponId, 1, false, false);
        InventoryManipulator.addById(c, palette, (short) 1, System.currentTimeMillis() + PALETTE_DAYS * 86_400_000L);
        return null;
    }

    /** Buys a coupon with Aurora Stamps. Null on success. */
    public static String buyCoupon(Client c, int couponId) {
        int cost = couponId == MYSTERY_COUPON ? MYSTERY_COUPON_STAMPS : couponId == CLEANSER_COUPON ? CLEANSER_COUPON_STAMPS : 0;
        if (cost == 0) {
            return "That is not a Palette coupon.";
        }
        Character chr = c.getPlayer();
        if (chr.getInventory(InventoryType.USE).countById(AuroraStamps.STAMP) < cost) {
            return "You don't have enough Aurora Stamps.";
        }
        Inventory use = chr.getInventory(InventoryType.USE);
        if (use.getNextFreeSlot() < 0 && use.findById(couponId) == null) {
            return "Please make room in your Use inventory first.";
        }
        InventoryManipulator.removeById(c, InventoryType.USE, AuroraStamps.STAMP, cost, false, false);
        InventoryManipulator.addById(c, couponId, (short) 1, System.currentTimeMillis() + COUPON_DAYS * 86_400_000L);
        return null;
    }
}
