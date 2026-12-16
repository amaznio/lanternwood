/*
    A Palette, double-clicked in the Cash inventory: pick a Deco item (one from a Mystery Fashion Crate that you have
    worn once), and the Mystery Palette rolls it a new random color, or the Palette Cleanser takes its color off.
    Either one starts again from the item's original colors. See server.Palettes.
*/

var status;
var pick = -1;

function start() {
    status = -1;
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode != 1) {
        im.dispose();
        return;
    }
    status++;
    var cleanser = im.paletteItem() == 5782001;
    if (status == 0) {
        var menu = im.paletteMenu();
        if (menu.length == 0) {
            if (cleanser) {
                im.sendOk("You have no dyed Deco item to clean.");
            } else {
                im.sendOk("There is no Deco item to dye. A Palette works on a permanent item from a Mystery Fashion Crate that you have worn once (it is bound to you then), in your Deco inventory or on you.");
            }
            im.dispose();
            return;
        }
        im.sendSimple((cleanser ? "Which item should #t5782001# take the color off?" : "Which item should #t5782002# dye? It will get a random new color, rolled from its original look.") + "\r\n" + menu);
    } else if (status == 1) {
        pick = selection;
        var id = im.paletteTargetId(pick);
        if (id == 0) {
            im.sendOk("That item is no longer there.");
            im.dispose();
            return;
        }
        if (cleanser) {
            im.sendYesNo("Take the color off #v" + id + "# #t" + id + "#? It goes back to its original colors, and the Palette Cleanser is used up.");
        } else {
            im.sendYesNo("Dye #v" + id + "# #t" + id + "# with #t5782002#? The color is random, and the Palette is used up whatever it looks like.");
        }
    } else {
        var err = im.paletteApply(pick);
        if (err != null) {
            im.sendOk(err);
        } else if (cleanser) {
            im.sendOk("Done: the item is back to its original colors.");
        } else {
            im.sendOk("Done! The item now has " + im.paletteDescribe(pick) + ". Take a look at it.\r\nUse another Mystery Palette to roll it again from its original colors.");
        }
        im.dispose();
    }
}
