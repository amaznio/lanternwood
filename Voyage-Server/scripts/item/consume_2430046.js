/* Palette Cleanser Exchange Coupon: double-click for one Palette Cleanser (see server.Palettes). */

function start() {
    action(1, 0, 0);
}

function action(mode, type, selection) {
    if (mode == 1) {
        var err = im.paletteRedeem(2430046);
        im.sendOk(err != null ? err : "Here is your #t5782001#. Double-click it in the Cash inventory to use it.");
    }
    im.dispose();
}
