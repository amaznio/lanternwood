package client.inventory;

/**
 * A Palette dye on a cash equip: a hue turn and a saturation and brightness shift, packed in one int so it can be
 * stored in a column and sent in a packet. 0 is no dye (the original colours).
 *
 * Bits: 0-8 hue (0-359 degrees), 9-16 saturation + 100 (0-200), 17-24 brightness + 100 (0-200), 26 set on every dye
 * (so a dye that shifts nothing is still not 0). The client (src/items/dye.js) packs, unpacks and draws them the same way.
 */
public final class Dye {
    public static final int NONE = 0;
    private static final int MARK = 1 << 26;

    private Dye() {
    }

    /** The packed dye for these values, each brought into its range (hue wraps, saturation and brightness are -100..100). */
    public static int pack(int hue, int saturation, int brightness) {
        int h = ((hue % 360) + 360) % 360;
        int s = Math.max(-100, Math.min(100, saturation)) + 100;
        int b = Math.max(-100, Math.min(100, brightness)) + 100;
        return MARK | h | (s << 9) | (b << 17);
    }

    public static boolean isDyed(int dye) {
        return (dye & MARK) != 0;
    }

    public static int hue(int dye) {
        return dye & 0x1FF;
    }

    public static int saturation(int dye) {
        return ((dye >> 9) & 0xFF) - 100;
    }

    public static int brightness(int dye) {
        return ((dye >> 17) & 0xFF) - 100;
    }

    /** Whether a packed value from outside (a stored column, a packet) is NONE or a dye within range. */
    public static boolean isValid(int dye) {
        if (dye == NONE) {
            return true;
        }
        return isDyed(dye) && dye >> 27 == 0 && hue(dye) < 360 && ((dye >> 9) & 0xFF) <= 200 && ((dye >> 17) & 0xFF) <= 200 && ((dye >> 25) & 1) == 0;
    }
}
