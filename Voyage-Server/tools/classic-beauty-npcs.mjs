// Writes the Classic salon NPC scripts (scripts/npc/<id>.js) from one template per kind of salon. Usage:
//   node tools/classic-beauty-npcs.mjs
// A coupon works at every salon of its kind and the styles come from the beauty_lists table (server/BeautyLists.java,
// through cm.beautyList / cm.beautyRandom / cm.beautyColours), so these scripts hold only the conversation.
import fs from 'node:fs';

const NPCS = [
  [215, 'Natalie', 'hair'], [216, 'Brittany', 'hair'], [413, 'Don Giovanni', 'hair'], [414, 'Andre', 'hair'],
  [213, 'Denma the Owner', 'face'], [214, 'Dr. Feeble', 'face'],
  [217, 'Ms. Tan', 'skin'],
];

const COMMON = `var status = 0;
var service = -1;
var styles = [];

function start() {
    status = -1;
    action(1, 0, 0);
}

/** Takes the coupon and sets the look. */
function finish(coupon, apply, id, message) {
    if (!cm.haveItem(coupon)) {
        cm.sendOk("Hmm... you don't seem to have the coupon after all.");
        return;
    }
    cm.gainItem(coupon, -1);
    apply(id);
    cm.sendOk(message);
}

function noCoupon(coupon) {
    cm.sendOk("You need a #b#t" + coupon + "##k for that. You can buy one in the Cash Shop.");
}
`;

const HAIR = `${COMMON}
// [coupon, label, kind of change]
var SERVICES = [
    [5150000, "Mystery Hair Coupon: a random new hairstyle", "random-style"],
    [5150100, "Signature Hair Coupon: choose a hairstyle", "pick-style"],
    [5151000, "Mystery Hair Color Coupon: a random new hair color", "random-color"],
    [5151100, "Signature Hair Color Coupon: choose a hair color", "pick-color"]
];

function action(mode, type, selection) {
    if (mode < 1) {
        cm.dispose();
        return;
    }
    status++;
    if (status == 0) {
        var text = "Welcome to the Hair Salon! Which coupon would you like to use?";
        for (var i = 0; i < SERVICES.length; i++) {
            text += "\\r\\n#L" + i + "##i" + SERVICES[i][0] + "# " + SERVICES[i][1] + "#l";
        }
        cm.sendSimple(text);
    } else if (status == 1) {
        service = selection;
        var s = SERVICES[service];
        if (!cm.haveItem(s[0])) {
            noCoupon(s[0]);
            cm.dispose();
        } else if (s[2] == "random-style" || s[2] == "random-color") {
            styles = s[2] == "random-style" ? cm.beautyList("hair", "mystery") : cm.beautyColours("hair");
            if (styles.length == 0) {
                cm.sendOk("Sorry, there are no styles available for you here at the moment.");
                cm.dispose();
            } else {
                cm.sendYesNo("This will use up a #b#t" + s[0] + "##k and change your hair to " + (s[2] == "random-style" ? "a random style" : "a random color") + ". Is that all right?");
            }
        } else {
            styles = s[2] == "pick-style" ? cm.beautyList("hair", "signature") : cm.beautyColours("hair");
            cm.sendStyle("Take your time and pick the one you like.", styles);
        }
    } else if (status == 2) {
        var s = SERVICES[service];
        if (s[2] == "random-style" || s[2] == "random-color") {
            var pick = styles[Math.floor(Math.random() * styles.length)];
            finish(s[0], cm.setHair, pick, "Enjoy your new look!");
        } else {
            finish(s[0], cm.setHair, styles[selection], "Enjoy your new look!");
        }
        cm.dispose();
    } else {
        cm.dispose();
    }
}
`;

const FACE = `${COMMON}
var SERVICES = [
    [5152000, "Mystery Face Coupon: a random new face", "random-face"],
    [5152200, "Signature Face Coupon: choose a face", "pick-face"],
    [5152100, "Signature Eye Color Coupon: choose an eye color", "pick-color"]
];

function action(mode, type, selection) {
    if (mode < 1) {
        cm.dispose();
        return;
    }
    status++;
    if (status == 0) {
        var text = "Welcome to Plastic Surgery! Which coupon would you like to use?";
        for (var i = 0; i < SERVICES.length; i++) {
            text += "\\r\\n#L" + i + "##i" + SERVICES[i][0] + "# " + SERVICES[i][1] + "#l";
        }
        cm.sendSimple(text);
    } else if (status == 1) {
        service = selection;
        var s = SERVICES[service];
        if (!cm.haveItem(s[0])) {
            noCoupon(s[0]);
            cm.dispose();
        } else if (s[2] == "random-face") {
            styles = cm.beautyList("face", "mystery");
            if (styles.length == 0) {
                cm.sendOk("Sorry, there are no faces available for you here at the moment.");
                cm.dispose();
            } else {
                cm.sendYesNo("This will use up a #b#t" + s[0] + "##k and change your face to a random one. Is that all right?");
            }
        } else {
            styles = s[2] == "pick-face" ? cm.beautyList("face", "signature") : cm.beautyColours("face");
            cm.sendStyle("Take your time and pick the one you like.", styles);
        }
    } else if (status == 2) {
        var s = SERVICES[service];
        if (s[2] == "random-face") {
            finish(s[0], cm.setFace, styles[Math.floor(Math.random() * styles.length)], "Enjoy your new face!");
        } else {
            finish(s[0], cm.setFace, styles[selection], "Enjoy your new look!");
        }
        cm.dispose();
    } else {
        cm.dispose();
    }
}
`;

const SKIN = `${COMMON}
var COUPON = 5153000;
var SKINS = [0, 1, 2, 3, 4, 5, 7, 8, 9];   // Light, Tan, Brown, Pale, Ashen, Ghostly, Alabaster, Clay, Green

function action(mode, type, selection) {
    if (mode < 1) {
        cm.dispose();
        return;
    }
    status++;
    if (status == 0) {
        if (!cm.haveItem(COUPON)) {
            noCoupon(COUPON);
            cm.dispose();
            return;
        }
        styles = [];
        for (var i = 0; i < SKINS.length; i++) {
            if (SKINS[i] != cm.getPlayer().getSkinColor().getId()) styles.push(SKINS[i]);
        }
        cm.sendStyle("With a #b#t" + COUPON + "##k I can change your skin to any color you like. Take your time and pick one.", styles);
    } else if (status == 1) {
        finish(COUPON, cm.setSkin, styles[selection], "Enjoy your new look!");
        cm.dispose();
    } else {
        cm.dispose();
    }
}
`;

const BODY = { hair: HAIR, face: FACE, skin: SKIN };
for (const [id, name, kind] of NPCS) {
  const file = new URL(`../scripts/npc/${id}.js`, import.meta.url);
  fs.writeFileSync(file, `// Classic NPC ${id} ${name}: a ${kind} salon (generated by tools/classic-beauty-npcs.mjs; the styles are in the beauty_lists table)\n${BODY[kind]}`);
  console.log('wrote', id, name, kind);
}
