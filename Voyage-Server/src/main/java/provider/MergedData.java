package provider;

import provider.wz.DataType;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.Set;

/**
 * A skill level's data with another skill's level laid under it. Classic World keeps the explosion of Poison Breath and of
 * Arrow Bomb (their damage, chance, burn and range) in a skill of its own, named by the first skill's extraSkillInfo. What
 * the first doesn't say, the second does; {@code PREFER_OTHER} are the ones the first says too, but only as a stand-in.
 */
public final class MergedData implements Data {
    private static final Set<String> PREFER_OTHER = Set.of("mobCount", "lt", "rb");

    private final Data base;
    private final Data other;

    public MergedData(Data base, Data other) {
        this.base = base;
        this.other = other;
    }

    @Override
    public String getName() {
        return base.getName();
    }

    @Override
    public DataType getType() {
        return base.getType();
    }

    @Override
    public List<Data> getChildren() {
        List<Data> out = new ArrayList<>();
        for (Data c : base.getChildren()) {
            out.add(PREFER_OTHER.contains(c.getName()) && other.getChildByPath(c.getName()) != null ? other.getChildByPath(c.getName()) : c);
        }
        for (Data c : other.getChildren()) {
            if (base.getChildByPath(c.getName()) == null) {
                out.add(c);
            }
        }
        return out;
    }

    @Override
    public Data getChildByPath(String path) {
        if (PREFER_OTHER.contains(path)) {
            Data o = other.getChildByPath(path);
            if (o != null) {
                return o;
            }
        }
        Data b = base.getChildByPath(path);
        return b != null ? b : other.getChildByPath(path);
    }

    @Override
    public Object getData() {
        return base.getData();
    }

    @Override
    public DataEntity getParent() {
        return base.getParent();
    }

    @Override
    public Iterator<Data> iterator() {
        return getChildren().iterator();
    }
}
