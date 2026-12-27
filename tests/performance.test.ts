import { it, expect } from "vitest";
import { agents } from "../src/data/agents";
import { cue, score } from "../src/render/Score";
import { Ink, V } from "../src/render/Ink";
import { draw } from "../src/render/Technique";
it("所有特務均有獨立分鏡與招式", () => {
  expect(Object.keys(score).sort()).toEqual(agents.map((a) => a.name).sort());
  for (const key of ["A", "Q", "E", "R"] as const)
    expect(new Set(agents.map((a) => cue(a.name, key).motif)).size).toBe(30);
});
it.each(agents)("$name 四招逐幀檢查", (a) => {
  const ink = new Ink(a.colors);
  for (const key of ["A", "Q", "E", "R"] as const) {
    const c = cue(a.name, key);
    let max = 0;
    for (let i = 0; i <= 50; i++) {
      draw(
        ink,
        c,
        i / 50,
        new V(-3, 0, 0),
        new V(3, 0, 0),
        new V(-2, 1, 0),
        [],
        2,
      );
      const n = ink.children[0] as import("three").Mesh;
      const count = n.geometry.drawRange.count;
      max = Math.max(
        max,
        count + (ink.children[1] as import("three").InstancedMesh).count,
      );
      const arr = n.geometry.getAttribute("position").array;
      for (let j = 0; j < count * 3; j++)
        if (!Number.isFinite(arr[j])) throw Error(c.motif + "座標異常");
    }
    expect(max).toBeGreaterThan(1);
  }
  ink.dispose();
});
it("彈射、五段劍氣與末發爆破遵循事件節奏", () => {
  const log = (...names: string[]) =>
    names.map((kind) => ({
      kind,
      turn: 1,
      target: 6,
      actor: 1,
      value: 0,
      text: kind,
    }));
  expect(
    cue("右鋭", "E", log("傷害", "場邊彈射", "場邊彈射", "場邊彈射")).beats,
  ).toHaveLength(4);
  expect(cue("右鋭", "R").beats).toHaveLength(5);
  expect(
    cue(
      "衛亭",
      "R",
      log(
        "R",
        "傷害",
        "巨矢落空",
        "傷害",
        "巨矢落空",
        "巨矢落空",
        "巨矢落空",
        "巨矢落空",
        "末發爆破",
        "傷害",
      ),
    ).beats,
  ).toHaveLength(8);
});
