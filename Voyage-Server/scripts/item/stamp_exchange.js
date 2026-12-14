/*
    Right-click an unwanted Mystery Fashion Crate prize (before wearing it) or an unopened Signature Style outfit
    set: Yes exchanges it for Aurora Stamps (one for a prize, two for a set).
*/

var status;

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
    var value = im.stampValue();
    if (value <= 0) {
        im.sendOk("That item can't be exchanged for Aurora Stamps.");
        im.dispose();
        return;
    }
    if (status == 0) {
        im.sendYesNo("Exchange #v" + im.stampItem() + "# #t" + im.stampItem() + "# for #b" + value + " Aurora Stamp" + (value > 1 ? "s" : "") + "#k?\r\nThe item will be gone, so only do this with one you don't want.");
    } else {
        var err = im.stampExchange();
        if (err != null) {
            im.sendOk(err);
        } else {
            im.sendOk("Here you go: #b" + value + " Aurora Stamp" + (value > 1 ? "s" : "") + "#k. Double-click the stamps to spend them.");
        }
        im.dispose();
    }
}
