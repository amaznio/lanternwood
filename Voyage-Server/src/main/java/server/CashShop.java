/*
This file is part of the OdinMS Maple Story Server
Copyright (C) 2008 Patrick Huy <patrick.huy@frz.cc>
Matthias Butz <matze@odinms.de>
Jan Christian Meyer <vimes@odinms.de>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation version 3 as published by
the Free Software Foundation. You may not use, modify or distribute
this program under any other version of the GNU Affero General Public
License.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program.  If not, see <http://www.gnu.org/licenses/>.
 */
package server;

import client.inventory.manipulator.KarmaManipulator;
import client.inventory.Equip;
import client.inventory.InventoryType;
import client.inventory.Item;
import client.inventory.ItemFactory;
import client.inventory.Pet;
import config.YamlConfig;
import constants.id.ItemId;
import constants.inventory.ItemConstants;
import net.jcip.annotations.GuardedBy;
import net.server.Server;
import provider.Data;
import provider.DataProvider;
import provider.DataProviderFactory;
import provider.DataTool;
import provider.wz.WZFiles;
import tools.DatabaseConnection;
import tools.Pair;

import java.sql.Connection;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Random;
import java.util.concurrent.locks.Lock;
import java.util.concurrent.locks.ReentrantLock;

import static java.util.concurrent.TimeUnit.DAYS;
import static java.util.concurrent.TimeUnit.HOURS;

/*
 * @author Flav
 * @author Ponk
 */
public class CashShop {
    public static final int NX_CREDIT = 1;
    public static final int MAPLE_POINT = 2;
    public static final int NX_PREPAID = 4;

    private final int accountId;
    private final int characterId;
    private int nxCredit;
    private int maplePoint;
    private int nxPrepaid;
    private boolean opened;
    private ItemFactory factory;
    private final List<Item> inventory = new ArrayList<>();
    private final List<Integer> wishList = new ArrayList<>();
    private int notes = 0;
    private final Lock lock = new ReentrantLock();

    public CashShop(int accountId, int characterId, int jobType) throws SQLException {
        this.accountId = accountId;
        this.characterId = characterId;

        if (!YamlConfig.config.server.USE_JOINT_CASHSHOP_INVENTORY) {
            switch (jobType) {
                case 0:
                    factory = ItemFactory.CASH_EXPLORER;
                    break;
                case 1:
                    factory = ItemFactory.CASH_CYGNUS;
                    break;
                case 2:
                    factory = ItemFactory.CASH_ARAN;
                    break;
            }
        } else {
            factory = ItemFactory.CASH_OVERALL;
        }

        try (Connection con = DatabaseConnection.getConnection()) {
            try (PreparedStatement ps = con.prepareStatement("SELECT `nxCredit`, `maplePoint`, `nxPrepaid` FROM `accounts` WHERE `id` = ?")) {
                ps.setInt(1, accountId);

                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) {
                        this.nxCredit = rs.getInt("nxCredit");
                        this.maplePoint = rs.getInt("maplePoint");
                        this.nxPrepaid = rs.getInt("nxPrepaid");
                    }
                }
            }

            for (Pair<Item, InventoryType> item : factory.loadItems(accountId, false)) {
                inventory.add(item.getLeft());
            }

