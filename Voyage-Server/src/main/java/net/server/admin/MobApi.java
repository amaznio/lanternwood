package net.server.admin;

import com.sun.net.httpserver.HttpExchange;
import provider.Data;
import provider.DataProvider;
import provider.DataProviderFactory;
import provider.DataTool;
import provider.wz.WZFiles;
import server.ItemInformationProvider;
import server.life.MonsterDropEntry;
import server.life.MonsterInformationProvider;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The monster database the website shows: every monster with its picture, name, level and the maps it spawns on (and
 * how many of it each map has), and what one drops. Read-only and public: nothing here is a player's or the admin's,
 * it is all the game data. The list is made once, the first time it is asked for, from the maps' own life entries.
 */
final class MobApi {
    private static final Pattern MAP_FILE = Pattern.compile("(\\d{9})\\.img\\.json");
    private static final Object LOCK = new Object();
    private static CompletableFuture<byte[]> list;
    private static final Map<Integer, Optional<Path>> PICTURES = new ConcurrentHashMap<>();
    private static final Map<Integer, Optional<Path>> ICONS = new ConcurrentHashMap<>();

    private MobApi() {
    }

    static void handle(HttpExchange ex, String route, String method) throws IOException {
        if (!method.equals("GET")) {
            AdminServer.json(ex, 405, Map.of("error", "Not here."));
            return;
        }
        switch (route) {
            case "/public/mobs" -> mobs(ex);
            case "/public/mobs/drops" -> drops(ex);
            case "/public/mobs/image" -> picture(ex, false);
            case "/public/mobs/icon" -> picture(ex, true);
            default -> AdminServer.json(ex, 404, Map.of("error", "Not here."));
        }
    }

    private static int id(HttpExchange ex) {
        long asked = AdminServer.number(AdminServer.query(ex, "id"));
        if (asked <= 0 || asked > 99_999_999L) {
            throw new IllegalArgumentException("Which monster?");
        }
        return (int) asked;
    }

    private static void mobs(HttpExchange ex) throws IOException {
        CompletableFuture<byte[]> made;
        synchronized (LOCK) {
            if (list == null) {
                list = CompletableFuture.supplyAsync(MobApi::build);
            }
            made = list;
        }
        try {
            byte[] body = made.get(180, TimeUnit.SECONDS);
            ex.getResponseHeaders().set("Cache-Control", "public, max-age=600");
            AdminServer.send(ex, 200, "application/json; charset=utf-8", body);
        } catch (Exception e) {
            synchronized (LOCK) {
                if (list == made && made.isCompletedExceptionally()) {
                    list = null;   // (made again next time)
                }
            }
            AdminServer.json(ex, 503, Map.of("error", "The monster list is not ready."));
        }
    }

