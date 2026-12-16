package net.server.channel.handlers;

import client.Character;
import client.Client;
import client.inventory.Item;
import client.inventory.InventoryType;
import net.AbstractPacketHandler;
import net.packet.InPacket;
import server.Palettes;
import tools.PacketCreator;

/**
 * Voyage's Premium Palette: the Cash slot of the palette, the item's slot (negative: worn, else the Deco inventory)
 * and the hue, saturation and brightness the player chose in the client's editor. server.Palettes checks all of it.
 */
public final class PaletteApplyHandler extends AbstractPacketHandler {
    @Override
    public void handlePacket(InPacket p, Client c) {
        short paletteSlot = p.readShort();
        short itemSlot = p.readShort();
        int hue = p.readShort(), sat = p.readShort(), bri = p.readShort();
        Character chr = c.getPlayer();
        if (chr == null) {
            return;
        }
        Item target = chr.getInventory(itemSlot < 0 ? InventoryType.EQUIPPED : InventoryType.DECO).getItem(itemSlot);
        String err = Palettes.applyPremium(c, paletteSlot, target, hue, sat, bri);
        if (err != null) {
            chr.dropMessage(1, err);
        }
        c.sendPacket(PacketCreator.enableActions());
    }
}
