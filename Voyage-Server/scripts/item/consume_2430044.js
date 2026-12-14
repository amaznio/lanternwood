/*
    The Aurora Stamp shop (double-click an Aurora Stamp). Classic's Season 1 list also had Mystery Palette and Palette
    Cleanser exchange coupons; Voyage has no Palette dyeing yet, so only the crates are here.
*/

var status;
var CRATE = 20;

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
    var have = im.stampBalance();
    if (status == 0) {
        im.sendSimple("Aurora Stamp Shop. You have #b" + have + "#k Aurora Stamps.\r\nRight-click an unwanted Mystery Fashion Crate prize in your inventory (before wearing it) to turn it into a stamp.\r\n#L0#Aurora Mystery Fashion Crate - " + CRATE + " stamps#l\r\n#L1#Aurora Mystery Fashion Crate x10 - " + (CRATE * 10) + " stamps#l");
    } else if (status == 1) {
        var n = selection == 1 ? 10 : 1;
        var err = im.stampBuyCrates(n);
        if (err != null) {
            im.sendOk(err);
        } else {
            im.sendOk("Opened " + n + " Aurora Mystery Fashion Crate" + (n > 1 ? "s" : "") + " for you. Check your Deco inventory!");
        }
        im.dispose();
    }
}