            try (PreparedStatement ps = con.prepareStatement("SELECT `sn` FROM `wishlists` WHERE `charid` = ?")) {
                ps.setInt(1, characterId);

                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        wishList.add(rs.getInt("sn"));
                    }
                }
            }
        }
    }

    public static class CashItem {

        private final int sn;
        private final int itemId;
        private final int price;
        private final long period;
        private final short count;
        private final boolean onSale;

        private CashItem(int sn, int itemId, int price, long period, short count, boolean onSale) {
            this.sn = sn;
            this.itemId = itemId;
            this.price = price;
            this.period = (period == 0 ? 90 : period);
            this.count = count;
            this.onSale = onSale;
        }

        public int getSN() {
            return sn;
        }

        public int getItemId() {
            return itemId;
        }

        public int getPrice() {
            return price;
        }

        public short getCount() {
            return count;
        }

        public boolean isOnSale() {
            return onSale;
        }

        public Item toItem() {
            Item item;

            int petid = -1;
            if (ItemConstants.isPet(itemId)) {
                petid = Pet.createPet(itemId);
            }

            if (ItemConstants.getInventoryType(itemId).isEquipTab()) {
                item = ItemInformationProvider.getInstance().getEquipById(itemId);
            } else {
                item = new Item(itemId, (byte) 0, count, petid);
            }

            // nothing from the Cash Shop expires here: the shop's periods are not applied

            // a Cash Shop item may be traded once, in a cash trade (pets aside, and anything shared across the account)
            if (petid == -1 && !ItemInformationProvider.getInstance().isAccountRestricted(itemId)) {
                KarmaManipulator.setKarmaFlag(item);
            }

            item.setSN(sn);
            return item;
        }
    }

    public static class SpecialCashItem {
        private final int sn;
        private final int modifier;
        private final byte info; //?
        private final int price;   // sent with the 0x4 flag

        public SpecialCashItem(int sn, int modifier, byte info) {
            this(sn, modifier, info, 0);
        }

        public SpecialCashItem(int sn, int modifier, byte info, int price) {
            this.sn = sn;
            this.modifier = modifier;
            this.info = info;
            this.price = price;
        }

        public int getPrice() {
            return price;
        }

        public int getSN() {
            return sn;
        }

        public int getModifier() {
            return modifier;
        }

        public byte getInfo() {
            return info;
        }
    }

    public static class CashItemFactory {
        private static volatile Map<Integer, CashItem> items = new HashMap<>();
        private static volatile Map<Integer, List<Integer>> packages = new HashMap<>();
        private static volatile List<SpecialCashItem> specialcashitems = new ArrayList<>();
        /** What a Mystery Fashion Crate can hold: the equips of Etc/ClothingBox.img. */
        private static volatile List<Integer> crateLoot = new ArrayList<>();
        private static volatile List<Integer> crateUsable;
        /** Each crate's own prizes and their percents (scripts/crate-loot.txt): crate id -> {equip id, percent} rows. */
        private static volatile Map<Integer, List<double[]>> crateTables = new HashMap<>();

        public static void loadAllCashItems() {
            DataProvider etc = DataProviderFactory.getDataProvider(WZFiles.ETC);

            Map<Integer, CashItem> loadedItems = new HashMap<>();
            for (Data item : etc.getData("Commodity.img").getChildren()) {
                int sn = DataTool.getIntConvert("SN", item);
                int itemId = DataTool.getIntConvert("ItemId", item);
                int price = DataTool.getIntConvert("Price", item, 0);
                long period = DataTool.getIntConvert("Period", item, 1);
                short count = (short) DataTool.getIntConvert("Count", item, 1);
                boolean onSale = DataTool.getIntConvert("OnSale", item, 0) == 1;
                loadedItems.put(sn, new CashItem(sn, itemId, price, period, count, onSale));
            }

            Map<Integer, List<Integer>> loadedPackages = new HashMap<>();
            for (Data cashPackage : etc.getData("CashPackage.img").getChildren()) {
                List<Integer> cPackage = new ArrayList<>();

                for (Data item : cashPackage.getChildByPath("SN").getChildren()) {
                    cPackage.add(Integer.parseInt(item.getData().toString()));
                }

                loadedPackages.put(Integer.parseInt(cashPackage.getName()), cPackage);
            }
            CashItemFactory.packages = loadedPackages;

            List<Integer> loadedLoot = new ArrayList<>();
            Data box = etc.getData("ClothingBox.img");
            Data boxItems = box == null ? null : box.getChildByPath("Item");
            if (boxItems != null) {
                for (Data loot : boxItems.getChildren()) {
                    try {
                        int lootId = Integer.parseInt(loot.getName());
                        if (lootId >= 1000000 && lootId < 2000000) {   // a crate holds equips only (the list also names pets and emotes)
                            loadedLoot.add(lootId);
                        }
                    } catch (NumberFormatException ignored) {
                    }
                }
            }
            CashItemFactory.crateLoot = loadedLoot;
            CashItemFactory.crateTables = loadCrateTables();

            List<SpecialCashItem> loadedSpecialItems = new ArrayList<>();
            try (Connection con = DatabaseConnection.getConnection();
                 PreparedStatement ps = con.prepareStatement("SELECT * FROM specialcashitems");
                 ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    loadedSpecialItems.add(new SpecialCashItem(rs.getInt("sn"), rs.getInt("modifier"), rs.getByte("info")));
                }
            } catch (SQLException ex) {
                ex.printStackTrace();
            }
            // an item the table puts on (or takes off) sale is bought as the Cash Shop shows it
            for (SpecialCashItem special : loadedSpecialItems) {
                CashItem item = loadedItems.get(special.getSN());
                if (item != null && (special.getModifier() & 0x400) != 0) {
                    loadedItems.put(item.sn, new CashItem(item.sn, item.itemId, item.price, item.period, item.count, special.getInfo() != 0));
                }
            }
            // goods the Classic data lists off sale or at no price that Classic sells (scripts/shop-sale.txt: SN, price)
            java.nio.file.Path saleFile = java.nio.file.Path.of("scripts", "shop-sale.txt");
            if (java.nio.file.Files.exists(saleFile)) {
                try {
                    for (String line : java.nio.file.Files.readAllLines(saleFile)) {
                        line = line.trim();
                        if (line.isEmpty() || line.startsWith("#")) {
                            continue;
                        }
                        try {
                            String[] f = line.split("\\s+");
                            int sn = Integer.parseInt(f[0]);
                            int price = Integer.parseInt(f[1]);
                            CashItem item = loadedItems.get(sn);
                            if (item != null) {
                                loadedItems.put(sn, new CashItem(sn, item.itemId, price, item.period, item.count, true));
                                loadedSpecialItems.add(new SpecialCashItem(sn, 0x404, (byte) 1, price));
                            }
                        } catch (RuntimeException e) {
                            System.err.println("shop-sale.txt: skipped a line: " + line);
                        }
                    }
                } catch (java.io.IOException e) {
                    e.printStackTrace();
                }
            }
            CashItemFactory.items = loadedItems;
            CashItemFactory.specialcashitems = loadedSpecialItems;
        }

        /** The Mystery Fashion Crates: 5222000-5222200 (Classic made 5222000, once the Cash Shop Surprise, one of them). */
        public static boolean isCrate(int itemId) {
            return itemId / 1000 == 5222;
        }

        /** Whether a Mystery Fashion Crate can give this equip (it can then be exchanged for Aurora Stamps). */
        public static boolean isCrateReward(int itemId) {
            for (List<double[]> table : crateTables.values()) {
                for (double[] row : table) {
                    if ((int) row[0] == itemId && itemId < 2000000) {
                        return true;
                    }
                }
            }
            return false;
        }

        /** One random equip from a crate's loot list, as a Cash Shop item (tradable once, like a bought one). */
        private static Map<Integer, List<double[]>> loadCrateTables() {
            Map<Integer, List<double[]>> tables = new HashMap<>();
            java.nio.file.Path file = java.nio.file.Path.of("scripts", "crate-loot.txt");
            if (!java.nio.file.Files.exists(file)) {
                return tables;
            }
            try {
                for (String line : java.nio.file.Files.readAllLines(file)) {
                    line = line.trim();
                    if (line.isEmpty() || line.startsWith("#")) {
                        continue;
                    }
                    String[] f = line.split("\\s+");   // crate, equip, percent, then the name
                    if (f.length < 3) {
                        continue;
                    }
                    try {
                        tables.computeIfAbsent(Integer.parseInt(f[0]), k -> new ArrayList<>())
                                .add(new double[]{Integer.parseInt(f[1]), Double.parseDouble(f[2])});
                    } catch (NumberFormatException e) {
                        System.err.println("crate-loot.txt: skipped a line: " + line);
                    }
                }
            } catch (java.io.IOException e) {
                e.printStackTrace();
            }
            return tables;
        }

        /** One prize of this crate's own table, chosen by its percents (null when the crate has no table). */
        private static Item rollCrateTable(int crateId, ItemInformationProvider ii) {
            List<double[]> table = crateTables.get(crateId);
            if (table == null || table.isEmpty()) {
                return null;
            }
            double total = 0;
            for (double[] row : table) {
                total += row[1];
            }
            for (int tries = 0; tries < 30; tries++) {
                double roll = new Random().nextDouble() * total;
                for (double[] row : table) {
                    roll -= row[1];
                    if (roll < 0) {
                        int itemId = (int) row[0];
                        try {
                            Item item;
                            if (itemId >= 2000000) {   // a cash item prize (the Signature Style Collection's Outfit Set Coupons)
                                item = new Item(itemId, (byte) 0, (short) 1, -1);
                            } else {
                                item = ii.getEquipStats(itemId) == null ? null : ii.getEquipById(itemId);
                            }
                            if (item != null) {
                                if (!ii.isAccountRestricted(itemId)) {
                                    KarmaManipulator.setKarmaFlag(item);
                                }
                                return item;
                            }
                        } catch (RuntimeException e) {
                            // an id the data doesn't have: roll again
                        }
                        break;
                    }
                }
            }
            return null;
        }

        /** What a crate with no table of its own can hold: the loot the game data actually has (the list names more than the client ships). */
        private static List<Integer> usableLoot(ItemInformationProvider ii) {
            List<Integer> loot = crateUsable;
            if (loot == null) {
                List<Integer> usable = new ArrayList<>();
                for (int lootId : crateLoot) {
                    if (ii.getEquipStats(lootId) != null) {
                        usable.add(lootId);
                    }
                }
                if (usable.isEmpty()) {   // none of the list is in this game data: the Cash Shop's own equips stand in
                    for (CashItem shopItem : items.values()) {
                        int shopId = shopItem.getItemId();
                        if (shopId >= 1000000 && shopId < 2000000 && !usable.contains(shopId) && ii.getEquipStats(shopId) != null) {
                            usable.add(shopId);
                        }
                    }
                }
                crateUsable = loot = usable;
            }
            return loot;
        }

        /**
         * What the Cash Shop shows when a crate is picked: its prizes and their percents ({item id, percent}), from its own
         * table, else an equal share of everything it can hold.
         */
        public static List<double[]> getCrateContents(int crateId) {
            ItemInformationProvider ii = ItemInformationProvider.getInstance();
            List<double[]> own = crateTables.get(crateId);
            List<double[]> out = new ArrayList<>();
            if (own != null && !own.isEmpty()) {
                for (double[] row : own) {
                    int id = (int) row[0];
                    if (id >= 2000000 || ii.getEquipStats(id) != null) {
                        out.add(row);
                    }
                }
                return out;
            }
            List<Integer> loot = usableLoot(ii);
            for (int id : loot) {
                out.add(new double[]{id, 100.0 / loot.size()});
            }
            return out;
        }

        public static Optional<Item> getRandomCrateReward(int crateId) {
            ItemInformationProvider ii = ItemInformationProvider.getInstance();
            Item own = rollCrateTable(crateId, ii);
            if (own != null) {
                return Optional.of(own);
            }
            List<Integer> loot = usableLoot(ii);
            for (int tries = 0; tries < 30 && !loot.isEmpty(); tries++) {
                int itemId = loot.get(new Random().nextInt(loot.size()));
                try {
                    Item item = ii.getEquipById(itemId);
                    if (item == null) {
                        continue;
                    }
                    if (!ii.isAccountRestricted(itemId)) {
                        KarmaManipulator.setKarmaFlag(item);
                    }
                    return Optional.of(item);
                } catch (RuntimeException e) {
                    // an id the data doesn't have: try another
                }
            }
            return Optional.empty();
        }

        public static Optional<CashItem> getRandomCashItem() {
            if (items.isEmpty()) {
                return Optional.empty();
            }

            List<CashItem> itemPool = items.values().stream()
                    .filter(CashItem::isOnSale)
                    .filter(cashItem -> !ItemId.isCashPackage(cashItem.itemId))
                    .toList();
            return Optional.of(getRandomItem(itemPool));
        }

        private static CashItem getRandomItem(List<CashItem> items) {
            return items.get(new Random().nextInt(items.size()));
        }

        public static CashItem getItem(int sn) {
            return items.get(sn);
        }

        public static List<Item> getPackage(int itemId) {
            List<Item> cashPackage = new ArrayList<>();

            for (int sn : packages.get(itemId)) {
                cashPackage.add(getItem(sn).toItem());
            }

            return cashPackage;
        }

        public static boolean isPackage(int itemId) {
            return packages.containsKey(itemId);
        }

        public static List<SpecialCashItem> getSpecialCashItems() {
            return specialcashitems;
        }
    }

    public record CashShopSurpriseResult(Item usedCashShopSurprise, Item reward) {
    }

    public int getCash(int type) {
        return switch (type) {
            case NX_CREDIT -> nxCredit;
            case MAPLE_POINT -> maplePoint;
            case NX_PREPAID -> nxPrepaid;
            default -> 0;
        };

    }

    public void gainCash(int type, int cash) {
        switch (type) {
            case NX_CREDIT -> nxCredit += cash;
            case MAPLE_POINT -> maplePoint += cash;
            case NX_PREPAID -> nxPrepaid += cash;
        }
    }

    public void gainCash(int type, CashItem buyItem, int world) {
        gainCash(type, -buyItem.getPrice());
        if (!YamlConfig.config.server.USE_ENFORCE_ITEM_SUGGESTION) {
            Server.getInstance().getWorld(world).addCashItemBought(buyItem.getSN());
        }
    }

    public boolean isOpened() {
        return opened;
    }

    public void open(boolean b) {
        opened = b;
    }

    public List<Item> getInventory() {
        lock.lock();
        try {
            return Collections.unmodifiableList(inventory);
        } finally {
            lock.unlock();
        }
    }

    public Item findByCashId(int cashId) {
        boolean isRing;
        Equip equip = null;
        for (Item item : getInventory()) {
            if (item.getInventoryType().isEquipTab()) {
                equip = (Equip) item;
                isRing = equip.getRingId() > -1;
            } else {
                isRing = false;
            }

            if ((item.getPetId() > -1 ? item.getPetId() : isRing ? equip.getRingId() : item.getCashId()) == cashId) {
                return item;
            }
        }

        return null;
    }

    public void addToInventory(Item item) {
        lock.lock();
        try {
            inventory.add(item);
        } finally {
            lock.unlock();
        }
    }

    public void removeFromInventory(Item item) {
        lock.lock();
        try {
            inventory.remove(item);
        } finally {
            lock.unlock();
        }
    }

    public List<Integer> getWishList() {
        return wishList;
    }

    public void clearWishList() {
        wishList.clear();
    }

    public void addToWishList(int sn) {
        wishList.add(sn);
    }

    public void gift(int recipient, String from, String message, int sn) {
        gift(recipient, from, message, sn, -1);
    }

    public void gift(int recipient, String from, String message, int sn, int ringid) {
        try (Connection con = DatabaseConnection.getConnection();
             PreparedStatement ps = con.prepareStatement("INSERT INTO `gifts` VALUES (DEFAULT, ?, ?, ?, ?, ?)")) {
            ps.setInt(1, recipient);
            ps.setString(2, from);
            ps.setString(3, message);
            ps.setInt(4, sn);
            ps.setInt(5, ringid);
            ps.executeUpdate();
        } catch (SQLException sqle) {
            sqle.printStackTrace();
        }
    }

    public List<Pair<Item, String>> loadGifts() {
        List<Pair<Item, String>> gifts = new ArrayList<>();

        try (Connection con = DatabaseConnection.getConnection()) {

            try (PreparedStatement ps = con.prepareStatement("SELECT * FROM `gifts` WHERE `to` = ?")) {
                ps.setInt(1, characterId);

                try (ResultSet rs = ps.executeQuery()) {
                    while (rs.next()) {
                        notes++;
                        CashItem cItem = CashItemFactory.getItem(rs.getInt("sn"));
                        Item item = cItem.toItem();
                        Equip equip = null;
                        item.setGiftFrom(rs.getString("from"));
                        if (item.getInventoryType().isEquipTab()) {
                            equip = (Equip) item;
                            equip.setRingId(rs.getInt("ringid"));
                            gifts.add(new Pair<>(equip, rs.getString("message")));
                        } else {
                            gifts.add(new Pair<>(item, rs.getString("message")));
                        }

                        if (CashItemFactory.isPackage(cItem.getItemId())) { //Packages never contains a ring
                            for (Item packageItem : CashItemFactory.getPackage(cItem.getItemId())) {
                                packageItem.setGiftFrom(rs.getString("from"));
                                addToInventory(packageItem);
                            }
                        } else {
                            addToInventory(equip == null ? item : equip);
                        }
                    }
                }
            }

            try (PreparedStatement ps = con.prepareStatement("DELETE FROM `gifts` WHERE `to` = ?")) {
                ps.setInt(1, characterId);
                ps.executeUpdate();
            }
        } catch (SQLException sqle) {
            sqle.printStackTrace();
        }

        return gifts;
    }

    public int getAvailableNotes() {
        return notes;
    }

    public void decreaseNotes() {
        notes--;
    }

    public void save(Connection con) throws SQLException {
        try (PreparedStatement ps = con.prepareStatement("UPDATE `accounts` SET `nxCredit` = ?, `maplePoint` = ?, `nxPrepaid` = ? WHERE `id` = ?")) {
            ps.setInt(1, nxCredit);
            ps.setInt(2, maplePoint);
            ps.setInt(3, nxPrepaid);
            ps.setInt(4, accountId);
            ps.executeUpdate();
        }

        List<Pair<Item, InventoryType>> itemsWithType = new ArrayList<>();

        List<Item> inv = getInventory();
        for (Item item : inv) {
            itemsWithType.add(new Pair<>(item, item.getInventoryType()));
        }

        factory.saveItems(itemsWithType, accountId, con);

        try (PreparedStatement ps = con.prepareStatement("DELETE FROM `wishlists` WHERE `charid` = ?")) {
            ps.setInt(1, characterId);
            ps.executeUpdate();
        }

        try (PreparedStatement ps = con.prepareStatement("INSERT INTO `wishlists` VALUES (DEFAULT, ?, ?)")) {
            ps.setInt(1, characterId);

            for (int sn : wishList) {
                // TODO: batch insert
                ps.setInt(2, sn);
                ps.executeUpdate();
            }
        }
    }

    public Optional<CashShopSurpriseResult> openCashShopSurprise(long cashId) {
        lock.lock();
        try {
            Optional<Item> maybeCashShopSurprise = getItemByCashId(cashId);
            if (maybeCashShopSurprise.isEmpty() ||
                    (maybeCashShopSurprise.get().getItemId() != ItemId.CASH_SHOP_SURPRISE
                            && !CashItemFactory.isCrate(maybeCashShopSurprise.get().getItemId()))) {
                return Optional.empty();
            }

            Item cashShopSurprise = maybeCashShopSurprise.get();
            if (cashShopSurprise.getQuantity() <= 0) {
                return Optional.empty();
            }

            if (getItemsSize() >= 100) {
                return Optional.empty();
            }

            Optional<Item> reward = CashItemFactory.isCrate(cashShopSurprise.getItemId())
                    ? CashItemFactory.getRandomCrateReward(cashShopSurprise.getItemId())
                    : CashItemFactory.getRandomCashItem().map(CashItem::toItem);
            if (reward.isEmpty()) {
                return Optional.empty();
            }

            short newQuantity = (short) (cashShopSurprise.getQuantity() - 1);
            cashShopSurprise.setQuantity(newQuantity);
            if (newQuantity <= 0) {
                removeFromInventory(cashShopSurprise);
            }

            Item itemReward = reward.get();
            addToInventory(itemReward);

            return Optional.of(new CashShopSurpriseResult(cashShopSurprise, itemReward));
        } finally {
            lock.unlock();
        }
    }

    @GuardedBy("lock")
    private Optional<Item> getItemByCashId(long cashId) {
        return inventory.stream()
                .filter(item -> item.getCashId() == cashId)
                .findAny();
    }

    public int getItemsSize() {
        lock.lock();
        try {
            return inventory.size();
        } finally {
            lock.unlock();
        }
    }

    public static Item generateCouponItem(int itemId, short quantity) {
        CashItem it = new CashItem(77777777, itemId, 7777, ItemConstants.isPet(itemId) ? 30 : 0, quantity, true);
        return it.toItem();
    }
}