    /** Every monster with a name, by level: its id, name, level, whether it is a boss, and the maps it is on. */
    private static byte[] build() {
        Map<Integer, Map<Integer, Integer>> spawns = new HashMap<>();   // monster -> map -> how many
        Map<Integer, String> places = new HashMap<>();   // the maps that have a place name, by id: "Street: Place"
        Data groups = DataProviderFactory.getDataProvider(WZFiles.STRING).getData("Map.img");
        for (Data group : groups) {
            for (Data map : group) {
                try {
                    String place = DataTool.getString(map.getChildByPath("mapName"), ""), street = DataTool.getString(map.getChildByPath("streetName"), "");
                    if (!place.isEmpty() || !street.isEmpty()) {
                        places.put(Integer.parseInt(map.getName()), street.isEmpty() || street.equals(place) ? place : place.isEmpty() ? street : street + ": " + place);
                    }
                } catch (NumberFormatException e) {
                    // not a map
                }
            }
        }
        DataProvider maps = DataProviderFactory.getDataProvider(WZFiles.MAP);
        Set<Integer> seen = new HashSet<>();
        for (Path root : new Path[] {DataProviderFactory.customsFolder(), DataProviderFactory.assetsFolder()}) {
            if (root == null) {
                continue;
            }
            Path base = root.resolve("Map/Map");
            if (!Files.isDirectory(base)) {
                continue;
            }
            try (var areas = Files.list(base)) {
                for (Path area : (Iterable<Path>) areas.filter(Files::isDirectory)::iterator) {
                    try (var files = Files.list(area)) {
                        for (Path file : (Iterable<Path>) files::iterator) {
                            Matcher m = MAP_FILE.matcher(file.getFileName().toString());
                            if (!m.matches() || !seen.add(Integer.parseInt(m.group(1)))) {
                                continue;
                            }
                            int map = Integer.parseInt(m.group(1));
                            if (!places.containsKey(map)) {
                                continue;   // not a place a player can name: tests, events, scripted rooms
                            }
                            Data data = maps.getData("Map/Map" + (map / 100_000_000) + "/" + m.group(1) + ".img");
                            Data life = data == null ? null : data.getChildByPath("life");
                            if (life == null) {
                                continue;
                            }
                            for (Data entry : life) {
                                if ("m".equals(DataTool.getString(entry.getChildByPath("type"), ""))) {
                                    int mob = DataTool.getIntConvert("id", entry, 0);
                                    if (mob > 0) {
                                        spawns.computeIfAbsent(mob, k -> new HashMap<>()).merge(map, 1, Integer::sum);
                                    }
                                }
                            }
                        }
                    }
                }
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }
        DataProvider mobData = DataProviderFactory.getDataProvider(WZFiles.MOB);
        Data names = DataProviderFactory.getDataProvider(WZFiles.STRING).getData("Mob.img");
        List<Map<String, Object>> out = new ArrayList<>();
        for (Data entry : names) {
            int id;
            try {
                id = Integer.parseInt(entry.getName());
            } catch (NumberFormatException e) {
                continue;
            }
            String name = DataTool.getString(entry.getChildByPath("name"), "");
            Data mob = mobData.getData(String.format("%07d.img", id));
            if (name.isBlank() || mob == null) {
                continue;
            }
            Data info = mob.getChildByPath("info");
            List<Map<String, Object>> on = new ArrayList<>();
            for (Map.Entry<Integer, Integer> where : spawns.getOrDefault(id, Map.of()).entrySet()) {
                on.add(Map.of("id", where.getKey(), "name", places.get(where.getKey()), "count", where.getValue()));
            }
            on.sort(Comparator.comparingInt((Map<String, Object> w) -> -(Integer) w.get("count")).thenComparing(w -> (String) w.get("name")));
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", id);
            row.put("name", name);
            row.put("level", DataTool.getIntConvert("level", info, 0));
            row.put("boss", DataTool.getIntConvert("boss", info, 0) > 0);
            row.put("maps", on);
            out.add(row);
        }
        out.sort(Comparator.comparingInt((Map<String, Object> r) -> (Integer) r.get("level")).thenComparing(r -> ((String) r.get("name")).toLowerCase(Locale.ROOT)));
        return net.server.admin.Json.write(Map.of("mobs", out)).getBytes(StandardCharsets.UTF_8);
    }

    private static void drops(HttpExchange ex) throws IOException {
        int id = id(ex);
        String name = MonsterInformationProvider.getInstance().getMobNameFromId(id);
        if (name == null || name.isEmpty()) {
            AdminServer.json(ex, 404, Map.of("error", "There is no such monster."));
            return;
        }
        ItemInformationProvider items = ItemInformationProvider.getInstance();
        List<Map<String, Object>> out = new ArrayList<>();
        for (MonsterDropEntry drop : MonsterInformationProvider.getInstance().retrieveDrop(id)) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("item", drop.itemId);
            row.put("name", drop.itemId == 0 ? "Mesos" : items.getName(drop.itemId) == null ? "Item " + drop.itemId : items.getName(drop.itemId));
            row.put("chance", drop.chance);
            row.put("min", drop.Minimum);
            row.put("max", drop.Maximum);
            row.put("quest", drop.questid > 0);
            out.add(row);
        }
        out.sort(Comparator.comparingInt((Map<String, Object> r) -> -(Integer) r.get("chance")).thenComparing(r -> (String) r.get("name")));
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", id);
        body.put("name", name);
        body.put("drops", out);
        ex.getResponseHeaders().set("Cache-Control", "public, max-age=600");
        AdminServer.send(ex, 200, "application/json; charset=utf-8", net.server.admin.Json.write(body).getBytes(StandardCharsets.UTF_8));
    }

    /** A monster's picture (its first standing frame, or the one it has; a monster that is another's copy shows that one) or an item's icon. */
    private static void picture(HttpExchange ex, boolean item) throws IOException {
        int id = id(ex);
        Optional<Path> file = (item ? ICONS : PICTURES).computeIfAbsent(id, k -> Optional.ofNullable(item ? iconOf(k) : pictureOf(k)));
        if (file.isEmpty()) {
            AdminServer.send(ex, 404, "text/plain; charset=utf-8", "No picture.".getBytes(StandardCharsets.UTF_8));
            return;
        }
        ex.getResponseHeaders().set("Cache-Control", "public, max-age=86400");
        AdminServer.send(ex, 200, "image/png", Files.readAllBytes(file.get()));
    }

    private static Path iconOf(int id) {
        try {
            for (Path candidate : AdminServer.iconPaths(id)) {
                if (Files.isRegularFile(candidate) && Files.size(candidate) > 100) {
                    return candidate;
                }
            }
        } catch (IOException e) {
            // none
        }
        return null;
    }

    private static Path pictureOf(int id) {
        DataProvider mobData = DataProviderFactory.getDataProvider(WZFiles.MOB);
        for (int hops = 0; hops < 4 && id > 0; hops++) {
            for (Path root : new Path[] {DataProviderFactory.customsFolder(), DataProviderFactory.assetsFolder()}) {
                if (root == null) {
                    continue;
                }
                // (a frame that is a copy of another is a one-pixel stub: the next one is the real picture)
                for (String frame : List.of("stand", "fly", "move", "hit1")) {
                    Path p = root.resolve(String.format("Mob/%07d.img/%s/0.png", id, frame));
                    try {
                        if (Files.isRegularFile(p) && Files.size(p) > 100) {
                            return p;
                        }
                    } catch (IOException e) {
                        // try the next
                    }
                }
            }
            Data mob = mobData.getData(String.format("%07d.img", id));
            id = mob == null ? 0 : DataTool.getIntConvert("link", mob.getChildByPath("info"), 0);
        }
        return null;
    }
}
