import { test, expect } from "vitest";
import { agents } from "../src/data/agents";
import { BattleEngine } from "../src/engine/BattleEngine";
import { cast } from "../src/engine/EffectResolver";
import { sources, light } from "../src/engine/Field";
function setup(name: string, enemy = "炳漢") {
  const pool = agents
    .map((x) => x.name)
    .filter((x) => x !== name && x !== enemy);
  const b = new BattleEngine(
    [name, ...pool.slice(0, 4), enemy, ...pool.slice(4, 8)],
    91,
  );
  for (const x of b.units) {
    x.shield = 0;
    x.hp = x.max = 5000;
  }
  return { b, a: b.units[0], t: b.units[5], f: b.field };
}
test("量表相互獨立且三十人不同", () => {
  const states = agents.map((x) => setup(x.name).a.customState);
  expect(new Set(states.map((x) => x.gauge)).size).toBe(30);
  expect(new Set(states.map((x) => x.counters)).size).toBe(30);
});
for (const name of ["岩牆", "弩塔", "軍旗", "霸陣旗"])
  test("琢玉修復" + name, () => {
    const { b, a, t } = setup("緻璞");
    const c = b.build(b.units[1], name);
    c.hp = 1;
    cast(b, a, t, "E", a.name, { structure: c.id });
    expect([c.hp, c.life]).toEqual([c.max, 6]);
  });
for (const name of ["岩牆", "玉屏", "四劍掩體"])
  test("送終結算才檢查" + name, () => {
    const { b, a, t, f } = setup("陰嚎");
    cast(b, a, t, "R");
    const c = b.build(t, name);
    f.resolve(f.timers[0]);
    expect(t.taken).toBe(0);
    b.break(a, c);
    cast(b, a, t, "R");
    f.resolve(f.timers[0]);
    expect(t.taken).toBe(220);
  });
test("火線距離與穿越", () => {
  const { b, a, t, f } = setup("虹胤");
  b.build(a, "烽火台", 1);
  b.build(a, "烽火台", 4);
  f.travel(t, 4);
  expect(t.s.顯形).toBeFalsy();
  b.build(a, "烽火台", 2);
  f.travel(t, 0);
  expect(t.s.顯形).toBeTruthy();
  expect(t.s.灼燒).toBeTruthy();
});
test("只引爆指定台與三槽方向", () => {
  const { b, a, t } = setup("虹胤");
  b.build(a, "烽火台", 0);
  const c = b.build(a, "烽火台", 2);
  cast(b, a, t, "E", a.name, { structure: c.id, direction: 1 });
  expect(c.hp).toBe(0);
  expect(b.units.slice(5).map((x) => !!x.taken)).toEqual([
    false,
    false,
    true,
    true,
    true,
  ]);
});
test("鎖鏈取消一次拉條", () => {
  const { b, a, t } = setup("釋弘");
  cast(b, a, t, "Q");
  const av = t.av;
  b.shift(t, -0.5);
  expect(t.av).toBe(av);
  b.shift(t, -0.5);
  expect(t.av).toBeLessThan(av);
});
test("符陣隱藏且進入觸發", () => {
  const { b, a, t, f } = setup("官儀");
  const c = b.build(a, "符陣", 2);
  expect(b.targets(t, "A")).not.toContain(c);
  f.travel(t, 2);
  expect(t.s.定身).toBe(1);
  expect(c.hp).toBe(0);
});
test("分魂只轉嫁代受部分", () => {
  const { b, a, t } = setup("彙靈");
  const x = b.units[1];
  cast(b, a, x, "E");
  expect(a.shield).toBeGreaterThan(0);
  a.shield = x.shield = 0;
  cast(b, a, t, "Q");
  const h = t.hp;
  b.hurt(t, x, 100);
  expect([x.taken, a.taken, h - t.hp]).toEqual([60, 20, 20]);
  b.hurt(t, a, 100);
  expect(h - t.hp).toBe(20);
});
for (const mode of ["沉默", "擊飛"])
  test("引導中斷" + mode, () => {
    const { b, a, t, f } = setup("彙靈");
    const x = b.units[1];
    b.hurt(t, x, 6000);
    cast(b, a, x, "R");
    if (mode === "沉默") b.status(a, mode, 1, t);
    else f.launch(a, t);
    expect(f.timers.length).toBe(0);
    expect(x.hp).toBe(0);
    expect(a.v.已復).toBeFalsy();
  });
