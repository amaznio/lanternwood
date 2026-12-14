package net.server.channel.handlers;

import client.Character;
import client.Client;
import client.inventory.Equip;
import client.inventory.InventoryType;
import client.inventory.Item;
import client.inventory.manipulator.InventoryManipulator;
import constants.inventory.ItemConstants;
import net.AbstractPacketHandler;
import net.packet.InPacket;
import server.CraftingManager;
import server.CraftingManager.Ingredient;
import server.CraftingManager.Recipe;
import server.ItemInformationProvider;
import tools.PacketCreator;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

/** A craft request: recipe id, how many, and whether to add the optional catalyst. */
public final class CraftItemHandler extends AbstractPacketHandler {
    // result codes of CRAFT_RESULT
    public static final int OK = 0, NO_STATION = 1, NO_RECIPE = 2, LOW_SKILL = 3, NO_ITEMS = 4, NO_MESO = 5,
            NO_ROOM = 6, BUSY = 7, COOLDOWN = 8;

    @Override
    public void handlePacket(InPacket p, Client c) {
        int recipeId = p.readInt();
        int count = Math.max(1, Math.min(p.readShort(), 99));
        boolean catalyst = p.readByte() != 0;
        Character chr = c.getPlayer();
        if (chr == null) {
            return;
        }
        Recipe r = CraftingManager.getRecipe(recipeId);
        if (r == null) {
            c.sendPacket(PacketCreator.craftResult(NO_RECIPE, recipeId, 0, 0, 0));
            return;
        }
        if (chr.getCraftStation() != r.station() || !chr.isNearCraftSpot()) {
            c.sendPacket(PacketCreator.craftResult(NO_STATION, recipeId, 0, 0, 0));
            return;
        }
        long now = System.currentTimeMillis();
        if (now < chr.getCraftBusyUntil()) {
            c.sendPacket(PacketCreator.craftResult(BUSY, recipeId, 0, 0, 0));
            return;
        }
        if (chr.getCraftLevel(r.skillId()) < r.reqSkillLevel()) {
            c.sendPacket(PacketCreator.craftResult(LOW_SKILL, recipeId, 0, 0, 0));
            return;
        }
        if (r.coolSec() > 0 && now < chr.getCraftCooldown(recipeId)) {
            c.sendPacket(PacketCreator.craftResult(COOLDOWN, recipeId, 0, 0, 0));
            return;
        }
        boolean useCatalyst = catalyst && r.additiveItem() > 0;
        if (r.coolSec() > 0) {
            count = 1;
        }
        // how many of the requested crafts the materials, mesos and room allow
        long mesoPer = r.meso();
        for (Ingredient i : r.ingredients()) {
            count = Math.min(count, chr.getItemQuantity(i.itemId(), false) / Math.max(1, i.count()));
        }
        if (useCatalyst) {
            count = Math.min(count, chr.getItemQuantity(r.additiveItem(), false) / Math.max(1, r.additiveCount()));
        }
        if (count < 1) {
            c.sendPacket(PacketCreator.craftResult(NO_ITEMS, recipeId, 0, 0, 0));
            return;
        }
        if (mesoPer > 0) {
            count = (int) Math.min(count, chr.getMeso() / mesoPer);
            if (count < 1) {
                c.sendPacket(PacketCreator.craftResult(NO_MESO, recipeId, 0, 0, 0));
                return;
            }
        }
        InventoryType outType = ItemConstants.getInventoryType(r.resultItem());
        boolean equip = outType == InventoryType.EQUIP;
        int made = 0;
        ItemInformationProvider ii = ItemInformationProvider.getInstance();
        for (int n = 0; n < count; n++) {
            if (!chr.getAbstractPlayerInteraction().canHold(r.resultItem(), r.resultCount())) {
                break;
            }
            // take the materials, mesos and catalyst
            for (Ingredient i : r.ingredients()) {
                InventoryManipulator.removeById(c, ItemConstants.getInventoryType(i.itemId()), i.itemId(), i.count(), false, false);
            }
            if (useCatalyst) {
                InventoryManipulator.removeById(c, ItemConstants.getInventoryType(r.additiveItem()), r.additiveItem(), r.additiveCount(), false, false);
            }
            if (mesoPer > 0) {
                chr.gainMeso((int) -mesoPer, false);
            }
            if (equip) {
                Item it = ii.getEquipById(r.resultItem());
                if (it instanceof Equip e) {
                    shiftStats(e, useCatalyst ? 5 : 2);
                }
                InventoryManipulator.addFromDrop(c, it, false);
            } else {
                InventoryManipulator.addById(c, r.resultItem(), (short) r.resultCount());
            }
            made++;
        }
        if (made == 0) {
            c.sendPacket(PacketCreator.craftResult(NO_ROOM, recipeId, 0, 0, 0));
            return;
        }
        chr.setCraftBusyUntil(now + 300);   // the client already waited out the crafting time
        if (r.coolSec() > 0) {
            chr.setCraftCooldown(recipeId, now + r.coolSec() * 1000L);
        }
        CraftingManager.addExp(chr, r.skillId(), r.exp() * made);
        c.sendPacket(PacketCreator.craftResult(OK, recipeId, made, chr.getCraftLevel(r.skillId()), chr.getCraftExp(r.skillId())));
    }

    /** Each stat the item has moves by an equal-chance offset in -range..+range (never below 0). */
    private static void shiftStats(Equip e, int range) {
        e.setStr(shift(e.getStr(), range));
        e.setDex(shift(e.getDex(), range));
        e.setInt(shift(e.getInt(), range));
        e.setLuk(shift(e.getLuk(), range));
        e.setWatk(shift(e.getWatk(), range));
        e.setMatk(shift(e.getMatk(), range));
        e.setWdef(shift(e.getWdef(), range));
        e.setMdef(shift(e.getMdef(), range));
        e.setAcc(shift(e.getAcc(), range));
        e.setAvoid(shift(e.getAvoid(), range));
        e.setSpeed(shift(e.getSpeed(), range));
        e.setJump(shift(e.getJump(), range));
        e.setHp(shift(e.getHp(), range));
        e.setMp(shift(e.getMp(), range));
    }

    private static short shift(short v, int range) {
        if (v <= 0) {
            return v;
        }
        int off = ThreadLocalRandom.current().nextInt(-range, range + 1);
        return (short) Math.max(0, v + off);
    }
}
