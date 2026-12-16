package net.server.admin;

import client.Character;
import client.DefaultDates;
import client.Job;
import client.inventory.manipulator.InventoryManipulator;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import config.YamlConfig;
import constants.inventory.ItemConstants;
import constants.game.GameConstants;
import net.server.Server;
import net.server.channel.Channel;
import net.server.world.World;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import provider.DataProviderFactory;
import server.ItemInformationProvider;
import server.maps.MapFactory;
import tools.BCrypt;
import tools.DatabaseConnection;
import tools.Pair;
import tools.PacketCreator;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;

/**
 * The server's admin page, on its own port (ADMIN_PORT), behind a password (ADMIN_PASSWORD; the environment
 * variables of the same names win over config.yaml). Without a password it stays off. It shows how the server is
 * doing and who is playing (and kicks, bans and unbans them), sends a notice to everyone, restarts or shuts the server down, changes the worlds and
 * every other setting of config.yaml, and shows the console. The page itself is in the jar (resources/admin).
 */
public final class AdminServer {
    private static final Logger log = LoggerFactory.getLogger(AdminServer.class);
    private static final Path CONFIG = Path.of("config.yaml");
    private static final long SESSION_MS = 12L * 60 * 60 * 1000, LOCK_MS = 60_000;
    private static final int TRIES = 5, BODY_MAX = 1 << 20;
    /** The exit code that asks whatever started the server (container/start.sh) to start it again. */
    public static final int RESTART_CODE = 75;
    private static final Map<String, Long> sessions = new ConcurrentHashMap<>();
    private static final Map<String, long[]> fails = new ConcurrentHashMap<>();
    private static final long STARTED = System.currentTimeMillis();
    private static HttpServer http;

    private AdminServer() {
    }

    private static String setting(String key, String fromFile) {
        String env = System.getenv(key);
        return env != null && !env.isBlank() ? env : fromFile == null ? "" : fromFile;
    }

    /** The admin page's password, and the admin account's when it is first made (AdminAccount). */
    static String password() {
        return setting("ADMIN_PASSWORD", YamlConfig.config.server.ADMIN_PASSWORD);
    }

    /** Whether the admin page is to run: a port and a password. Its console is kept from the start when it is. */
    public static boolean wanted() {
        return port() > 0 && !password().isEmpty();
    }

