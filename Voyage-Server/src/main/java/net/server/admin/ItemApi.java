package net.server.admin;

import com.sun.net.httpserver.HttpExchange;
import provider.Data;
import provider.DataProvider;
import provider.DataProviderFactory;
import provider.DataTool;
import provider.wz.WZFiles;
import server.ItemInformationProvider;
import server.life.MonsterInformationProvider;
import tools.DatabaseConnection;
import tools.Pair;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * The item database the website shows: every item with its kind and level, and one item's stats, what it needs, and
 * where it comes from (the monsters that drop it and the shops that sell it). Read-only and public: it is all game data.
 */
final class ItemApi {
    private static final Object LOCK = new Object();
    private static byte[] list;

    private static final String[] KINDS = {"", "Equip", "Use", "Set-up", "Etc", "Cash"};
    private static final Map<Integer, String> EQUIP_TYPES = new HashMap<>();
    private static final String[][] STATS = {
            {"PAD", "Weapon attack"}, {"MAD", "Magic attack"}, {"PDD", "Weapon defense"}, {"MDD", "Magic defense"},
            {"STR", "STR"}, {"DEX", "DEX"}, {"INT", "INT"}, {"LUK", "LUK"}, {"MHP", "Max HP"}, {"MMP", "Max MP"},
            {"ACC", "Accuracy"}, {"EVA", "Avoidability"}, {"Speed", "Speed"}, {"Jump", "Jump"},
    };

    static {
        String[] types = {"100 Hat", "101 Face accessory", "102 Eye accessory", "103 Earrings", "104 Top", "105 Overall", "106 Bottom",
                "107 Shoes", "108 Gloves", "109 Shield", "110 Cape", "111 Ring", "112 Pendant", "113 Belt", "130 One-handed sword",
                "131 One-handed axe", "132 One-handed blunt weapon", "133 Dagger", "137 Wand", "138 Staff", "140 Two-handed sword",
                "141 Two-handed axe", "142 Two-handed blunt weapon", "143 Spear", "144 Polearm", "145 Bow", "146 Crossbow", "147 Claw",
                "148 Knuckle", "149 Gun", "180 Pet equipment", "181 Pet equipment", "182 Pet equipment", "183 Pet equipment"};
        for (String t : types) {
            EQUIP_TYPES.put(Integer.parseInt(t.substring(0, 3)), t.substring(4));
        }
    }

    private ItemApi() {
    }

    static void handle(HttpExchange ex, String route, String method) throws IOException {
        if (!method.equals("GET")) {
            AdminServer.json(ex, 405, Map.of("error", "Not here."));
            return;
        }
        switch (route) {
            case "/public/items" -> list(ex);
            case "/public/items/info" -> info(ex);
            case "/public/items/icon" -> MobApi.handle(ex, "/public/mobs/icon", "GET");
            case "/public/items/npc" -> npcPicture(ex);
            default -> AdminServer.json(ex, 404, Map.of("error", "Not here."));
        }
    }

    private static String kind(int id) {
        int k = id / 1_000_000;
        return k >= 1 && k < KINDS.length ? KINDS[k] : "Other";
    }

    private static String type(int id) {
        return id / 1_000_000 == 1 ? EQUIP_TYPES.getOrDefault(id / 10_000, "Equipment") : kind(id);
    }

    private static String jobNames(int bits) {
        List<String> out = new ArrayList<>();
        String[] names = {"Warrior", "Magician", "Bowman", "Thief", "Pirate"};
        for (int i = 0; i < names.length; i++) {
            if ((bits & (1 << i)) != 0) {
                out.add(names[i]);
            }
        }
        return String.join(", ", out);
    }

    private static Map<Integer, Integer> counts(String sql) {
        Map<Integer, Integer> out = new HashMap<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement(sql);
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                out.put(rs.getInt(1), rs.getInt(2));
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return out;
    }

