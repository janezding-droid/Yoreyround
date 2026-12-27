import { test, expect } from "vitest";
import { agents } from "../src/data/agents";
import { BattleEngine } from "../src/engine/BattleEngine";
import { base, advance, move } from "../src/engine/TimelineAV";
import { cast } from "../src/engine/EffectResolver";
import { decide } from "../src/engine/AIController";
import { bonus, factions } from "../src/data/synergies";
const game = (...names: string[]) =>
  new BattleEngine(
    [
      ...names,
      ...agents.map((a) => a.name).filter((x) => !names.includes(x)),
    ].slice(0, 10),
    42,
  );
test("時序與邊界", () => {
  const x = { speed: 125, av: 80 },
    y = { speed: 100, av: 100 };
  expect(base(x)).toBe(80);
  expect(advance([x, y])).toBe(x);
  expect(y.av).toBe(20);
  move(y, -2);
  expect(y.av).toBe(0);
  move(y, 4);
  expect(y.av).toBe(200);
});
test("插隊後歸還行動權", () => {
  const b = game("右鋭", "裳婷");
  const p = b.prepare();
  b.units[0].energy = 100;
  b.play({ actor: 0, key: "R", target: 5 });
  expect(b.prepare()).toBe(p);
  expect(b.turn).toBe(0);
  expect(b.units[0].energy).toBe(0);
});
test("岩牆爆裂", () => {
  const b = game("城礫"),
    a = b.units[0];
  cast(b, a, b.units[5], "Q");
  cast(b, a, b.units[5], "E");
  expect(b.cm.list(0)).toHaveLength(0);
  expect(b.units[9].s.灼燒).toBe(2);
});
test("桶連爆一次各五人", () => {
  const b = game("衛亭"),
    a = b.units[0];
  b.build(a, "炸藥桶");
  b.break(a, b.build(a, "炸藥桶"));
  expect(b.log.events.filter((x) => x.kind === "傷害")).toHaveLength(10);
});
test("烽火雙台與拉條", () => {
  const b = game("虹胤"),
    a = b.units[0],
    t = b.units[5];
  b.build(a, "烽火台");
  b.shift(t, -0.2);
  expect(t.s.灼燒).toBeFalsy();
  b.build(a, "烽火台");
  b.shift(t, -0.2);
  expect(t.s.顯形).toBeTruthy();
  expect(t.s.灼燒).toBeTruthy();
});
test("獨立弩塔與槽上限", () => {
  const b = game("衛亭");
  for (let i = 0; i < 4; i++) b.build(b.units[0], "弩塔");
  expect(b.cm.list(0)).toHaveLength(2);
  b.cm.list(0)[0].av = 0;
  b.prepare();
  expect(b.units[0].v.爆).toBe(1);
});
test("派系門檻", () => expect(bonus(Array(4).fill(factions[1]))[1]).toBe(0.25));
test("逐事件重播", () => {
  const b = game(
    "衛亭",
    "陰嚎",
    "勇志",
    "辛符",
    "右鋭",
    "官儀",
    "城礫",
    "鑫鎧",
    "哨虞",
    "雨槐",
  );
  while (b.prepare()) b.play(decide(b));
  expect(BattleEngine.replay(b.log).log).toEqual(b.log);
});
for (const a of agents)
  test(a.name + "全技能", () => {
    for (const k of ["A", "Q", "E", "R"] as const) {
      const b = game(a.name),
        u = b.units[0];
      if (a.name === "彙靈" && k === "R") {
        b.units[1].hp = 0;
        b.units[1].v.魂 = 1;
      }
      if (k === "E" && ["虹胤", "郡埕"].includes(a.name)) {
        expect(b.can(u, k)).toBe(false);
        b.build(u, a.name === "虹胤" ? "烽火台" : "長矛");
      }
      u.av = 0;
      u.energy = 100;
      b.play({ actor: 0, target: b.targets(u, k)[0].id, key: k });
      expect(b.log.commands.length).toBe(1);
      expect(b.units.every((x) => Number.isFinite(x.hp))).toBe(true);
    }
  });
test("舉盾代受與岳勢", () => {
  const b = game("峻欽", "勁樺", "右鋭", "城礫", "彙靈", "衛亭"),
    [g, j, t] = b.units;
  b.status(g, "舉盾");
  g.shield = 0;
  b.hit(b.units[5], t, 200);
  expect(t.hp).toEqual(t.max);
  expect(j.v.岳).toBeCloseTo(g.taken * 0.2);
});
test("改寫追加擲矛", () => {
  const b = game("辛符", "郡埕", "雨槐", "衛亭", "官儀", "炳漢");
  b.status(b.units[0], "改寫");
  b.units[5].av = 0;
  b.play({ actor: 5, key: "Q", target: 0 });
  expect(b.cm.list(0, "長矛")).toHaveLength(1);
  expect(b.field.at(b.units[5], "火海")).toBeTruthy();
  expect(b.field.at(b.units[0], "火海")).toBeFalsy();
});
test("號角追擊顯形目標", () => {
  const b = game("哨騎", "哨虞");
  const t = b.units[5];
  t.shield = 0;
  b.status(t, "顯形");
  cast(b, b.units[0], b.units[1], "Q");
  b.flush();
  expect(t.hp).toBeLessThan(t.max);
});
test("捕獸夾追加死期", () => {
  const b = game("鷹橡", "陰嚎");
  b.build(b.units[0], "捕獸夾", 1);
  b.start(b.units[6]);
  expect(b.units[6].s.定身).toBe(1);
  expect(b.units[6].v.死期).toBe(1);
});
test("復活限一次", () => {
  const b = game("彙靈"),
    [u, t] = b.units;
  t.shield = 0;
  b.hurt(b.units[5], t, 99999);
  u.energy = 100;
  expect(b.can(u, "R")).toBe(true);
  cast(b, u, t, "R");
  expect(t.hp).toBe(0);
  b.field.resolve(b.field.timers[0]);
  expect(t.hp).toBe(t.max / 2);
  b.hurt(b.units[5], t, 99999);
  expect(b.can(u, "R")).toBe(false);
});
test("傷害先於控制", () => {
  const b = game("陰嚎");
  const t = b.units[5];
  t.av = 0;
  t.shield = 0;
  t.hp = 1;
  b.status(t, "中毒", 1, b.units[0]);
  b.status(t, "定身", 1);
  b.prepare();
  expect(t.hp).toBe(0);
  expect(b.log.events.findIndex((e) => e.kind === "陣亡")).toBeLessThan(
    b.log.events.findIndex((e) => e.kind === "跳過"),
  );
});