    private static int port() {
        try {
            return Integer.parseInt(setting("ADMIN_PORT", String.valueOf(YamlConfig.config.server.ADMIN_PORT)).trim());
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    public static synchronized void start() {
        if (http != null) {
            return;
        }
        if (port() <= 0) {
            return;
        }
        if (password().isEmpty()) {
            log.warn("The admin page is off: it has a port ({}) but no password. Set ADMIN_PASSWORD in config.yaml or the environment.", port());
            return;
        }
        String host = setting("ADMIN_HOST", YamlConfig.config.server.ADMIN_HOST);
        try {
            http = HttpServer.create(new InetSocketAddress(host.isEmpty() ? "0.0.0.0" : host, port()), 0);
        } catch (IOException e) {
            log.error("The admin page could not start on port {}", port(), e);
            return;
        }
        http.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        http.createContext("/", AdminServer::handle);
        http.start();
        log.info("Admin page on http://{}:{}/", host.isEmpty() ? "0.0.0.0" : host, port());
    }

    // ---------------------------------------------------------------- answering
    private static void handle(HttpExchange ex) {
        try (ex) {
            String path = ex.getRequestURI().getPath();
            if (path.startsWith("/api/")) {
                api(ex, path.substring(4));
                return;
            }
            String name = path.equals("/") ? "index.html" : path.substring(1);
            if (!name.matches("[a-z]+\\.(html|js|css)")) {
                send(ex, 404, "text/plain; charset=utf-8", "Not here.".getBytes(StandardCharsets.UTF_8));
                return;
            }
            byte[] body;
            try (InputStream in = AdminServer.class.getResourceAsStream("/admin/" + name)) {
                if (in == null) {
                    send(ex, 404, "text/plain; charset=utf-8", "Not here.".getBytes(StandardCharsets.UTF_8));
                    return;
                }
                body = in.readAllBytes();
            }
            String type = name.endsWith(".html") ? "text/html" : name.endsWith(".js") ? "text/javascript" : "text/css";
            ex.getResponseHeaders().set("Cache-Control", "no-cache");
            send(ex, 200, type + "; charset=utf-8", body);
        } catch (Exception e) {
            log.error("Admin page: {} {}", ex.getRequestMethod(), ex.getRequestURI(), e);
        }
    }

    private static void api(HttpExchange ex, String route) throws IOException {
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        String method = ex.getRequestMethod();
        try {
            // the bot service: its own key, no admin sign-in
            if (route.equals("/bots") || route.startsWith("/bots/")) {
                BotApi.handle(ex, route, method);
                return;
            }
            // what the homepage shows: no sign-in, nothing but numbers anyone may see
            if (route.equals("/public/status") && method.equals("GET")) {
                publicStatus(ex);
                return;
            }
            // the high scores on the homepage: the game's characters, read-only
            if (route.equals("/public/rankings")) {
                RankApi.handle(ex, method);
                return;
            }
            // the item database on the homepage: the game data, read-only
            if (route.startsWith("/public/items")) {
                ItemApi.handle(ex, route, method);
                return;
            }
            // the monster database on the homepage: the game data, read-only
            if (route.startsWith("/public/mobs")) {
                MobApi.handle(ex, route, method);
                return;
            }
            // a player's own account from the homepage: its own sign-in, nothing of the admin's
            if (route.startsWith("/public/account/")) {
                PlayerApi.handle(ex, route, method);
                return;
            }
            if (route.equals("/session")) {
                json(ex, 200, Map.of("in", signedIn(ex), "password", true));
                return;
            }
            if (!method.equals("GET") && !"1".equals(ex.getRequestHeaders().getFirst("X-Voyage-Admin"))) {
                json(ex, 403, Map.of("error", "not from the admin page"));
                return;
            }
            if (route.equals("/login") && method.equals("POST")) {
                login(ex);
                return;
            }
            if (route.equals("/logout") && method.equals("POST")) {
                String id = cookie(ex);
                if (id != null) {
                    sessions.remove(id);
                }
                ex.getResponseHeaders().add("Set-Cookie", "voyage_server_admin=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0");
                json(ex, 200, Map.of("in", false));
                return;
            }
            if (!signedIn(ex)) {
                json(ex, 401, Map.of("error", "Sign in."));
                return;
            }
            switch (method + " " + route) {
                case "GET /status" -> json(ex, 200, status());
                case "GET /players" -> json(ex, 200, players(ex));
                case "POST /players/kick" -> kick(ex, body(ex));
                case "POST /players/ban" -> ban(ex, body(ex));
                case "POST /players/unban" -> unban(ex, body(ex));
                case "POST /players/gm" -> gmLevel(ex, body(ex));
                case "POST /players/give" -> give(ex, body(ex));
                case "GET /items" -> json(ex, 200, items(ex));
                case "GET /item-icon" -> itemIcon(ex);
                case "GET /item-kinds" -> json(ex, 200, itemKinds());
                case "POST /accounts" -> newAccount(ex, body(ex));
                case "GET /settings" -> json(ex, 200, Map.of("file", CONFIG.toAbsolutePath().normalize().toString(), "settings", AdminSettings.read(CONFIG)));
                case "PUT /settings" -> {
                    int n = AdminSettings.write(CONFIG, body(ex));
                    if (n > 0) {
                        log.warn("Admin page: {} line{} of config.yaml changed", n, n == 1 ? "" : "s");
                    }
                    json(ex, 200, Map.of("changed", n, "settings", AdminSettings.read(CONFIG)));
                }
                case "GET /log" -> json(ex, 200, AdminLog.after(number(query(ex, "after"))));
                case "POST /notice" -> notice(ex, body(ex));
                case "POST /control" -> control(ex, body(ex));
                default -> json(ex, 404, Map.of("error", "No such thing."));
            }
        } catch (IllegalArgumentException e) {
            json(ex, 400, Map.of("error", e.getMessage()));
        } catch (Exception e) {
            log.error("Admin page: {} {}", method, route, e);
            json(ex, 500, Map.of("error", "Something went wrong on the server: " + e.getMessage()));
        }
    }

    // ---------------------------------------------------------------- signing in
    private static byte[] digest(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String ip(HttpExchange ex) {
        return ex.getRemoteAddress().getAddress().getHostAddress();
    }

    private static void login(HttpExchange ex) throws IOException {
        String ip = ip(ex);
        long now = System.currentTimeMillis();
        long[] f = fails.get(ip);
        if (f != null && f[0] >= TRIES && now - f[1] < LOCK_MS) {
            json(ex, 429, Map.of("error", "Too many tries. Wait a minute."));
            return;
        }
        Object given = body(ex).get("password");
        if (!MessageDigest.isEqual(digest(given instanceof String s ? s : ""), digest(password()))) {
            fails.put(ip, new long[] {(f != null && now - f[1] < LOCK_MS ? f[0] : 0) + 1, now});
            log.warn("Admin page: a wrong password from {}", ip);
            json(ex, 401, Map.of("error", "Wrong password."));
            return;
        }
        fails.remove(ip);
        byte[] raw = new byte[32];
        new SecureRandom().nextBytes(raw);
        String id = HexFormat.of().formatHex(raw);
        sessions.put(id, now + SESSION_MS);
        sessions.values().removeIf(until -> until < now);
        ex.getResponseHeaders().add("Set-Cookie", "voyage_server_admin=" + id + "; HttpOnly; SameSite=Strict; Path=/; Max-Age=" + SESSION_MS / 1000);
        log.info("Admin page: signed in from {}", ip);
        json(ex, 200, Map.of("in", true));
    }

    private static String cookie(HttpExchange ex) {
        for (String header : ex.getRequestHeaders().getOrDefault("Cookie", List.of())) {
            for (String part : header.split(";")) {
                String[] kv = part.trim().split("=", 2);
                if (kv.length == 2 && kv[0].equals("voyage_server_admin")) {
                    return kv[1];
                }
            }
        }
        return null;
    }

    private static boolean signedIn(HttpExchange ex) {
        String id = cookie(ex);
        Long until = id != null ? sessions.get(id) : null;
        return until != null && until > System.currentTimeMillis();
    }

    // ---------------------------------------------------------------- what it shows and does
    private static Map<String, Object> status() {
        Server server = Server.getInstance();
        List<Map<String, Object>> worlds = new ArrayList<>();
        int online = 0;
        for (World w : server.getWorlds()) {
            List<Map<String, Object>> channels = new ArrayList<>();
            for (Channel ch : w.getChannels()) {
                channels.add(Map.of("id", ch.getId(), "players", ch.getPlayerStorage().getAllCharacters().size()));
            }
            int players = w.getPlayerStorage().getAllCharacters().size();
            online += players;
            Map<String, Object> world = new LinkedHashMap<>();
            world.put("id", w.getId());
            world.put("name", w.getId() < GameConstants.WORLD_NAMES.length ? GameConstants.WORLD_NAMES[w.getId()] : "World " + w.getId());
            world.put("players", players);
            world.put("channels", channels);
            worlds.add(world);
        }
        Runtime rt = Runtime.getRuntime();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("online", server.isOnline());
        out.put("since", STARTED);
        out.put("players", online);
        out.put("bots", BotApi.online());
        out.put("worlds", worlds);
        out.put("memory", Map.of("used", rt.totalMemory() - rt.freeMemory(), "max", rt.maxMemory()));
        out.put("assets", String.valueOf(DataProviderFactory.assetsFolder()));
        out.put("customs", String.valueOf(DataProviderFactory.customsFolder()));
        return out;
    }

    /**
     * What the server's homepage shows, for anyone: how many players are in the game (bots are not players) and the
     * first world's rates. It sends nothing else, and may be read by a page on another address.
     */
    private static void publicStatus(HttpExchange ex) throws IOException {
        Server server = Server.getInstance();
        int total = 0;
        for (World w : server.getWorlds()) {
            total += w.getPlayerStorage().getAllCharacters().size();
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("up", server.isOnline());
        out.put("online", Math.max(0, total - BotApi.online()));
        List<World> worlds = server.getWorlds();
        if (!worlds.isEmpty()) {
            World first = worlds.get(0);
            out.put("rates", Map.of("exp", first.getExpRate(), "meso", first.getMesoRate(), "drop", first.getDropRate()));
        }
        ex.getResponseHeaders().set("Access-Control-Allow-Origin", "*");
        ex.getResponseHeaders().set("Cache-Control", "public, max-age=10");
        json(ex, 200, out);
    }

    private static String words(String name) {
        String s = name.toLowerCase(Locale.ROOT).replace('_', ' ');
        return s.isEmpty() ? s : java.lang.Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    /** A character on the Players tab: from the database, with what the game knows now when it is online. */
    private record Row(String name, String account, int level, int job, int map, String mapName, int world, int channel,
                       int gm, boolean online, boolean banned, String reason, Long seen, Long until, boolean bot) {}

    private static final List<String> SORTS = List.of("name", "account", "level", "job", "map", "world", "channel", "status", "seen");

    /**
     * Every character, online or not, for the Players tab: those matching the search ({@code q}, part of a character's
     * or account's name) and the filters ({@code status} online, offline or banned; {@code world}; {@code job} class;
     * {@code gm} yes or no; levels {@code min} to {@code max}), sorted by {@code sort} ({@code dir} asc or desc), one
     * {@code page} of {@code size} at a time. A character in the game shows what the game knows now (its level, job and
     * map may not be saved yet).
     */
    private static Map<String, Object> players(HttpExchange ex) throws SQLException {
        String q = text(query(ex, "q"), 30).toLowerCase(Locale.ROOT);
        String status = text(query(ex, "status"), 10), world = text(query(ex, "world"), 5), job = text(query(ex, "job"), 10);
        String gm = text(query(ex, "gm"), 5), sort = text(query(ex, "sort"), 10);
        long min = number(query(ex, "min")), max = number(query(ex, "max"));
        boolean desc = "desc".equals(query(ex, "dir"));
        long given = number(query(ex, "size"));
        int size = (int) (given <= 0 ? 50 : Math.min(200, given));
        if (!SORTS.contains(sort)) {
            sort = "status";
        }

        Map<Integer, Character> live = new HashMap<>();
        for (World w : Server.getInstance().getWorlds()) {
            for (Character c : w.getPlayerStorage().getAllCharacters()) {
                live.put(c.getId(), c);
            }
        }
        List<Row> all = new ArrayList<>();
        Map<Integer, String> mapNames = new HashMap<>();
        long now = System.currentTimeMillis();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT c.id, c.name, c.level, c.job, c.map, c.world, c.gm, c.lastLogoutTime, c.createdate, a.name, a.banned, a.banreason, a.tempban, a.bot FROM characters c JOIN accounts a ON a.id = c.accountid");
             ResultSet rs = ps.executeQuery()) {
            while (rs.next()) {
                Character c = live.get(rs.getInt(1));
                String account = Objects.toString(rs.getString(10), "");
                // banned for good, or until a time still to come (then `until` is when it ends)
                Timestamp tempban = rs.getTimestamp(13);
                Long until = rs.getInt(11) != 1 && tempban != null && tempban.getTime() > now ? tempban.getTime() : null;
                boolean banned = rs.getInt(11) == 1 || until != null;
                String reason = banned ? Objects.toString(rs.getString(12), "") : "";
                boolean bot = rs.getInt(14) == 1;
                if (c != null) {
                    all.add(new Row(c.getName(), account, c.getLevel(), c.getJob() != null ? c.getJob().getId() : rs.getInt(4),
                            c.getMapId(), c.getMap() != null ? c.getMap().getMapName() : "", c.getWorld(),
                            c.getClient() != null ? c.getClient().getChannel() : 0, c.gmLevel(), true, banned, reason, null, until, bot));
                } else {
                    // a character that never logged out still has the column's default, from before it was made
                    Timestamp out = rs.getTimestamp(8), made = rs.getTimestamp(9);
                    Long seen = out != null && (made == null || !out.before(made)) ? out.getTime() : null;
                    int map = rs.getInt(5);
                    all.add(new Row(rs.getString(2), account, rs.getInt(3), rs.getInt(4), map,
                            mapNames.computeIfAbsent(map, MapFactory::loadPlaceName), rs.getInt(6), 0, rs.getInt(7), false,
                            banned, reason, seen, until, bot));
                }
            }
        }

        List<Row> rows = new ArrayList<>();
        for (Row r : all) {
            boolean keep = (q.isEmpty() || r.name().toLowerCase(Locale.ROOT).contains(q) || r.account().toLowerCase(Locale.ROOT).contains(q))
                    && switch (status) {
                        case "online" -> r.online();
                        case "offline" -> !r.online();
                        case "banned" -> r.banned();
                        default -> true;
                    }
                    && (world.isEmpty() || world.equals(String.valueOf(r.world())))
                    && (job.isEmpty() || job.equals(jobClass(r.job())))
                    && switch (gm) {
                        case "yes" -> r.gm() > 0;
                        case "no" -> r.gm() == 0;
                        default -> true;
                    }
                    && (min <= 0 || r.level() >= min) && (max <= 0 || r.level() <= max);
            if (keep) {
                rows.add(r);
            }
        }
        Comparator<Row> by = switch (sort) {
            case "name" -> Comparator.comparing((Row r) -> r.name().toLowerCase(Locale.ROOT));
            case "account" -> Comparator.comparing((Row r) -> r.account().toLowerCase(Locale.ROOT));
            case "level" -> Comparator.comparingInt(Row::level);
            case "job" -> Comparator.comparing((Row r) -> jobName(r.job()).toLowerCase(Locale.ROOT));
            case "map" -> Comparator.comparing((Row r) -> r.mapName().toLowerCase(Locale.ROOT)).thenComparingInt(Row::map);
            case "world" -> Comparator.comparingInt(Row::world);
            case "channel" -> Comparator.comparingInt(Row::channel);
            case "seen" -> Comparator.comparingLong((Row r) -> r.online() ? Long.MAX_VALUE : r.seen() == null ? Long.MIN_VALUE : r.seen());
            default -> Comparator.comparingInt((Row r) -> r.online() ? 0 : r.banned() ? 2 : 1);   // online, offline, banned
        };
        if (desc) {
            by = by.reversed();
        }
        rows.sort(by.thenComparing((Row r) -> r.name().toLowerCase(Locale.ROOT)));

        int pages = Math.max(1, (rows.size() + size - 1) / size);
        int page = (int) Math.min(Math.max(0, number(query(ex, "page"))), pages - 1);
        List<Map<String, Object>> list = new ArrayList<>();
        for (Row r : rows.subList(page * size, Math.min(rows.size(), (page + 1) * size))) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", r.name());
            m.put("account", r.account());
            m.put("level", r.level());
            m.put("job", jobName(r.job()));
            m.put("map", r.map());
            m.put("mapName", r.mapName());
            m.put("world", worldName(r.world()));
            m.put("channel", r.channel());
            m.put("gm", r.gm());
            m.put("online", r.online());
            m.put("banned", r.banned());
            m.put("reason", r.reason());
            m.put("seen", r.seen());
            m.put("until", r.until());
            m.put("bot", r.bot());
            list.add(m);
        }
        Set<Integer> worldIds = new java.util.TreeSet<>();
        for (World w : Server.getInstance().getWorlds()) {
            worldIds.add(w.getId());
        }
        for (Row r : all) {
            worldIds.add(r.world());
        }
        List<Map<String, Object>> worlds = new ArrayList<>();
        for (int id : worldIds) {
            worlds.add(Map.of("id", id, "name", worldName(id)));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("characters", all.size());
        out.put("online", all.stream().filter(Row::online).count());
        out.put("banned", all.stream().filter(Row::banned).count());
        out.put("total", rows.size());
        out.put("page", page);
        out.put("size", size);
        out.put("worlds", worlds);
        out.put("players", list);
        return out;
    }

    private static String text(String s, int most) {
        String t = s == null ? "" : s.trim();
        return t.length() > most ? t.substring(0, most) : t;
    }

    static String jobName(int id) {
        Job job = Job.getById(id);
        return job != null ? words(job.name()) : "";
    }

    /** The class a job belongs to: Cygnus Knights and Aran count with the class they fight as. */
    private static String jobClass(int id) {
        int branch = id % 1000;
        if (branch == 0) {
            return "beginner";
        }
        return switch (branch / 100) {
            case 1 -> "warrior";
            case 2 -> "magician";
            case 3 -> "bowman";
            case 4 -> "thief";
            case 5 -> "pirate";
            case 9 -> "gm";
            default -> "";
        };
    }

    private static String worldName(int id) {
        return id >= 0 && id < GameConstants.WORLD_NAMES.length ? GameConstants.WORLD_NAMES[id] : String.valueOf(id);
    }

    /** A character in the game by its name, or null. */
    private static Character online(String name) {
        for (World w : Server.getInstance().getWorlds()) {
            Character c = w.getPlayerStorage().getCharacterByName(name);
            if (c != null) {
                return c;
            }
        }
        return null;
    }

    private static String nameIn(Map<String, Object> body) {
        Object name = body.get("name");
        if (!(name instanceof String s) || s.isBlank() || s.length() > 13) {
            throw new IllegalArgumentException("Which character?");
        }
        return s.trim();
    }

    /**
     * Disconnects a player: tells them they were kicked (the game's notice for being cut off), logs the character out
     * and closes their connection, so their game ends too.
     */
    private static void kick(HttpExchange ex, Map<String, Object> body) throws IOException {
        String name = nameIn(body);
        Character c = online(name);
        if (c == null) {
            throw new IllegalArgumentException(name + " is not in the game.");
        }
        c.sendPacket(PacketCreator.sendPolice("You have been kicked from the server."));
        dropConnection(c.getClient());
        log.warn("Admin page: kicked {}", c.getName());
        json(ex, 200, Map.of("ok", true));
    }

    /**
     * Logs the character out and closes the connection. Client.disconnect alone only logs the character out on the
     * server: the connection stays open and the player's game keeps running as if nothing happened.
     */
    private static void dropConnection(client.Client client) {
        client.disconnect(false, false);
        client.closeSession();
    }

    /** The longest timed ban: ten years, in minutes. */
    private static final long MOST_MINUTES = 10L * 366 * 24 * 60;
    /** The game's reason for a timed ban, for its login message: "Your account has been blocked for misconduct." */
    private static final int TIMED_BAN_REASON = 7;

    /**
     * Bans a character's account (every character on it) for {@code minutes}, or for good without them. A player in
     * the game gets the game's notice for being cut off, saying for how long and why, and is disconnected; one who
     * tries to log in is told by the game when they can again. A ban for good also bans the machine ids their game
     * sent, as !ban does; a timed one doesn't, or it would outlast itself. Unlike !ban it bans no IP address: players
     * of the web client all reach the server from the address of the client's relay.
     */
    private static void ban(HttpExchange ex, Map<String, Object> body) throws IOException, SQLException {
        String name = nameIn(body);
        String given = body.get("reason") instanceof String s ? s.trim() : "";
        if (given.length() > 100 || given.contains("\n")) {
            throw new IllegalArgumentException("A reason is one line of up to 100 characters.");
        }
        Object asked = body.get("minutes");
        long minutes = asked instanceof Number n ? n.longValue() : 0;
        if (asked != null && !(asked instanceof Number n && n.doubleValue() == minutes && minutes >= 0 && minutes <= MOST_MINUTES)) {
            throw new IllegalArgumentException("A ban lasts from a minute to ten years, in whole minutes (or 0 for good).");
        }
        String length = minutes > 0 ? "for " + span(minutes) : "permanently";
        String reason = "Banned from the admin page " + length + (given.isEmpty() ? "" : ": " + given);
        Character c = online(name);
        if (minutes > 0) {
            int aid = c != null ? c.getAccountID() : Character.getAccountIdByName(name);
            if (aid <= 0) {
                throw new IllegalArgumentException("There is no character called " + name + ".");
            }
            try (Connection con = DatabaseConnection.getConnection();
                 PreparedStatement ps = con.prepareStatement("UPDATE accounts SET banreason = ?, tempban = ?, greason = ? WHERE id = ?")) {
                ps.setString(1, reason);
                ps.setTimestamp(2, new Timestamp(System.currentTimeMillis() + minutes * 60_000));
                ps.setInt(3, TIMED_BAN_REASON);
                ps.setInt(4, aid);
                ps.executeUpdate();
            }
        } else if (c != null) {
            c.getClient().banMacs();
            c.ban(reason);
        } else if (!Character.ban(name, reason, false)) {
            throw new IllegalArgumentException("There is no character called " + name + ".");
        }
        if (c != null) {
            c.sendPacket(PacketCreator.sendPolice("You have been banned " + length + "." + (given.isEmpty() ? "" : "\r\nReason: " + given)));
            dropConnection(c.getClient());
        }
        log.warn("Admin page: banned {} ({})", name, reason);
        json(ex, 200, Map.of("ok", true));
    }

    /** "1 minute", "90 minutes", "2 hours", "3 days". */
    private static String span(long minutes) {
        long n = minutes % 1440 == 0 ? minutes / 1440 : minutes % 60 == 0 ? minutes / 60 : minutes;
        String unit = minutes % 1440 == 0 ? "day" : minutes % 60 == 0 ? "hour" : "minute";
        return n + " " + unit + (n == 1 ? "" : "s");
    }

    /**
     * Lifts the ban on a character's account, timed or for good, and the machine and address bans that came with it,
     * as !unban does.
     */
    private static void unban(HttpExchange ex, Map<String, Object> body) throws IOException, SQLException {
        String name = nameIn(body);
        int aid = Character.getAccountIdByName(name);
        if (aid <= 0) {
            throw new IllegalArgumentException("There is no character called " + name + ".");
        }
        try (Connection con = DatabaseConnection.getConnection()) {
            try (PreparedStatement ps = con.prepareStatement("UPDATE accounts SET banned = IF(banned = 1, -1, banned), tempban = ? WHERE id = ?")) {
                ps.setTimestamp(1, Timestamp.valueOf(DefaultDates.getTempban()));
                ps.setInt(2, aid);
                ps.executeUpdate();
            }
            for (String table : new String[] {"ipbans", "macbans"}) {
                try (PreparedStatement ps = con.prepareStatement("DELETE FROM " + table + " WHERE aid = ?")) {
                    ps.setString(1, String.valueOf(aid));
                    ps.executeUpdate();
                }
            }
        }
        log.warn("Admin page: unbanned {}", name);
        json(ex, 200, Map.of("ok", true));
    }

    /**
     * Makes an account, for testing: a name and password the game's login box takes (it holds 12 characters), a gender,
     * and the terms already agreed, so the first login goes straight to making characters.
     */
    private static void newAccount(HttpExchange ex, Map<String, Object> body) throws IOException, SQLException {
        String name = body.get("name") instanceof String s ? s.trim() : "";
        String password = body.get("password") instanceof String s ? s : "";
        Object g = body.get("gender");
        if (!name.matches("[A-Za-z0-9]{4,12}")) {
            throw new IllegalArgumentException("An account name is 4 to 12 letters and digits.");
        }
        if (!password.matches("\\p{Graph}{4,12}")) {
            throw new IllegalArgumentException("A password is 4 to 12 letters, digits or symbols, with no spaces.");
        }
        if (!(g instanceof Number n) || (n.doubleValue() != 0 && n.doubleValue() != 1)) {
            throw new IllegalArgumentException("Which gender?");
        }
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("INSERT INTO accounts (name, password, birthday, tempban, gender, tos) VALUES (?, ?, ?, ?, ?, 1)")) {
            ps.setString(1, name);
            ps.setString(2, BCrypt.hashpw(password, BCrypt.gensalt(12)));
            ps.setDate(3, java.sql.Date.valueOf(DefaultDates.getBirthday()));
            ps.setTimestamp(4, Timestamp.valueOf(DefaultDates.getTempban()));
            ps.setInt(5, ((Number) g).intValue());
            ps.executeUpdate();
        } catch (java.sql.SQLIntegrityConstraintViolationException e) {
            throw new IllegalArgumentException("There is already an account called " + name + ".");
        }
        log.warn("Admin page: made the account {}", name);
        json(ex, 200, Map.of("ok", true));
    }

    /**
     * Sets a character's GM level, 0 (a player) to 6, as !setgmlevel does: a player in the game has it at once and is
     * told; anyone else has it from their next login.
     */
    private static void gmLevel(HttpExchange ex, Map<String, Object> body) throws IOException, SQLException {
        String name = nameIn(body);
        Object asked = body.get("level");
        if (!(asked instanceof Number n) || n.doubleValue() != n.intValue() || n.intValue() < 0 || n.intValue() > 6) {
            throw new IllegalArgumentException("A GM level is 0 (a player) to 6.");
        }
        int level = ((Number) asked).intValue();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("UPDATE characters SET gm = ? WHERE name = ?")) {
            ps.setInt(1, level);
            ps.setString(2, name);
            if (ps.executeUpdate() == 0) {
                throw new IllegalArgumentException("There is no character called " + name + ".");
            }
        }
        Character c = online(name);
        if (c != null) {
            c.setGMLevel(level);
            c.getClient().setGMLevel(level);
            c.dropMessage(level > 0 ? "You are now a level " + level + " GM. See @commands for a list of available commands." : "You are no longer a GM.");
        }
        log.warn("Admin page: {} is now GM level {}", name, level);
        json(ex, 200, Map.of("ok", true));
    }

    /** The kinds of item on the Items tab, by the first digit of the item's id's millions. */
    private static final Map<String, Integer> ITEM_KINDS = Map.of("equip", 1, "use", 2, "setup", 3, "etc", 4, "cash", 5);

    /** A group within a kind of item: the item ids' first digits that belong to it. */
    private record Sub(String key, String label, String... prefixes) {
        boolean has(int id) {
            String digits = String.valueOf(id);
            for (String p : prefixes) {
                if (digits.startsWith(p)) {
                    return true;
                }
            }
            return false;
        }
    }

    private static final List<Sub> EQUIP_SUBS = List.of(
            new Sub("hat", "Hat", "100"), new Sub("faceacc", "Face accessory", "101"), new Sub("eyeacc", "Eye accessory", "102"),
            new Sub("earring", "Earring", "103"), new Sub("top", "Top", "104"), new Sub("overall", "Overall", "105"),
            new Sub("bottom", "Bottom", "106"), new Sub("shoes", "Shoes", "107"), new Sub("glove", "Glove", "108"),
            new Sub("shield", "Shield", "109"), new Sub("cape", "Cape", "110"), new Sub("ring", "Ring", "111"),
            new Sub("pendant", "Pendant", "112"), new Sub("belt", "Belt", "113"), new Sub("medal", "Medal", "114"),
            new Sub("sword1", "One-handed sword", "130"), new Sub("axe1", "One-handed axe", "131"), new Sub("blunt1", "One-handed blunt", "132"),
            new Sub("dagger", "Dagger", "133"), new Sub("wand", "Wand", "137"), new Sub("staff", "Staff", "138"),
            new Sub("sword2", "Two-handed sword", "140"), new Sub("axe2", "Two-handed axe", "141"), new Sub("blunt2", "Two-handed blunt", "142"),
            new Sub("spear", "Spear", "143"), new Sub("polearm", "Polearm", "144"), new Sub("bow", "Bow", "145"),
            new Sub("crossbow", "Crossbow", "146"), new Sub("claw", "Claw", "147"), new Sub("knuckle", "Knuckle", "148"),
            new Sub("gun", "Gun", "149"), new Sub("cashweapon", "Cash weapon", "170"), new Sub("petequip", "Pet equip", "180", "181"),
            new Sub("mount", "Mount and saddle", "190", "191", "192", "193"));

    private static final Map<String, List<Sub>> SUBS = Map.of(
            "equip", EQUIP_SUBS,
            "deco", EQUIP_SUBS,
            "use", List.of(new Sub("potion", "Potions and food", "200", "201", "202"), new Sub("return", "Return and teleport scrolls", "203"),
                    new Sub("scroll", "Equipment scrolls", "204"), new Sub("cure", "Cure items", "205"), new Sub("arrow", "Arrows", "206"),
                    new Sub("star", "Throwing stars", "207"), new Sub("bullet", "Bullets", "233"), new Sub("summon", "Summoning sacks", "210"),
                    new Sub("book", "Skill books", "228", "229"), new Sub("card", "Monster cards", "238")),
            "setup", List.of(new Sub("chair", "Chairs", "301")),
            "etc", List.of(new Sub("drop", "Monster drops", "400"), new Sub("ore", "Ores and jewels", "401", "402"), new Sub("quest", "Quest and event items", "403")),
            "cash", List.of(new Sub("pet", "Pets", "500"), new Sub("teleport", "Teleport rocks", "504"), new Sub("reset", "AP and SP resets", "505"),
                    new Sub("megaphone", "Megaphones", "507"), new Sub("hair", "Hair coupons", "5150", "5151"), new Sub("face", "Face and lens coupons", "5152"),
                    new Sub("skin", "Skin coupons", "5153"), new Sub("gacha", "Gachapon tickets", "5220"), new Sub("petfood", "Pet food", "5240"),
                    new Sub("shop", "Shops and merchants", "5030", "5140"), new Sub("board", "Chalkboards", "5370")));

    /** The jobs an item is for, as bits (1 warrior, 2 magician, 4 bowman, 8 thief, 16 pirate); 0 for every job. */
    private static int jobReq(ItemInformationProvider provider, int itemId) {
        Map<String, Integer> stats = provider.getEquipStats(itemId);
        Integer job = stats == null ? null : stats.get("reqJob");
        return job == null ? 0 : job;
    }

    /** What the Items tab offers to narrow each kind of item by: a list of {key, label} for each kind. */
    private static Map<String, Object> itemKinds() {
        Map<String, Object> out = new LinkedHashMap<>();
        for (Map.Entry<String, List<Sub>> e : SUBS.entrySet()) {
            List<Map<String, Object>> list = new ArrayList<>();
            for (Sub sub : e.getValue()) {
                list.add(Map.of("key", sub.key(), "label", sub.label()));
            }
            out.put(e.getKey(), list);
        }
        return out;
    }

    /**
     * Every item the game has (its string files), for the Items tab: those whose name or id contains {@code q}, of one
     * {@code kind} (equip, use, setup, etc, cash, or deco: the cash-shop equips) when it is given, of a job ({@code job}: warrior, magician, bowman, thief, pirate, or any for items every job can use), with a required level from {@code min} to {@code max} when they are given, sorted by {@code sort} (id, name or level; {@code dir} asc or desc), one {@code page} of {@code size} at a time.
     */
    private static Map<String, Object> items(HttpExchange ex) {
        String q = text(query(ex, "q"), 40).toLowerCase(Locale.ROOT);
        String kindName = text(query(ex, "kind"), 10);
        boolean deco = kindName.equals("deco");
        Integer kind = deco ? Integer.valueOf(1) : ITEM_KINDS.get(kindName);
        ItemInformationProvider provider = ItemInformationProvider.getInstance();
        long minLevel = number(query(ex, "min")), maxLevel = number(query(ex, "max"));
        String sortKey = text(query(ex, "sort"), 10);
        int jobBits = switch (text(query(ex, "job"), 10)) {
            case "warrior" -> 1;
            case "magician" -> 2;
            case "bowman" -> 4;
            case "thief" -> 8;
            case "pirate" -> 16;
            default -> 0;
        };
        boolean anyJob = "any".equals(query(ex, "job"));
        String subKey = text(query(ex, "sub"), 20);
        Sub sub = subKey.isEmpty() ? null : SUBS.getOrDefault(kindName, List.of()).stream().filter((x) -> x.key().equals(subKey)).findFirst().orElse(null);
        long given = number(query(ex, "size"));
        int size = (int) (given <= 0 ? 50 : Math.min(200, given));
        List<Pair<Integer, String>> found = new ArrayList<>();
        for (Pair<Integer, String> item : ItemInformationProvider.getInstance().getAllItems()) {
            if ((kind == null || item.getLeft() / 1_000_000 == kind)
                    && (!deco || provider.isCash(item.getLeft()))
                    && (sub == null || sub.has(item.getLeft()))
                    && (jobBits == 0 && !anyJob || (anyJob ? jobReq(provider, item.getLeft()) <= 0 : (jobReq(provider, item.getLeft()) & jobBits) != 0))
                    && ((minLevel <= 0 && maxLevel <= 0) || (provider.getEquipLevelReq(item.getLeft()) >= minLevel && (maxLevel <= 0 || provider.getEquipLevelReq(item.getLeft()) <= maxLevel)))
                    && (q.isEmpty() || item.getRight().toLowerCase(Locale.ROOT).contains(q) || String.valueOf(item.getLeft()).contains(q))) {
                found.add(item);
            }
        }
        Comparator<Pair<Integer, String>> byId = Comparator.comparingInt((Pair<Integer, String> i) -> i.getLeft());
        Comparator<Pair<Integer, String>> by = switch (sortKey) {
            case "level" -> Comparator.comparingInt((Pair<Integer, String> i) -> provider.getEquipLevelReq(i.getLeft())).thenComparing(byId);
            case "name" -> Comparator.comparing((Pair<Integer, String> i) -> i.getRight().toLowerCase(Locale.ROOT)).thenComparing(byId);
            default -> byId;   // by id: kinds and types fall in id order too
        };
        found.sort("desc".equals(query(ex, "dir")) ? by.reversed() : by);
        int pages = Math.max(1, (found.size() + size - 1) / size);
        int page = (int) Math.min(Math.max(0, number(query(ex, "page"))), pages - 1);
        List<Map<String, Object>> list = new ArrayList<>();
        for (Pair<Integer, String> i : found.subList(page * size, Math.min(found.size(), (page + 1) * size))) {
            list.add(Map.of("id", i.getLeft(), "name", i.getRight(), "level", provider.getEquipLevelReq(i.getLeft()), "job", jobReq(provider, i.getLeft())));
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", found.size());
        out.put("page", page);
        out.put("size", size);
        out.put("items", list);
        return out;
    }

    /** The folders an item's icon may be in, by the item's id: its own file's folder, then the one of its canvases. */
    static List<Path> iconPaths(int id) {
        String eight = String.format("%08d", id), four = eight.substring(0, 4);
        List<Path> out = new ArrayList<>();
        for (Path root : new Path[] {DataProviderFactory.customsFolder(), DataProviderFactory.assetsFolder()}) {
            if (root == null) {
                continue;
            }
            switch (id / 1_000_000) {
                case 1 -> {
                    try (var dirs = Files.list(root.resolve("Character"))) {
                        for (Path dir : (Iterable<Path>) dirs.filter(Files::isDirectory)::iterator) {
                            out.add(dir.resolve("_Canvas/" + eight + ".img/info/icon.png"));
                            out.add(dir.resolve(eight + ".img/info/icon.png"));
                        }
                    } catch (IOException e) {
                        // no Character folder here
                    }
                }
                case 2, 3, 4, 5 -> {
                    String section = switch (id / 1_000_000) {
                        case 2 -> "Consume";
                        case 3 -> "Install";
                        case 4 -> "Etc";
                        default -> id / 10_000 == 500 ? "Pet" : "Cash";
                    };
                    if (section.equals("Pet")) {
                        out.add(root.resolve("Item/Pet/_Canvas/" + id + ".img/info/icon.png"));
                        out.add(root.resolve("Item/Pet/" + id + ".img/info/icon.png"));
                    } else {
                        out.add(root.resolve("Item/" + section + "/_Canvas/" + four + ".img/" + eight + "/info/icon.png"));
                        out.add(root.resolve("Item/" + section + "/" + four + ".img/" + eight + "/info/icon.png"));
                    }
                }
                default -> {
                }
            }
        }
        return out;
    }

    private static final Map<Integer, Path> ICONS = new ConcurrentHashMap<>();

    /** An item's icon, as the PNG the assets hold (or 404 when it has none). Browsers keep it for a day. */
    private static void itemIcon(HttpExchange ex) throws IOException {
        long asked = number(query(ex, "id"));
        if (asked <= 0 || asked > 99_999_999L) {
            throw new IllegalArgumentException("Which item?");
        }
        int id = (int) asked;
        Path file = ICONS.get(id);
        if (file == null) {
            for (Path candidate : iconPaths(id)) {
                if (Files.isRegularFile(candidate) && Files.size(candidate) > 100) {
                    file = candidate;
                    ICONS.put(id, file);
                    break;
                }
            }
        }
        if (file == null) {
            send(ex, 404, "text/plain; charset=utf-8", "No icon.".getBytes(StandardCharsets.UTF_8));
            return;
        }
        ex.getResponseHeaders().set("Cache-Control", "private, max-age=86400");
        send(ex, 200, "image/png", Files.readAllBytes(file));
    }

    /**
     * Puts an item in the inventory of a character who is in the game, as !item does for a GM (an equip is always one;
     * a pet is left to !item, which takes its days). The item is not bound or untradeable.
     */
    private static void give(HttpExchange ex, Map<String, Object> body) throws IOException {
        String name = nameIn(body);
        Object id = body.get("item"), amount = body.get("quantity");
        if (!(id instanceof Number n) || n.doubleValue() != n.intValue()) {
            throw new IllegalArgumentException("Which item?");
        }
        int itemId = n.intValue();
        long quantity = amount == null ? 1 : amount instanceof Number q && q.doubleValue() == q.longValue() ? q.longValue() : -1;
        if (quantity < 1 || quantity > Short.MAX_VALUE) {
            throw new IllegalArgumentException("A quantity is 1 to " + Short.MAX_VALUE + ".");
        }
        ItemInformationProvider ii = ItemInformationProvider.getInstance();
        if (ii.getName(itemId) == null) {
            throw new IllegalArgumentException("There is no item " + itemId + ".");
        }
        if (ItemConstants.isPet(itemId)) {
            throw new IllegalArgumentException("A pet is given in the game with !item <id> <days>.");
        }
        Character c = online(name);
        if (c == null) {
            throw new IllegalArgumentException(name + " is not in the game.");
        }
        short count = ItemConstants.getInventoryType(itemId).isEquipTab() ? 1 : (short) quantity;
        if (!InventoryManipulator.addById(c.getClient(), itemId, count, c.getName(), -1, (short) 0, -1)) {
            throw new IllegalArgumentException(name + "'s inventory is full.");
        }
        log.warn("Admin page: gave {} x{} ({}) to {}", itemId, count, ii.getName(itemId), c.getName());
        json(ex, 200, Map.of("ok", true, "given", count));
    }

    private static void notice(HttpExchange ex, Map<String, Object> body) throws IOException {
        Object text = body.get("text");
        if (!(text instanceof String s) || s.isBlank() || s.length() > 200 || s.contains("\n")) {
            throw new IllegalArgumentException("A notice is one line of up to 200 characters.");
        }
        for (World w : Server.getInstance().getWorlds()) {
            Server.getInstance().broadcastMessage(w.getId(), PacketCreator.serverNotice(6, s.trim()));
        }
        log.info("Admin page: notice sent: {}", s.trim());
        json(ex, 200, Map.of("ok", true));
    }

    private static void control(HttpExchange ex, Map<String, Object> body) throws IOException {
        String action = String.valueOf(body.get("action"));
        int code = switch (action) {
            case "restart" -> RESTART_CODE;
            case "shutdown" -> 0;
            default -> throw new IllegalArgumentException("Restart or shutdown.");
        };
        log.warn("Admin page: {}", action);
        json(ex, 200, Map.of("ok", true));
        Thread.ofPlatform().name("admin-" + action).start(() -> Server.getInstance().stopWith(code));
    }

    // ---------------------------------------------------------------- plumbing
    @SuppressWarnings("unchecked")
    static Map<String, Object> body(HttpExchange ex) throws IOException {
        byte[] raw = ex.getRequestBody().readNBytes(BODY_MAX + 1);
        if (raw.length > BODY_MAX) {
            throw new IllegalArgumentException("That is too much to send.");
        }
        if (raw.length == 0) {
            return new LinkedHashMap<>();
        }
        Object parsed = Json.parse(new String(raw, StandardCharsets.UTF_8));
        if (!(parsed instanceof Map<?, ?>)) {
            throw new IllegalArgumentException("That is not something to do.");
        }
        return (Map<String, Object>) parsed;
    }

    static String query(HttpExchange ex, String key) {
        String q = ex.getRequestURI().getRawQuery();
        if (q == null) {
            return null;
        }
        for (String part : q.split("&")) {
            String[] kv = part.split("=", 2);
            if (kv[0].equals(key)) {
                return kv.length > 1 ? URLDecoder.decode(kv[1], StandardCharsets.UTF_8) : "";
            }
        }
        return null;
    }

    static long number(String s) {
        try {
            return s == null ? 0 : Long.parseLong(s);
        } catch (NumberFormatException e) {
            return 0;
        }
    }

    static void json(HttpExchange ex, int status, Object body) throws IOException {
        send(ex, status, "application/json; charset=utf-8", Json.write(body).getBytes(StandardCharsets.UTF_8));
    }

    static void send(HttpExchange ex, int status, String type, byte[] body) throws IOException {
        ex.getResponseHeaders().set("Content-Type", type);
        ex.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
        ex.getResponseHeaders().set("X-Frame-Options", "DENY");
        ex.sendResponseHeaders(status, body.length == 0 ? -1 : body.length);
        try (OutputStream out = ex.getResponseBody()) {
            out.write(body);
        }
    }
}