    /**
     * How many monsters drop each item. Only monsters of the world count (the same ones the item's page lists): the
     * drop table can also hold rows for monsters this game does not have.
     */
    private static Map<Integer, Integer> droppedBy() {
        DataProvider mobData = DataProviderFactory.getDataProvider(WZFiles.MOB);
        MonsterInformationProvider mobs = MonsterInformationProvider.getInstance();
        Map<Integer, Boolean> real = new HashMap<>();   // dropper -> is it a monster of the world
        Map<Integer, java.util.Set<Integer>> byItem = new HashMap<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT DISTINCT itemid, dropperid FROM drop_data WHERE itemid > 0");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                int mob = rs.getInt(2);
                if (real.computeIfAbsent(mob, m -> {
                    String name = mobs.getMobNameFromId(m);
                    return name != null && !name.isBlank() && mobData.getData(String.format("%07d.img", m)) != null;
                })) {
                    byItem.computeIfAbsent(rs.getInt(1), k -> new java.util.HashSet<>()).add(mob);
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        Map<Integer, Integer> out = new HashMap<>();
        byItem.forEach((item, droppers) -> out.put(item, droppers.size()));
        return out;
    }

    private static void list(HttpExchange ex) throws IOException {
        byte[] body;
        synchronized (LOCK) {
            if (list == null) {
                list = buildList();
            }
            body = list;
        }
        ex.getResponseHeaders().set("Cache-Control", "public, max-age=600");
        AdminServer.send(ex, 200, "application/json; charset=utf-8", body);
    }

    /** How many shops sell each item, counting only the NPCs that exist in the world (as the item's page does). */
    private static Map<Integer, Integer> soldIn() {
        Data npcNames = DataProviderFactory.getDataProvider(WZFiles.STRING).getData("Npc.img");
        Map<Integer, Integer> out = new HashMap<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT DISTINCT i.itemid, s.shopid, s.npcid FROM shopitems i JOIN shops s ON s.shopid = i.shopid");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Data entry = npcNames == null ? null : npcNames.getChildByPath(String.valueOf(rs.getInt("npcid")));
                if (entry != null && !DataTool.getString(entry.getChildByPath("name"), "").isBlank()) {
                    out.merge(rs.getInt("itemid"), 1, Integer::sum);
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return out;
    }

    private static byte[] buildList() {
        ItemInformationProvider items = ItemInformationProvider.getInstance();
        Map<Integer, Integer> droppedBy = droppedBy();
        Map<Integer, Integer> soldIn = soldIn();
        List<Map<String, Object>> out = new ArrayList<>();
        java.util.Set<Integer> seen = new java.util.HashSet<>();
        for (Pair<Integer, String> item : items.getAllItems()) {
            int id = item.getLeft();
            if (id / 1_000_000 < 1 || id / 1_000_000 > 5 || item.getRight().isBlank() || item.getRight().equals("NO-NAME") || !seen.add(id)) {
                continue;
            }
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", id);
            row.put("name", item.getRight());
            row.put("kind", kind(id));
            row.put("type", type(id));
            Integer level = id / 1_000_000 == 1 ? items.getEquipLevelReq(id) : 0;
            row.put("level", level == null ? 0 : level);
            row.put("mobs", droppedBy.getOrDefault(id, 0));
            row.put("shops", soldIn.getOrDefault(id, 0));
            out.add(row);
        }
        out.sort(Comparator.comparingInt((Map<String, Object> r) -> (Integer) r.get("id")));
        return Json.write(Map.of("items", out)).getBytes(StandardCharsets.UTF_8);
    }

    private static void info(HttpExchange ex) throws IOException {
        long asked = AdminServer.number(AdminServer.query(ex, "id"));
        ItemInformationProvider items = ItemInformationProvider.getInstance();
        String name = asked > 0 && asked <= 99_999_999L ? items.getName((int) asked) : null;
        if (name == null || name.isBlank()) {
            AdminServer.json(ex, 404, Map.of("error", "There is no such item."));
            return;
        }
        int id = (int) asked;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", id);
        out.put("name", name);
        out.put("kind", kind(id));
        out.put("type", type(id));
        String desc = items.getDesc(id);
        out.put("description", desc == null ? "" : desc.replace("\\n", "\n").replace("\\r", ""));
        boolean equip = id / 1_000_000 == 1;
        Map<String, Integer> stats = equip ? items.getEquipStats(id) : null;
        List<Map<String, Object>> shown = new ArrayList<>();
        Map<String, Object> needs = new LinkedHashMap<>();
        if (stats != null) {
            for (String[] s : STATS) {
                int v = stats.getOrDefault(s[0], 0);
                if (v != 0) {
                    shown.add(Map.of("label", s[1], "value", v));
                }
            }
            needs.put("level", stats.getOrDefault("reqLevel", 0));
            needs.put("str", stats.getOrDefault("reqSTR", 0));
            needs.put("dex", stats.getOrDefault("reqDEX", 0));
            needs.put("int", stats.getOrDefault("reqINT", 0));
            needs.put("luk", stats.getOrDefault("reqLUK", 0));
            needs.put("fame", stats.getOrDefault("reqPOP", 0));
            needs.put("jobs", jobNames(stats.getOrDefault("reqJob", 0)));
            out.put("slots", stats.getOrDefault("tuc", 0));
        }
        out.put("stats", shown);
        out.put("requires", needs);
        int price = items.getPrice(id, 1);
        out.put("price", price > 0 ? price : null);
        out.put("cash", items.isCash(id));
        out.put("quest", items.isQuestItem(id));
        out.put("drops", drops(id));
        out.put("shops", shops(id));
        ex.getResponseHeaders().set("Cache-Control", "public, max-age=600");
        AdminServer.send(ex, 200, "application/json; charset=utf-8", Json.write(out).getBytes(StandardCharsets.UTF_8));
    }

    /** The monsters that drop it, most likely first. */
    private static List<Map<String, Object>> drops(int item) {
        DataProvider mobData = DataProviderFactory.getDataProvider(WZFiles.MOB);
        MonsterInformationProvider mobs = MonsterInformationProvider.getInstance();
        List<Map<String, Object>> out = new ArrayList<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT dropperid, chance, minimum_quantity, maximum_quantity, questid FROM drop_data WHERE itemid = ?")) {
            ps.setInt(1, item);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int mob = rs.getInt("dropperid");
                    String name = mobs.getMobNameFromId(mob);
                    Data data = name == null || name.isBlank() ? null : mobData.getData(String.format("%07d.img", mob));
                    if (data == null) {
                        continue;   // not a monster of the world
                    }
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("mob", mob);
                    row.put("name", name);
                    row.put("level", DataTool.getIntConvert("level", data.getChildByPath("info"), 0));
                    row.put("chance", rs.getInt("chance"));
                    row.put("min", rs.getInt("minimum_quantity"));
                    row.put("max", rs.getInt("maximum_quantity"));
                    row.put("quest", rs.getInt("questid") > 0);
                    out.add(row);
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        out.sort(Comparator.comparingInt((Map<String, Object> r) -> -(Integer) r.get("chance")).thenComparing(r -> ((String) r.get("name")).toLowerCase(Locale.ROOT)));
        return out;
    }

    /** The shops that sell it: the NPC that keeps each, and the price. */
    private static List<Map<String, Object>> shops(int item) {
        Data npcNames = DataProviderFactory.getDataProvider(WZFiles.STRING).getData("Npc.img");
        List<Map<String, Object>> out = new ArrayList<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT s.npcid, i.price FROM shopitems i JOIN shops s ON s.shopid = i.shopid WHERE i.itemid = ? ORDER BY i.price, s.npcid")) {
            ps.setInt(1, item);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    int npc = rs.getInt("npcid");
                    Data entry = npcNames == null ? null : npcNames.getChildByPath(String.valueOf(npc));
                    String name = entry == null ? "" : DataTool.getString(entry.getChildByPath("name"), "");
                    if (name.isBlank()) {
                        continue;   // not an NPC of the world (a shop left from another version's data)
                    }
                    Map<String, Object> row = new LinkedHashMap<>();
                    row.put("npc", npc);
                    row.put("name", name);
                    row.put("price", rs.getInt("price"));
                    out.add(row);
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return out;
    }

    /** An NPC's picture (its first standing frame), 404 when it has none. */
    private static void npcPicture(HttpExchange ex) throws IOException {
        String q = ex.getRequestURI().getQuery();
        int id = 0;
        if (q != null && q.matches("id=\\d{1,8}")) {
            id = Integer.parseInt(q.substring(3));
        }
        for (Path root : new Path[] {DataProviderFactory.customsFolder(), DataProviderFactory.assetsFolder()}) {
            if (root == null || id <= 0) {
                continue;
            }
            // (the picture is a one-pixel stub in the NPC's own folder when its canvas is kept apart)
            for (String path : new String[] {"Npc/_Canvas/%07d.img/stand/0.png", "Npc/%07d.img/stand/0.png"}) {
                Path p = root.resolve(String.format(path, id));
                if (Files.isRegularFile(p) && Files.size(p) > 100) {
                    ex.getResponseHeaders().set("Cache-Control", "public, max-age=86400");
                    AdminServer.send(ex, 200, "image/png", Files.readAllBytes(p));
                    return;
                }
            }
        }
        AdminServer.send(ex, 404, "text/plain; charset=utf-8", "No picture.".getBytes(StandardCharsets.UTF_8));
    }
}
