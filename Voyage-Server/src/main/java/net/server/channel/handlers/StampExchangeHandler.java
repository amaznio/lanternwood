package net.server.channel.handlers;

import client.Character;
import client.Client;
import client.inventory.InventoryType;
import net.AbstractPacketHandler;
import net.packet.InPacket;
import scripting.item.ItemScriptManager;
import server.AuroraStamps;
import server.ItemInformationProvider;

/**
 * Voyage's right-click on an item: asks to exchange it for Aurora Stamps. The inventory type, slot and item id come in;
 * a Yes/No dialog (scripts/item/stamp_exchange.js) confirms before anything is taken.
 */
public final class StampExchangeHandler extends AbstractPacketHandler {
    @Override
    public void handlePacket(InPacket p, Client c) {
        int typeId = p.readByte();
        short slot = p.readShort();
        int itemId = p.readInt();
        Character chr = c.getPlayer();
        InventoryType type = InventoryType.getByType((byte) typeId);
        if (chr == null || (type == null || (!type.isEquipTab() && type != InventoryType.USE))) {
            return;
        }
        client.inventory.Item item = slot > 0 ? chr.getInventory(type).getItem(slot) : null;
        if (item == null || item.getItemId() != itemId) {
            return;
        }
        if (AuroraStamps.valueOf(type, itemId) <= 0) {
            chr.dropMessage(5, "This item can't be exchanged for Aurora Stamps.");
            return;
        }
        chr.setStampPick(type, slot, itemId);
        ItemInformationProvider ii = ItemInformationProvider.getInstance();
        ItemScriptManager.getInstance().runItemScript(c, ii.new ScriptedItem(9010000, "stamp_exchange", false));
    }
}
