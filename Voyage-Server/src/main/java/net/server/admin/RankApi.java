package net.server.admin;

import client.Character;
import com.sun.net.httpserver.HttpExchange;
import net.server.Server;
import net.server.world.World;
import tools.DatabaseConnection;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The high scores the website shows: the world's characters, highest level first (then the most experience). Public and
 * read-only, and it names only what the game shows anyway (name, job, level, fame). Game masters, bot accounts and
 * banned accounts are left out. The list is kept for half a minute.
 */
final class RankApi {
    private static final long KEEP_MS = 30_000;
    /** The most characters one answer holds. */
    private static final int MAX = 2000;
    private static final Object LOCK = new Object();
    private static byte[] cached;
    private static long cachedAt;

    private RankApi() {
    }

    static void handle(HttpExchange ex, String method) throws IOException {
        if (!method.equals("GET")) {
            AdminServer.json(ex, 405, Map.of("error", "Not here."));
            return;
        }
        byte[] body;
        synchronized (LOCK) {
            if (cached == null || System.currentTimeMillis() - cachedAt > KEEP_MS) {
                cached = Json.write(Map.of("characters", characters())).getBytes(StandardCharsets.UTF_8);
                cachedAt = System.currentTimeMillis();
            }
            body = cached;
        }
        ex.getResponseHeaders().set("Cache-Control", "public, max-age=30");
        AdminServer.send(ex, 200, "application/json; charset=utf-8", body);
    }

    /** What every character wears, in one read: character id to {item id, position}. */
    private static Map<Integer, List<int[]>> worn() {
        Map<Integer, List<int[]>> out = new HashMap<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT characterid, itemid, position FROM inventoryitems WHERE inventorytype = -1 AND characterid IS NOT NULL");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                out.computeIfAbsent(rs.getInt("characterid"), k -> new ArrayList<>()).add(new int[]{rs.getInt("itemid"), rs.getInt("position")});
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return out;
    }

    private static List<Map<String, Object>> characters() {
        Set<Integer> online = new HashSet<>();
        for (World w : Server.getInstance().getWorlds()) {
            for (Character c : w.getPlayerStorage().getAllCharacters()) {
                online.add(c.getId());
            }
        }
        List<Map<String, Object>> out = new ArrayList<>();
        Map<Integer, List<int[]>> worn = worn();
        String sql = "SELECT c.id, c.name, c.level, c.exp, c.job, c.fame, c.skincolor, c.hair, c.face, c.gender FROM characters c JOIN accounts a ON a.id = c.accountid "
                + "WHERE c.gm = 0 AND a.banned = 0 AND a.bot = 0 ORDER BY c.level DESC, c.exp DESC, c.id LIMIT " + MAX;
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            int rank = 0;
            while (rs.next()) {
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("rank", ++rank);
                row.put("name", rs.getString("name"));
                row.put("level", rs.getInt("level"));
                row.put("exp", rs.getInt("exp"));
                row.put("job", AdminServer.jobName(rs.getInt("job")));
                row.put("fame", rs.getInt("fame"));
                row.put("online", online.contains(rs.getInt("id")));
                row.put("look", PlayerApi.lookOf(rs.getInt("skincolor"), rs.getInt("hair"), rs.getInt("face"), rs.getInt("gender"), worn.getOrDefault(rs.getInt("id"), List.of())));
                out.add(row);
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return out;
    }
}
