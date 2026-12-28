import { it, expect } from "vitest";
import { shortcut } from "../src/input";
import { cycle, blocked, targetMode } from "../src/ui/Controls";
import { Tactics } from "../src/ui/Tactics";
import { BattleEngine } from "../src/engine/BattleEngine";
import { agents } from "../src/data/agents";
const game = () =>
  new BattleEngine(
    agents.slice(0, 10).map((a) => a.name),
    11,
  );
it("鍵盤與點擊使用相同的選技指令", () => {
  for (const k of ["A", "Q", "E", "R"])
    expect(shortcut("Key" + k)).toBe("key" + k);
  for (const code of ["Space", "Enter", "NumpadEnter"])
    expect(shortcut(code)).toBe("go");
  expect(shortcut("Escape")).toBe("close");
});
it("選槽位和指定隊友插隊分開", () => {
  for (let i = 1; i <= 5; i++) {
    expect(shortcut("Digit" + i)).toBe(String(i));
    expect(shortcut("Numpad" + i, true)).toBe("ult" + (i - 1));
  }
});
it("同槽輪選可以回到第一人，沒有目標不誤選", () => {
  const xs = game().units.slice(5, 7);
  expect(cycle(xs, 6, 1)).toBe(xs[0]);
  expect(cycle(xs, 5, -1)).toBe(xs[1]);
  expect(cycle([], 5, 1)).toBeUndefined();
});
it("直接點選戰術位置、改向及重設", () => {
  const t = new Tactics();
  t.input("plan/step/0");
  t.input("plan/slot/4");
  t.input("plan/direction/-1");
  expect(t.plan).toEqual({ step: 0, slot: 4, direction: -1 });
  t.input("plan/step/-1");
  expect(t.plan.step).toBeUndefined();
  t.reset();
  expect(t.plan).toEqual({});
});
it("顯示烽火台、能量、冷卻與舉盾限制", () => {
  const b = game(),
    u = b.units[2];
  expect(blocked(b, u, "E")).toContain("烽火台");
  expect(blocked(b, u, "R")).toContain("能量");
  u.v.Q = 2;
  expect(blocked(b, u, "Q")).toContain("冷卻");
  expect(targetMode(b.units[1], "R")).toBe("自身");
  expect(targetMode(b.units[0], "R")).toBe("");
});
