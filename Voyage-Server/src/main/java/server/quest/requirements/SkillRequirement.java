package server.quest.requirements;

import client.Character;
import provider.Data;
import provider.DataTool;
import server.quest.Quest;
import server.quest.QuestRequirementType;

import java.util.HashMap;
import java.util.Map;

/** Needs a skill at a level or higher (Classic crafting quests). */
public class SkillRequirement extends AbstractQuestRequirement {
    private final Map<Integer, Integer> minLevels = new HashMap<>();

    public SkillRequirement(Quest quest, Data data) {
        super(QuestRequirementType.SKILL);
        processData(data);
    }

    @Override
    public void processData(Data data) {
        for (Data entry : data.getChildren()) {
            minLevels.put(DataTool.getIntConvert("id", entry), DataTool.getIntConvert("level", entry, 1));
        }
    }

    @Override
    public boolean check(Character chr, Integer npcid) {
        for (Map.Entry<Integer, Integer> e : minLevels.entrySet()) {
            int have = server.CraftingManager.isCraftSkill(e.getKey()) ? chr.getCraftLevel(e.getKey()) : chr.getSkillLevel(e.getKey());
            if (have < e.getValue()) {
                return false;
            }
        }
        return true;
    }
}
