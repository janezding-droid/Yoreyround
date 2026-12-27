import { expect, test } from "vitest";
import { BattleEngine } from "../src/engine/BattleEngine";
import { decide } from "../src/engine/AIController";
import { agents } from "../src/data/agents";
for (const name of ["鼎渝", "右鋭", "緻璞"]) {
  test(name + "首輪技能順序", () => {
    const b = new BattleEngine([
      name,
      ...agents
        .filter((x) => x.name !== name)
        .slice(0, 9)
        .map((x) => x.name),
    ]);
    const a = b.units[0];
    a.av = 0;
    const cmd = decide(b);
    if (name === "鼎渝") {
      expect(cmd.key).toBe("A");
      expect(cmd.option).toBe(true);
      b.play(cmd);
      expect(a.v.E).toBeGreaterThan(0);
    } else expect(cmd.key).toBe("E");
    if (name === "緻璞") {
      b.play(cmd);
      const next = decide(b, a, false);
      expect(next.key).toBe("A");
      expect(next.target).toBe(b.cm.list(0, "玉屏")[0].id);
    }
  });
}
