/*
    This file is part of the HeavenMS MapleStory Server
    Copyleft (L) 2016 - 2019 RonanLana

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU Affero General Public License as
    published by the Free Software Foundation version 3 as published by
    the Free Software Foundation. You may not use, modify or distribute
    this program under any other version of the GNU Affero General Public
    License.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU Affero General Public License for more details.

    You should have received a copy of the GNU Affero General Public License
    along with this program.  If not, see <http://www.gnu.org/licenses/>.
*/
package client.creator.novice;

import client.Client;
import client.Job;
import client.creator.CharacterFactory;
import client.creator.CharacterFactoryRecipe;
import client.inventory.InventoryType;
import constants.id.ItemId;
import constants.id.MapId;

/**
 * @author RonanLana
 */
public class BeginnerCreator extends CharacterFactory {

    private static CharacterFactoryRecipe createRecipe(Job job, int level, int map, int top, int bottom, int shoes, int weapon) {
        CharacterFactoryRecipe recipe = new CharacterFactoryRecipe(job, level, map, top, bottom, shoes, weapon);
        // Classic has no Beginner's Guide item, so new characters get none
        return recipe;
    }

    private static void giveItem(CharacterFactoryRecipe recipe, int itemid, int quantity, InventoryType itemType) {
        recipe.addStartingItem(itemid, quantity, itemType);
    }

    /** ap: how the starting ability points are spent (str, dex, int, luk), or null to leave them all to spend in game. */
    public static int createCharacter(Client c, String name, int face, int hair, int skin, int top, int bottom, int shoes, int weapon, int gender, int[] ap) {
        CharacterFactoryRecipe recipe = createRecipe(Job.BEGINNER, 1, MapId.MUSHROOM_TOWN, top, bottom, shoes, weapon);
        if (ap != null) {
            int spent = ap[0] + ap[1] + ap[2] + ap[3];
            if (spent > recipe.getRemainingAp()) {
                return -2;   // more than the character has to spend: an edited packet
            }
            recipe.setStr(recipe.getStr() + ap[0]);
            recipe.setDex(recipe.getDex() + ap[1]);
            recipe.setInt(recipe.getInt() + ap[2]);
            recipe.setLuk(recipe.getLuk() + ap[3]);
            recipe.setRemainingAp(recipe.getRemainingAp() - spent);
        }
        return createNewCharacter(c, name, face, hair, skin, gender, recipe);
    }
}
