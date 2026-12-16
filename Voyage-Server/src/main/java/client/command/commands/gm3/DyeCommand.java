package client.command.commands.gm3;

import client.Character;
import client.Client;
import client.command.Command;
import client.inventory.Dye;
import client.inventory.Equip;
import client.inventory.InventoryType;
import client.inventory.Item;
import client.inventory.ModifyInventory;
import server.ItemInformationProvider;
import tools.PacketCreator;

import java.util.ArrayList;
import java.util.List;

/**
 * Voyage's test of Palette dyes: dyes the cash equipment you wear (hue 0-359, saturation and brightness -100..100), or
 * takes the dye off. The real Palettes will use the same Dye packing.
 */
public class DyeCommand extends Command {
    {
        setDescription("Dye the cash equipment you wear: !dye <hue> <saturation> <brightness>, or !dye off.");
    }

    @Override
    public void execute(Client c, String[] params) {
        Character player = c.getPlayer();
        int dye;
        try {
            if (params.length == 1 && params[0].equalsIgnoreCase("off")) {
                dye = Dye.NONE;
            } else if (params.length == 3) {
                dye = Dye.pack(Integer.parseInt(params[0]), Integer.parseInt(params[1]), Integer.parseInt(params[2]));
            } else {
                player.yellowMessage("Syntax: !dye <hue 0-359> <saturation -100..100> <brightness -100..100>, or !dye off");
                return;
            }
        } catch (NumberFormatException e) {
            player.yellowMessage("Syntax: !dye <hue 0-359> <saturation -100..100> <brightness -100..100>, or !dye off");
            return;
        }

        ItemInformationProvider ii = ItemInformationProvider.getInstance();
        List<Equip> dyed = new ArrayList<>();
        for (Item item : player.getInventory(InventoryType.EQUIPPED).list()) {
            if (item instanceof Equip equip && ii.isCash(equip.getItemId()) && equip.getRingId() < 0) {
                equip.setDye(dye);
                dyed.add(equip);
            }
        }
        if (dyed.isEmpty()) {
            player.yellowMessage("You wear no cash equipment to dye.");
            return;
        }
        // shown again in the client's inventory with its dye: taken off and put back in one packet, so the client
        // draws your look once, after both (as the scroll code does for a worn item)
        List<ModifyInventory> mods = new ArrayList<>();
        for (Equip equip : dyed) {
            mods.add(new ModifyInventory(3, equip));
            mods.add(new ModifyInventory(0, equip));
        }
        c.sendPacket(PacketCreator.modifyInventory(true, mods));
        player.equipChanged();
        player.yellowMessage(dye == Dye.NONE ? "Dye taken off " + dyed.size() + " item(s)." : "Dyed " + dyed.size() + " item(s).");
    }
}
