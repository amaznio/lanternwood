package net.server.admin;

import client.Character;
import client.DefaultDates;
import com.sun.net.httpserver.HttpExchange;
import config.YamlConfig;
import net.server.Server;
import net.server.world.World;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import server.maps.MapFactory;
import tools.BCrypt;
import tools.DatabaseConnection;

import java.io.IOException;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.util.ArrayList;
import java.util.HexFormat;
import java.util.List;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * What a player does from the website: make an ID, sign in, and see the character they played last. It needs no admin
 * sign-in, so it gives out only what the signed-in player may see of their own account, and nothing else. The game's own
 * limits apply (an ID and a password of at most 12, which is all the game's login screen takes).
 *
 * Sessions are kept in memory, so a restart signs everyone out. A password is only ever compared with its bcrypt hash.
 */
public final class PlayerApi {
    private static final Logger log = LoggerFactory.getLogger(PlayerApi.class);
    private static final Pattern ID = Pattern.compile("[A-Za-z0-9]{4,12}");
    private static final int PASSWORD_MIN = 6, PASSWORD_MAX = 12;
    private static final long SESSION_MS = 7L * 24 * 60 * 60 * 1000, LOCK_MS = 60_000, MAKE_WINDOW_MS = 60 * 60 * 1000;
    private static final int TRIES = 5, MAKES_PER_WINDOW = 5;
    private static final String COOKIE = "voyage_player";
    /** A hash to compare with when the ID is unknown, so an unknown ID takes as long to refuse as a wrong password. */
    private static final String DUMMY = BCrypt.hashpw("not a password", BCrypt.gensalt(12));
    private static final SecureRandom random = new SecureRandom();
    private static final Map<String, Session> sessions = new ConcurrentHashMap<>();
    /** Wrong passwords per ID (the address a request comes from is the website's, so it can't tell players apart). */
    private static final Map<String, long[]> fails = new ConcurrentHashMap<>();
    /** IDs made per address the website says the player came from. */
    private static final Map<String, long[]> makes = new ConcurrentHashMap<>();

    private record Session(int account, String name, long until) {}

    /** Signing in to the game from the website: one ticket per account, used once, good for a minute. */
    private static final long TICKET_MS = 60_000;
    private static final int TICKET_LENGTH = 12;
    private static final String TICKET_CHARS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    private record Ticket(byte[] digest, long until) {}
    private static final Map<Integer, Ticket> tickets = new ConcurrentHashMap<>();

    private PlayerApi() {}

    static void handle(HttpExchange ex, String route, String method) throws IOException {
        try {
            switch (route) {
                case "/public/account/me" -> me(ex);
                case "/public/account/login" -> post(ex, method, PlayerApi::login);
                case "/public/account/register" -> post(ex, method, PlayerApi::register);
                case "/public/account/logout" -> post(ex, method, PlayerApi::logout);
                case "/public/account/ticket" -> post(ex, method, PlayerApi::ticket);
                default -> AdminServer.json(ex, 404, Map.of("error", "Not here."));
            }
        } catch (IllegalArgumentException e) {
            AdminServer.json(ex, 400, Map.of("error", e.getMessage()));
        } catch (RuntimeException e) {
            log.error("Player page: {}", route, e);
            AdminServer.json(ex, 500, Map.of("error", "Something went wrong. Try again."));
        }
    }

    private interface Action {
        void run(HttpExchange ex) throws IOException;
    }

    private static void post(HttpExchange ex, String method, Action action) throws IOException {
        if (!method.equals("POST")) {
            AdminServer.json(ex, 405, Map.of("error", "Not that way."));
            return;
        }
        action.run(ex);
    }

    // ---------------------------------------------------------------- sign in and out
    private static void login(HttpExchange ex) throws IOException {
        Map<String, Object> in = AdminServer.body(ex);
        String name = str(in.get("name")), password = str(in.get("password"));
        String key = name.toLowerCase();
        long now = System.currentTimeMillis();
        long[] f = fails.get(key);
        if (f != null && f[0] >= TRIES && now - f[1] < LOCK_MS) {
            AdminServer.json(ex, 429, Map.of("error", "Too many tries. Wait a minute."));
            return;
        }
        int account = check(name, password);
        if (account <= 0) {
            fails.put(key, new long[] {(f != null && now - f[1] < LOCK_MS ? f[0] : 0) + 1, now});
            AdminServer.json(ex, 401, Map.of("error", account == -2 ? "This ID can't sign in." : "Wrong ID or password."));
            return;
        }
        fails.remove(key);
        start(ex, account, name);
        AdminServer.json(ex, 200, Map.of("in", true));
    }

    /** The account's id when the password is right; 0 for a wrong one or no such ID, -2 for one that can't sign in. */
    private static int check(String name, String password) {
        if (!ID.matcher(name).matches() || password.isEmpty() || password.length() > PASSWORD_MAX) {
            BCrypt.checkpw(password, DUMMY);
            return 0;
        }
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT id, name, password, banned, bot FROM accounts WHERE name = ?")) {
            ps.setString(1, name);
            try (ResultSet rs = ps.executeQuery()) {
                String hash = rs.next() ? rs.getString("password") : null;
                // an ID the game hasn't moved to bcrypt yet (its first game login does), or a bot's, has no hash to check here
                boolean checkable = hash != null && hash.startsWith("$2") && rs.getInt("bot") == 0;
                boolean right = BCrypt.checkpw(password, checkable ? hash : DUMMY) && checkable;
                if (!right) {
                    return 0;
                }
                return rs.getByte("banned") == 1 ? -2 : rs.getInt("id");
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void start(HttpExchange ex, int account, String name) {
        long now = System.currentTimeMillis();
        sessions.values().removeIf(s -> s.until < now);
        byte[] raw = new byte[32];
        random.nextBytes(raw);
        String id = HexFormat.of().formatHex(raw);
        sessions.put(id, new Session(account, name, now + SESSION_MS));
        ex.getResponseHeaders().add("Set-Cookie", COOKIE + "=" + id + "; HttpOnly; SameSite=Lax; Path=/; Max-Age=" + SESSION_MS / 1000);
    }

    private static void logout(HttpExchange ex) throws IOException {
        String id = cookie(ex);
        if (id != null) {
            sessions.remove(id);
        }
        ex.getResponseHeaders().add("Set-Cookie", COOKIE + "=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
        AdminServer.json(ex, 200, Map.of("in", false));
    }

    /**
     * A ticket for the game's login, for a player signed in here: the page sends it to the game as the password of
     * the ID, once, within a minute (see useTicket), so the player need not type them again.
     */
    private static void ticket(HttpExchange ex) throws IOException {
        String id = cookie(ex);
        Session s = id != null ? sessions.get(id) : null;
        if (s == null || s.until < System.currentTimeMillis()) {
            AdminServer.json(ex, 401, Map.of("error", "Sign in."));
            return;
        }
        StringBuilder given = new StringBuilder();
        for (int i = 0; i < TICKET_LENGTH; i++) {
            given.append(TICKET_CHARS.charAt(random.nextInt(TICKET_CHARS.length())));
        }
        tickets.put(s.account, new Ticket(digest(given.toString()), System.currentTimeMillis() + TICKET_MS));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("name", s.name);
        out.put("ticket", given.toString());
        AdminServer.json(ex, 200, out);
    }

    /** The game's login: whether `given` is the account's live ticket, which is then used up. */
    public static boolean useTicket(int accountId, String given) {
        if (given == null || given.length() != TICKET_LENGTH) {
            return false;
        }
        Ticket t = tickets.get(accountId);
        if (t == null || t.until() < System.currentTimeMillis() || !MessageDigest.isEqual(t.digest(), digest(given))) {
            return false;
        }
        return tickets.remove(accountId, t);
    }

    private static byte[] digest(String s) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(s.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        } catch (java.security.NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    private static String cookie(HttpExchange ex) {
        String header = ex.getRequestHeaders().getFirst("Cookie");
        if (header == null) {
            return null;
        }
        for (String part : header.split(";")) {
            String p = part.trim();
            if (p.startsWith(COOKIE + "=")) {
                return p.substring(COOKIE.length() + 1);
            }
        }
        return null;
    }

    // ---------------------------------------------------------------- an ID
    private static void register(HttpExchange ex) throws IOException {
        if (!YamlConfig.config.server.AUTOMATIC_REGISTER) {
            AdminServer.json(ex, 403, Map.of("error", "Making new IDs is closed right now."));
            return;
        }
        Map<String, Object> in = AdminServer.body(ex);
        String name = str(in.get("name")), password = str(in.get("password"));
        if (!ID.matcher(name).matches()) {
            throw new IllegalArgumentException("An ID is 4 to 12 letters and numbers.");
        }
        if (password.length() < PASSWORD_MIN || password.length() > PASSWORD_MAX) {
            throw new IllegalArgumentException("A password is " + PASSWORD_MIN + " to " + PASSWORD_MAX + " characters (the game's login takes 12 at most).");
        }
        String from = str(ex.getRequestHeaders().getFirst("X-Forwarded-For"));
        long now = System.currentTimeMillis();
        long[] m = makes.get(from);
        if (m != null && now - m[1] < MAKE_WINDOW_MS && m[0] >= MAKES_PER_WINDOW) {
            AdminServer.json(ex, 429, Map.of("error", "That's a lot of new IDs. Try again later."));
            return;
        }
        int account = insert(name, password);
        if (account == 0) {
            AdminServer.json(ex, 409, Map.of("error", "That ID is taken."));
            return;
        }
        makes.put(from, new long[] {m != null && now - m[1] < MAKE_WINDOW_MS ? m[0] + 1 : 1, m != null && now - m[1] < MAKE_WINDOW_MS ? m[1] : now});
        log.info("Player page: made the ID {}", name);
        start(ex, account, name);
        AdminServer.json(ex, 200, Map.of("in", true));
    }

    /** Makes the account as the game does for a first login; 0 when the ID is already taken. */
    private static int insert(String name, String password) {
        try (Connection con = DatabaseConnection.getConnection()) {
            try (PreparedStatement ps = con.prepareStatement("SELECT 1 FROM accounts WHERE name = ?")) {
                ps.setString(1, name);
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        return 0;
                    }
                }
            }
            try (PreparedStatement ps = con.prepareStatement("INSERT INTO accounts (name, password, birthday, tempban) VALUES (?, ?, ?, ?)", java.sql.Statement.RETURN_GENERATED_KEYS)) {
                ps.setString(1, name);
                ps.setString(2, BCrypt.hashpw(password, BCrypt.gensalt(12)));
                ps.setDate(3, Date.valueOf(DefaultDates.getBirthday()));
                ps.setTimestamp(4, Timestamp.valueOf(DefaultDates.getTempban()));
                ps.executeUpdate();
                try (ResultSet rs = ps.getGeneratedKeys()) {
                    rs.next();
                    return rs.getInt(1);
                }
            }
        } catch (SQLException e) {
            if (e.getErrorCode() == 1062) {   // the name's unique key: someone made it a moment ago
                return 0;
            }
            throw new IllegalStateException(e);
        }
    }

    // ---------------------------------------------------------------- the account
    private static void me(HttpExchange ex) throws IOException {
        String id = cookie(ex);
        Session s = id != null ? sessions.get(id) : null;
        if (s == null || s.until < System.currentTimeMillis()) {
            if (s != null) {
                sessions.remove(id);
            }
            AdminServer.json(ex, 200, Map.of("in", false));
            return;
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("in", true);
        out.put("name", s.name);
        out.put("character", lastPlayed(s.account));
        AdminServer.json(ex, 200, out);
    }

    /** The character this account played last (the one in the game now, if one is), or null if it has none. */
    private static Map<String, Object> lastPlayed(int account) {
        Character online = null;
        for (World w : Server.getInstance().getWorlds()) {
            for (Character c : w.getPlayerStorage().getAllCharacters()) {
                if (c.getAccountID() == account) {
                    online = c;
                }
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        if (online != null) {
            out.put("name", online.getName());
            out.put("level", online.getLevel());
            out.put("job", AdminServer.jobName(online.getJob().getId()));
            out.put("map", placeName(online.getMapId()));
            out.put("online", true);
            out.put("look", look(online.getId(), online.getSkinColor().getId(), online.getHair(), online.getFace(), online.getGender()));
            return out;
        }
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT id, name, level, job, map, skincolor, hair, face, gender, lastLogoutTime, createdate FROM characters WHERE accountid = ? ORDER BY lastLogoutTime DESC, id DESC LIMIT 1")) {
            ps.setInt(1, account);
            try (ResultSet rs = ps.executeQuery()) {
                if (!rs.next()) {
                    return null;
                }
                out.put("name", rs.getString("name"));
                out.put("level", rs.getInt("level"));
                out.put("job", AdminServer.jobName(rs.getInt("job")));
                out.put("map", placeName(rs.getInt("map")));
                out.put("online", false);
                out.put("look", look(rs.getInt("id"), rs.getInt("skincolor"), rs.getInt("hair"), rs.getInt("face"), rs.getInt("gender")));
                Timestamp out1 = rs.getTimestamp("lastLogoutTime"), made = rs.getTimestamp("createdate");
                // a character that has never been in the game has a logout time before it was made
                out.put("lastSeen", out1 != null && (made == null || !out1.before(made)) ? out1.getTime() : null);
                return out;
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Where a map is, in words, as the game's world map names it: "Henesys: Hunting Ground I" (the street, then the place). */
    private static String placeName(int map) {
        String place = MapFactory.loadPlaceName(map), street = MapFactory.loadStreetName(map);
        if (street.isEmpty() || street.equals(place)) {
            return place;
        }
        return place.isEmpty() ? street : street + ": " + place;
    }

    /**
     * What the website needs to draw the character: its skin, hair, face and gender, and the ids of what it wears, as
     * the game's client picks them (a cash item over the slot it covers). Pet gear is not drawn.
     */
    private static Map<String, Object> look(int character, int skin, int hair, int face, int gender) {
        List<int[]> rows = new ArrayList<>();
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("SELECT itemid, position FROM inventoryitems WHERE characterid = ? AND inventorytype = -1")) {
            ps.setInt(1, character);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    rows.add(new int[]{rs.getInt("itemid"), rs.getInt("position")});
                }
            }
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
        return lookOf(skin, hair, face, gender, rows);
    }

    /** The look from what a character wears: each worn item as {item id, position}. */
    static Map<String, Object> lookOf(int skin, int hair, int face, int gender, List<int[]> worn) {
        Map<Integer, Integer> bySlot = new java.util.TreeMap<>();
        List<Integer> ids = new ArrayList<>();
        Map<Integer, Integer> normal = new java.util.HashMap<>(), cash = new java.util.HashMap<>();
        for (int[] row : worn) {
            int slot = -row[1], item = row[0];
            if (slot > 0 && slot < 100) {
                normal.put(slot, item);
            } else if (slot >= 100 && slot != 111 && !petPart(slot - 100)) {
                cash.put(slot - 100, item);
            } else if (slot == 111) {
                ids.add(item);
            }
        }
        bySlot.putAll(normal);
        bySlot.putAll(cash);
        List<Integer> equips = new ArrayList<>(bySlot.values());
        equips.addAll(ids);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("skin", skin);
        out.put("hair", hair);
        out.put("face", face);
        out.put("gender", gender);
        out.put("equips", equips);
        return out;
    }

    /** The look slots pets wear (14 and 21-48). */
    private static boolean petPart(int slot) {
        return slot == 14 || (slot >= 21 && slot <= 48);
    }

    /** A request's text, trimmed and cut at 64 characters; "" when it isn't text. */
    private static String str(Object o) {
        if (!(o instanceof String s)) {
            return "";
        }
        String t = s.trim();
        return t.length() > 64 ? t.substring(0, 64) : t;
    }
}
