package server;

import client.BuffStat;
import provider.Data;
import tools.Pair;

import java.util.List;
import java.util.Set;

/**
 * Classic World's self buffs. Its skills have their own ids (not v83's), so the id switches in {@link StatEffect} and
 * {@code SkillFactory} don't know them, and some Classic ids even land on a different v83 skill. This is what each
 * Classic buff does; the plain stats (pad, pdd, speed, jump and their indie* forms) StatEffect reads from the skill
 * data itself.
 */
public final class ClassicBuffs {
    private ClassicBuffs() {
    }

    /** Boosters: x is the attack speed they take off (-2 and the like, as in v83). */
    private static final Set<Integer> BOOSTERS = Set.of(
            1101002, 1101003,   // Fighter: Sword, Axe
            1201002, 1201003,   // Page: Sword, Blunt Weapon
            1301002, 1301003,   // Spearman: Spear, Polearm
            3101001,            // Hunter: Bow
            3201001,            // Crossbowman: Crossbow
            4101000,            // Assassin: Claw
            4201000);           // Bandit: Dagger

    /** Buffs made only of plain stats in the data (indiePad, indiePdd, indieMad, indieAcc, speed, ...). */
    private static final Set<Integer> PLAIN = Set.of(
            1002,            // Nimble (0001002) Feet
            1001000,            // Iron Body (indiePddR, a percent: applied as that many points of weapon defense)
            1101004,            // Rage
            1301004,            // Iron Will
            2001001,            // Magic Armor
            2101000, 2201000,   // Meditation
            3001000,            // Focus
            4101001, 4201001,   // Haste
            8001000);           // GM's Haste

    /** Buffs with a stat of their own. */
    private static final Set<Integer> SPECIAL = Set.of(
            1001,            // Recovery (0001001)
            2301002,            // Invincible
            2301003,            // Bless
            3101003, 3201003);  // Soul Arrow

    private static final java.util.Map<Integer, Long> LAST_RECOVERY = new java.util.concurrent.ConcurrentHashMap<>();

    /** Nimble Recovery: when a hit is evaded, a chance to recover x% HP and y% MP, at most once per cooltime. */
    public static void nimbleRecovery(client.Character chr) {
        client.Skill skill = client.SkillFactory.getSkill(constants.skills.Bandit.NIMBLE_RECOVERY);
        int lv = skill == null ? 0 : chr.getSkillLevel(skill);
        if (lv <= 0) {
            return;
        }
        StatEffect e = skill.getEffect(lv);
        long now = System.currentTimeMillis();
        Long last = LAST_RECOVERY.get(chr.getId());
        if ((last != null && now - last < e.getCooldown() * 1000L) || !e.makeChanceResult()) {
            return;
        }
        LAST_RECOVERY.put(chr.getId(), now);
        chr.addMPHP(chr.getCurrentMaxHp() * e.getX() / 100, chr.getCurrentMaxMp() * e.getY() / 100);
    }

    private static final java.util.Map<Integer, Long> LAST_CRIT_RECOVERY = new java.util.concurrent.ConcurrentHashMap<>();

    /** A critical hit landed on a monster: Critical Recovery (Assassin) and Amazon's Judgement (Hunter, Crossbowman). */
    public static void onCritical(client.Character chr, server.life.Monster monster) {
        client.Skill cr = client.SkillFactory.getSkill(constants.skills.Assassin.CRITICAL_RECOVERY);
        int lv = cr == null ? 0 : chr.getSkillLevel(cr);
        if (lv > 0) {
            StatEffect e = cr.getEffect(lv);
            long now = System.currentTimeMillis();
            Long last = LAST_CRIT_RECOVERY.get(chr.getId());
            if ((last == null || now - last >= e.getCooldown() * 1000L) && e.makeChanceResult()) {
                LAST_CRIT_RECOVERY.put(chr.getId(), now);
                chr.addMPHP(chr.getCurrentMaxHp() * e.getX() / 100, chr.getCurrentMaxMp() * e.getY() / 100);
            }
        }
        for (int id : new int[]{constants.skills.Hunter.AMAZONS_JUDGEMENT, constants.skills.Crossbowman.AMAZONS_JUDGEMENT}) {
            client.Skill aj = client.SkillFactory.getSkill(id);
            int ajLv = aj == null ? 0 : chr.getSkillLevel(aj);
            if (ajLv > 0 && !monster.isBoss()) {
                StatEffect e = aj.getEffect(ajLv);
                if (e.makeChanceResult()) {
                    monster.applyStatus(chr, new client.status.MonsterStatusEffect(
                            java.util.Map.of(client.status.MonsterStatus.SPEED, -Math.abs(e.getMobSpeed())), aj, null, false), false, e.getDuration() * 1000L);
                }
            }
        }
    }

    public static boolean handles(int id) {
        return BOOSTERS.contains(id) || PLAIN.contains(id) || SPECIAL.contains(id);
    }

    /** The buff stats a Classic buff gives; x and y are the skill level's. */
    public static void addStatups(List<Pair<BuffStat, Integer>> statups, int id, int x, int y, Data source) {
        if (BOOSTERS.contains(id)) {
            statups.add(new Pair<>(BuffStat.BOOSTER, x));
        } else if (id == 1001000) {
            int pct = provider.DataTool.getIntConvert("indiePddR", source, 0);
            if (pct != 0) {
                statups.add(new Pair<>(BuffStat.WDEF, pct));
            }
        } else if (id == 1001) {
            statups.add(new Pair<>(BuffStat.RECOVERY, x));
        } else if (id == 2301002) {
            statups.add(new Pair<>(BuffStat.INVINCIBLE, x));      // damage taken -x%
        } else if (id == 2301003) {
            statups.add(new Pair<>(BuffStat.INVINCIBLE, y));      // Bless: damage taken -y% (x is the Heal bonus)
        } else if (id == 3101003 || id == 3201003) {
            statups.add(new Pair<>(BuffStat.SOULARROW, 0));
        }
    }
}