test("七星去重滿盤下擊才清空", () => {
  const { b, a, t } = setup("鴻罡");
  light(a, sources[0]);
  light(a, sources[0]);
  expect(a.v.七星).toBe(1);
  for (const x of sources) light(a, x);
  expect(a.v.七星).toBe(7);
  a.v.E = 2;
  b.hit(a, t, 20);
  expect(t.taken).toBeGreaterThanOrEqual(420);
  expect(a.v.E + a.v.七星).toBe(0);
});
test("北斗落點可閃離", () => {
  const { b, a, t, f } = setup("鴻罡");
  cast(b, a, t, "R");
  f.travel(t, 4);
  f.resolve(f.timers[0]);
  expect(t.taken).toBe(0);
  while (f.timers.length) f.resolve(f.timers[0]);
  expect(b.log.events.filter((x) => x.kind === "北斗落點")).toHaveLength(7);
});
test("巨矢五失末爆", () => {
  const { b, a, t } = setup("衛亭");
  cast(b, a, t, "R");
  expect(a.v.落空).toBe(5);
  expect(b.log.events.filter((x) => x.kind === "末發爆破")).toHaveLength(1);
});
test("逆流落空與反斬", () => {
  const { b, a, t } = setup("鼎渝");
  cast(b, a, t, "Q");
  b.end(a);
  b.start(a);
  expect(a.s.僵直).toBeTruthy();
  cast(b, a, t, "Q");
  b.hit(t, a, 80);
  b.flush();
  expect(a.taken).toBe(0);
  expect(t.taken).toBeGreaterThan(0);
});
test("流血來源與引爆", () => {
  const { b, a, t } = setup("右鋭");
  a.hp -= 300;
  cast(b, a, t, "A");
  expect(t.v.流血).toBe(1);
  cast(b, a, t, "Q");
  expect(t.v.流血).toBe(0);
  expect(a.heal).toBeGreaterThan(0);
  cast(b, a, t, "R");
  expect(t.v.流血).toBe(0);
});
test("同一人連續中毒與藤線纏繞", () => {
  const { b, a, t } = setup("茈菘");
  for (let i = 0; i < 3; i++) cast(b, a, t, "A");
  b.shield(t, t, 100);
  expect(t.shield).toBe(50);
  cast(b, a, t, "E");
  expect(t.s.定身).toBe(1);
});
test("冰潮濕透翻倍治療", () => {
  const { b, a, t } = setup("硯帛");
  a.hp -= 500;
  cast(b, a, t, "Q");
  cast(b, a, t, "E");
  expect(a.heal).toBe(240);
});
test("封印保留能量", () => {
  const { b, a, t } = setup("辛符");
  t.energy = 100;
  cast(b, a, t, "Q");
  cast(b, a, t, "R");
  expect(t.s.封印).toBe(2);
  expect(b.can(t, "R")).toBe(false);
  expect(t.energy).toBe(100);
});
test("舉盾禁普攻且可及早收回", () => {
  const { b, a, t } = setup("峻欽");
  cast(b, a, t, "E");
  expect(b.can(a, "A")).toBe(false);
  b.play({ actor: a.id, key: "A", target: a.id, reaction: "收盾" });
  expect(b.can(a, "A")).toBe(true);
});
test("狼騎聚敵及撞牆", () => {
  const { b, a, t } = setup("勇志");
  cast(b, a, b.units[7], "Q");
  expect(b.units.slice(5, 8).map((x) => x.slot)).toEqual([2, 2, 2]);
  b.build(t, "玉屏", 2);
  cast(b, a, t, "E", "雨槐");
  expect(t.s.定身).toBe(1);
});
test("巨斧空手回收與岳勢歸零", () => {
  const { b, a, t } = setup("勁樺");
  cast(b, a, t, "R");
  expect(a.speed).toBeGreaterThan(a.a.speed);
  a.v.岳 = 100;
  b.start(a);
  b.end(a);
  b.start(a);
  expect(a.s.空手).toBeFalsy();
  expect(a.v.岳).toBe(0);
});
test("劍陣按施技次數計算，範圍多段只扣一次", () => {
  const { b, a, t } = setup("鑫鎧", "哨虞");
  cast(b, a, t, "Q");
  cast(b, t, a, "Q");
  b.flush();
  expect(a.v.反射).toBe(1);
  expect(t.taken).toBeGreaterThan(0);
  expect(b.cm.list(1, "響哨箭")).toHaveLength(0);
  cast(b, t, a, "Q");
  expect(a.v.反射).toBe(0);
  cast(b, t, a, "Q");
  expect(b.cm.list(1, "響哨箭")).toHaveLength(1);
});
test("三次攻擊中毒計數換人歸一", () => {
  const { b, a, t } = setup("茈菘");
  cast(b, a, t, "A");
  cast(b, a, t, "A");
  cast(b, a, b.units[6], "A");
  expect(a.v.藤).toBe(1);
});
test("玉碎每人每場僅觸發一次", () => {
  const { a, t, b } = setup("緻璞");
  cast(b, a, t, "R");
  b.hurt(t, a, 6000);
  expect(a.hp).toBe(1);
  cast(b, a, t, "R");
  b.hurt(t, a, 60);
  expect(a.hp).toBe(0);
});
test("餘燼火環歸屬及引爆", () => {
  const { a, t, b, f } = setup("炳漢");
  cast(b, a, t, "Q");
  expect(f.at(t, "火海")?.owner).toBe(a);
  const before = b.units[9].hp;
  cast(b, a, t, "E");
  expect(f.at(t, "火海")).toBeFalsy();
  expect(b.units[9].hp).toBeLessThan(before);
});
test("霸陣旗保護範圍內才免推", () => {
  const { a, t, b } = setup("崇役");
  b.build(a, "霸陣旗", 0);
  const ally = b.units[4],
    av = ally.av;
  const own = a.av;
  b.shift(a, 0.5);
  b.shift(ally, 0.5);
  expect(a.av).toBe(own);
  expect(ally.av).toBeGreaterThan(av);
});
test("陷阱不可被對手選中或看見", () => {
  const { a, t, b } = setup("鷹橡");
  for (const name of ["符陣", "捕獸夾", "暗哨"]) b.build(a, name, 4);
  expect(b.targets(t, "A").every((x) => !("owner" in x))).toBe(true);
});
test("手動收盾可重播", () => {
  const { b } = setup("峻欽");
  const g = new BattleEngine(b.log.teams, 29);
  while (g.prepare()?.id !== 0 && g.winner < 0) {
    const a = g.pending!;
    g.play({ actor: a.id, key: "A", target: g.targets(a, "A")[0].id });
  }
  g.play({ actor: 0, key: "E", target: 5 });
  g.play({ actor: 0, key: "A", target: 0, reaction: "收盾" });
  g.prepare();
  expect(BattleEngine.replay(g.log).log).toEqual(g.log);
});

test("彙靈保留友魂並從友軍陣亡回能拉條，復活者快速回場", () => {
  const { a, b, t, f } = setup("彙靈"),
    x = b.units[1];
  a.energy = 0;
  const av = a.av;
  b.hurt(t, x, 9999);
  expect(a.energy).toBe(35);
  expect(a.av).toBeCloseTo(av / 2);
  f.souls(a);
  expect(x.v.魂).toBe(1);
  a.energy = 100;
  cast(b, a, x, "R");
  expect(f.timers[0].av).toBe(36);
  f.resolve(f.timers[0]);
  expect(x.av).toBeCloseTo(2000 / x.speed);
  expect(x.hp).toBe(x.max / 2);
});
test("哨騎衝陣號不再同時增加速度", () => {
  const { a, b } = setup("哨騎");
  const x = b.units[1],
    av = x.av,
    speed = x.speed;
  cast(b, a, x, "Q");
  expect(x.av).toBeCloseTo(av * 0.73);
  expect(x.speed).toBe(speed);
});
