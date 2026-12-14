package server;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import tools.DatabaseConnection;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;

/**
 * The styles the MapleStory Classic World salons offer: one list per kind (hair, face), tier (mystery, signature) and
 * gender, kept in the beauty_lists table so that it can be changed (a rotation, an admin page) without touching the
 * NPC scripts. The salons are the same everywhere: a coupon works at any of them.
 * <p>
 * The table holds base styles: a hair with colour 0, a face with eye colour 0. The script puts the player's own colour
 * back (see the NPC conversation's beautyList). Read on each ask, so an edit to the table shows at once.
 */
public final class BeautyLists {
    private static final Logger log = LoggerFactory.getLogger(BeautyLists.class);

    public static final String HAIR = "hair";
    public static final String FACE = "face";
    public static final String MYSTERY = "mystery";
    public static final String SIGNATURE = "signature";

    private BeautyLists() {
    }

    /** The base styles listed for the kind, tier and gender (0 male, 1 female); empty when there are none. */
    public static List<Integer> list(String kind, String tier, int gender) {
        List<Integer> styles = new ArrayList<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(
                     "SELECT style_id FROM beauty_lists WHERE kind = ? AND tier = ? AND gender = ? ORDER BY style_id")) {
            ps.setString(1, kind);
            ps.setString(2, tier);
            ps.setInt(3, gender);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    styles.add(rs.getInt("style_id"));
                }
            }
        } catch (SQLException e) {
            log.warn("Could not read the beauty list {}/{}/{}", kind, tier, gender, e);
        }
        return styles;
    }

    /** Every style of every list, as {kind (0 hair, 1 face), tier (0 mystery, 1 signature), gender, style id}: what the Cash Shop shows when a coupon is picked. */
    public static List<int[]> all() {
        List<int[]> rows = new ArrayList<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT kind, tier, gender, style_id FROM beauty_lists ORDER BY kind, tier, gender, style_id");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                rows.add(new int[]{HAIR.equals(rs.getString("kind")) ? 0 : 1, MYSTERY.equals(rs.getString("tier")) ? 0 : 1, rs.getInt("gender"), rs.getInt("style_id")});
            }
        } catch (SQLException e) {
            log.warn("Could not read the beauty lists", e);
        }
        return rows;
    }

    /** One of the styles at random; -1 when the list is empty. */
    public static int random(List<Integer> styles) {
        return styles.isEmpty() ? -1 : styles.get(ThreadLocalRandom.current().nextInt(styles.size()));
    }
}
