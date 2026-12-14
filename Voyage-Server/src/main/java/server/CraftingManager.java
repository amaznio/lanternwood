package server;

import client.Character;
import provider.Data;
import provider.DataProvider;
import provider.DataTool;
import provider.DataProviderFactory;
import provider.wz.WZFiles;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Classic crafting: recipes from Etc/CraftRecipe.img, the six stations and their mastery (exp) table.
 * A recipe id is station * 100000 + level * 1000 + index.
 */
public final class CraftingManager {
    public static final int STATIONS = 6;
    public static final int MAX_LEVEL = 9;
    /** Total exp needed to reach each crafting level (index = level). */
    private static final int[] TOTAL_EXP = {0, 0, 50, 216, 535, 1056, 1842, 2980, 4582, 6796};

    public record Ingredient(int itemId, int count) {}

    public record Recipe(int id, int station, int level, int skillId, int reqSkillLevel, int meso, int processMs,
                         int coolSec, List<Ingredient> ingredients, int resultItem, int resultCount, int exp,
                         int additiveItem, int additiveCount) {}

    private static volatile Map<Integer, Recipe> recipes;

    private CraftingManager() {}

    public static int skillOf(int station) {
        return 92000000 + station * 10000;
    }

    public static int stationOf(int skillId) {
        int s = (skillId - 92000000) / 10000;
        return skillId >= 92000000 && (skillId - 92000000) % 10000 == 0 && s < STATIONS ? s : -1;
    }

    public static boolean isCraftSkill(int skillId) {
        return stationOf(skillId) >= 0;
    }

    /** Total exp a character needs to reach the given crafting level. */
    public static int totalExpFor(int level) {
        return TOTAL_EXP[Math.max(0, Math.min(level, MAX_LEVEL))];
    }

    /** The character level needed to reach a crafting level (10 for levels 1-2, then 5 per level). */
    public static int charLevelFor(int craftLevel) {
        return Math.max(10, craftLevel * 5);
    }

    public static Recipe getRecipe(int id) {
        return all().get(id);
    }

    public static Map<Integer, Recipe> all() {
        Map<Integer, Recipe> r = recipes;
        if (r == null) {
            synchronized (CraftingManager.class) {
                if (recipes == null) {
                    recipes = load();
                }
                r = recipes;
            }
        }
        return r;
    }

    private static Map<Integer, Recipe> load() {
        Map<Integer, Recipe> out = new HashMap<>();
        try {
            DataProvider etc = DataProviderFactory.getDataProvider(WZFiles.ETC);
            Data root = etc.getData("CraftRecipe.img");
            if (root == null) {
                return out;
            }
            for (Data st : root.getChildren()) {
                int station = Integer.parseInt(st.getName());
                for (Data lv : st.getChildren()) {
                    int level = Integer.parseInt(lv.getName());
                    for (Data rd : lv.getChildren()) {
                        int idx = Integer.parseInt(rd.getName());
                        int id = station * 100000 + level * 1000 + idx;
                        List<Ingredient> ing = new ArrayList<>();
                        Data ingData = rd.getChildByPath("Ingredients");
                        if (ingData != null) {
                            for (Data i : ingData.getChildren()) {
                                ing.add(new Ingredient(DataTool.getIntConvert("item", i), DataTool.getIntConvert("count", i, 1)));
                            }
                        }
                        out.put(id, new Recipe(id, station, level,
                                DataTool.getIntConvert("Conditions/SkillCheck/SkillID", rd, skillOf(station)),
                                DataTool.getIntConvert("Conditions/SkillCheck/reqSkillLevel", rd, level),
                                DataTool.getIntConvert("Meso", rd, 0),
                                DataTool.getIntConvert("ProcessTimeMS", rd, 3000),
                                DataTool.getIntConvert("CoolTimeSec", rd, 0), ing,
                                DataTool.getIntConvert("Results/item", rd),
                                DataTool.getIntConvert("Results/count", rd, 1),
                                DataTool.getIntConvert("Results/exp", rd, 0),
                                DataTool.getIntConvert("AdditiveItemID", rd, 0),
                                DataTool.getIntConvert("AdditiveCount", rd, 0)));
                    }
                }
            }
        } catch (Exception e) {
            e.printStackTrace();
        }
        return out;
    }

    /**
     * Adds crafting exp. The skill is raised a level when the exp and the character level allow it. When the
     * character level is too low the exp stops at the level's threshold and the overflow is lost.
     */
    public static void addExp(Character chr, int skillId, int gain) {
        int level = chr.getCraftLevel(skillId);
        if (level < 1 || gain <= 0) {
            return;
        }
        int exp = chr.getCraftExp(skillId) + gain;
        int newLevel = level;
        while (newLevel < MAX_LEVEL) {
            int need = totalExpFor(newLevel + 1);
            if (chr.getLevel() < charLevelFor(newLevel + 1)) {
                exp = Math.min(exp, need);
                break;
            }
            if (exp < need) {
                break;
            }
            newLevel++;
        }
        if (newLevel >= MAX_LEVEL) {
            exp = Math.min(exp, totalExpFor(MAX_LEVEL));
        }
        chr.setCraftExp(skillId, exp);
        if (newLevel != level) {
            chr.setCraftLevel(skillId, newLevel);
            chr.dropMessage(5, "Your crafting level is now " + newLevel + ".");
        }
    }

    /** The starter quest of a station teaches the craft at level 1. */
    public static void learn(Character chr, int skillId) {
        if (isCraftSkill(skillId) && chr.getCraftLevel(skillId) < 1) {
            chr.setCraftLevel(skillId, 1);
        }
    }
}
