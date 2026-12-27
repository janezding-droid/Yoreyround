import type { Unit, Key } from "../types";
import type { BattleEngine } from "./BattleEngine";
import { bad } from "./BattleEngine";
import { twins } from "../data/twins";
import { base } from "./TimelineAV";
export const allySkill = (u: Unit, k: Key) =>
  ["哨騎Q", "盟煦E", "緻璞Q", "彙靈E"].includes(u.name + k);
export const areaSkill = (u: Unit, k: Key) =>
  "右鋭Q 炳漢Q 虹胤E 鴻罡Q 城礫Q 城礫E 勁樺Q 勁樺E 哨騎Q 硯帛Q 雁序E 勇志E 哨虞Q 雨槐Q 雨槐E 盟煦Q 郡埕E"
    .split(" ")
    .includes(u.name + k);
export function cast(b: BattleEngine, a: Unit, t: Unit, k: Key, name = a.name) {
  const i = a.side,
    f = b.team(i),
    e = b.team(1 - i),
    near = e.filter((x) => Math.abs(x.slot - t.slot) <= 1);
  const stat = (x: Unit, s: string, d = 2) => b.status(x, s, d, a),
    self = (s: string, d = 2) => stat(a, s, d);
  const hit = (x: Unit, n: number, m = "單體", sure = false) =>
    b.hit(a, x, n, m, sure);
  const all = (n: number, l = e) => l.forEach((x) => hit(x, n, "範圍"));
  const splash = (n: number) =>
    near.forEach((x) => hit(x, x === t ? n : n * 0.62, "範圍"));
  const put = (s: string) => b.build(a, s),
    has = (s: string) => b.cm.list(i, s);
  function consume(s: string) {
    const list = has(s);
    for (const c of list) b.break(a, c);
    return list.length;
  }
  const wave = (n: number, l = e) => l.forEach((x) => b.shift(x, n));
  const buff = (l: Unit[], s: string, d = 2) => l.forEach((x) => stat(x, s, d));
  const lowest = [...f].sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
  a.v.技能 = +(k !== "A");
  if (name === "峻欽") a.v.蓄 = +(k === "A" || k === "E");
  if (name === "鴻罡") {
    const j = "AQER".indexOf(k);
    if (a.v.招 !== j) a.v.星 = (a.v.星 || 0) + 1;
    a.v.招 = j;
  }
  if (name === "陰嚎" && k !== "A") buff(e, "死期", 4);
  if (name === "哨騎" && (k === "Q" || k === "E")) {
    const j = b.find(i, twins.哨騎);
    if (j)
      b.queue.push(() =>
        e.filter((x) => x.s.顯形).forEach((x) => b.hit(j, x, 90, "追擊")),
      );
  }
  if (k === "A") {
    let n = 145;
    if (a.v.強) {
      n *= 2.2;
      a.v.強 = 0;
    }
    if (name === "釋弘" && bad.some((s) => t.s[s])) {
      n *= 1.5;
      b.reduce(a);
    }
    if (name === "郡埕" && has("長矛").length) n += 85;
    if (name === "緻璞" && consume("玉屏")) all(155);
    if (name === "衛亭") {
      if (a.v.爆) {
        all(95, near);
        a.v.爆 = 0;
      }
      consume("炸藥桶");
    }
    if (hit(t, n)) {
      if (name === "雨槐") {
        b.heal(a, lowest, 125);
        b.reduce(a);
      }
      if (name === "炳漢") {
        b.heal(a, a, 90);
        b.reduce(a);
      }
      if (a.s.水刃) all(105, near);
    }
  } else
    switch (name + k) {
      case "右鋭Q":
        for (const x of near) {
          const n = x.v.流血 || 0;
          if (hit(x, 150, "範圍") && n) {
            b.hurt(a, x, n * 65);
            b.heal(a, a, n * 40);
            a.v.E = x.v.流血 = x.s.流血 = 0;
          }
        }
        break;
      case "右鋭E":
        for (let j = 0; j < 4 && b.team(1 - i).length; j++)
          hit(b.rng.pick(b.team(1 - i)), 64 + j * 20);
        break;
      case "右鋭R":
        for (let j = 0; j < 5; j++) hit(t, 110, "單體", j === 4);
        break;
      case "炳漢Q":
        all(90);
        buff(e, "灼燒");
        buff(e, "火海", 3);
        break;
      case "炳漢E":
        hit(t, 260);
        for (const x of e)
          if (x.s.火海) {
            hit(x, 120, "範圍");
            x.s.火海 = 0;
          }
        break;
      case "炳漢R":
        for (let j = 0; j < 3; j++) all(86);
        buff(e, "火海", 3);
        break;
      case "虹胤Q":
        put("烽火台");
        b.shift(a, -0.35);
        hit(t, 195);
        stat(t, "灼燒");
        break;
      case "虹胤E":
        splash(130 + consume("烽火台") * 100);
        buff(near, "灼燒");
        break;
      case "虹胤R":
        for (let j = 0; j < 2; j++) all(110 + 45 * has("烽火台").length);
        break;
      case "貫成Q":
        self("免控", 3);
        self("馬勢", 3);
        b.shield(a, a, 170);
        break;
      case "貫成E": {
        const c = b.cm.list(1 - i)[0];
        if (c) {
          b.break(a, c);
          hit(t, 220);
        }
        hit(t, 220);
        break;
      }
      case "貫成R":
        b.cm.list(1 - i).forEach((c) => b.break(a, c));
        for (let j = 0; j < 5; j++) {
          all(48);
          wave(0.1);
        }
        break;
      case "鴻罡Q":
        splash(175);
        wave(0.55, near);
        a.v.星 += near.filter((x) => x.av >= 2 * base(x)).length;
        break;
      case "鴻罡E":
        for (const x of [t, ...e.filter((x) => x !== t)].slice(0, 3))
          hit(x, 165, "穿透");
        break;
      case "鴻罡R":
        for (let j = 0; j < 7; j++) hit(t, 82);
        break;
      case "鑫鎧Q":
        self("反彈", 2);
        break;
      case "鑫鎧E":
        hit(t, b.cm.items.some((c) => c.hp && c.name === "岩牆") ? 350 : 230);
        b.shift(t, 0.48);
        break;
      case "鑫鎧R":
        all(210);
        put("四劍掩體");
        break;
      case "城礫Q":
        put("岩牆");
        splash(135);
        break;
      case "城礫E":
        hit(t, 200);
        buff(near, "火徑");
        if (consume("岩牆")) {
          all(150);
          buff(e, "灼燒");
        }
        break;
      case "城礫R":
        e.forEach((x) => hit(x, 250, "穿透"));
        wave(0.65);
        buff(e, "緩速");
        break;
      case "峻欽Q":
        hit(t, 190 + (a.v.承 || 0) / 2);
        a.v.承 = a.s.舉盾 = t.s.馬勢 = t.s.固守 = t.v.蓄 = 0;
        b.shift(t, 0.5);
        break;
      case "峻欽E":
        self("舉盾", 3);
        b.shield(a, a, 235);
        break;
      case "峻欽R":
        all(230);
        wave(0.65);
        break;
      case "勁樺Q": {
        self("固守");
        const v = a.v.岳 || 0;
        a.v.岳 = 0;
        b.queue.push(() => {
          all(72 + v * 0.45);
          wave(0.18);
        });
        break;
      }
      case "勁樺E":
        splash(175 + (a.v.岳 || 0));
        a.v.岳 = 0;
        buff(near, "緩速");
        break;
      case "勁樺R":
        splash(380);
        b.shift(a, -0.65);
        break;
      case "哨騎Q": {
        const flag = has("軍旗").length;
        wave(-0.38, flag ? f : [t]);
        wave(0.15, flag ? e : e.slice(0, 1));
        buff(flag ? f : [t], "加速");
        break;
      }
      case "哨騎E":
        if (consume("軍旗")) {
          buff(f, "安全");
          buff(e, "緩速");
        } else put("軍旗");
        break;
      case "哨騎R":
        for (const x of f) {
          for (const s of bad) x.s[s] = 0;
          x.v.流血 = x.v.死期 = 0;
          b.speed(x);
        }
        buff(f, "免控");
        wave(-0.55, f);
        break;
      case "釋弘Q":
        hit(t, 200);
        stat(t, "鎖定", 3);
        b.shift(t, 0.4);
        break;
      case "釋弘E":
        for (let j = 0; j < 3; j++) hit(t, 90);
        stat(t, "沉默", 1);
        stat(t, "易傷");
        break;
      case "釋弘R":
        for (const x of e) hit(x, x.s.沉默 || x.s.鎖定 ? 380 : 200, "範圍");
        wave(0.22);
        break;
      case "官儀Q":
        put("符陣");
        break;
      case "官儀E":
        b.shift(a, -0.75);
        a.v.強 = 1;
        break;
      case "官儀R":
        b.cm.field = { name: "八卦", owner: a, target: t, life: 2 };
        buff(e, "沉默", 1);
        buff(e, "緩速", 1);
        break;
      case "硯帛Q":
        splash(170);
        wave(0.14, near);
        buff(near, "浪痕");
        break;
      case "硯帛E":
        hit(t, t.s.浪痕 ? 370 : 185);
        b.heal(a, a, 120);
        break;
      case "硯帛R":
        all(240);
        wave(0.24);
        self("加速", 3);
        break;
      case "辛符Q":
        hit(t, 180);
        stat(t, "墨漬");
        stat(t, "顯形");
        break;
      case "辛符E":
        self("改寫", 4);
        break;
      case "辛符R":
        all(200);
        for (const x of e) stat(x, "封印", b.rng.next() < 0.5 ? 1 : 2);
        break;
      case "鼎渝Q":
        self("逆流", 3);
        break;
      case "鼎渝E":
        for (let j = 0; j < 3; j++) hit(t, 85);
        b.shift(a, -0.3);
        break;
      case "鼎渝R":
        self("水刃", 2);
        break;
      case "雁序Q":
        hit(t, 190);
        self("高閃");
        break;
      case "雁序E":
        buff(f, "閃避");
        buff(e, "標記", 3);
        break;
      case "雁序R":
        all(220);
        buff(e, "緩速");
        buff(e, "標記", 3);
        break;
      case "楷輒Q":
        hit(t, 160);
        stat(t, "藤網", 3);
        stat(t, "緩速");
        break;
      case "楷輒E":
        self("隱身", 3);
        self("加速", 3);
        break;
      case "楷輒R":
        hit(t, t.s.藤網 ? 640 : 410, "穿透");
        if (t.s.藤網) a.v.E = 0;
        break;
      case "勇志Q":
        self("前壓");
        hit(t, 255 + 35 * has("靈狼").length);
        b.shift(t, 0.3);
        break;
      case "勇志E":
        buff(f, "增傷");
        buff(e, "緩速");
        break;
      case "勇志R":
        for (let j = 0; j < 3; j++) put("靈狼");
        break;
      case "裳婷Q":
        put("殘影");
        self("閃避");
        break;
      case "裳婷E":
        hit(t, 290);
        self("高閃");
        break;
      case "裳婷R":
        for (let j = 0; j < 3; j++) b.queue.push(() => hit(t, 185, "追擊"));
        break;
      case "哨虞Q":
        splash(180);
        buff(near, "顯形");
        break;
      case "哨虞E":
        put("暗哨");
        break;
      case "哨虞R":
        for (let j = 0; j < 3; j++) {
          all(70);
          const x = e.find((x) => x.hp && x.s.顯形);
          if (x) hit(x, 85, "單體", true);
        }
        break;
      case "雨槐Q":
        f.forEach((x) => b.heal(a, x, 90));
        buff(f, "增傷");
        buff(e, "易傷");
        break;
      case "雨槐E":
        all(90);
        wave(0.22);
        for (const x of e) if (b.rng.next() < 0.3) stat(x, "定身", 1);
        break;
      case "雨槐R":
        buff(f, "靜滯", 1);
        break;
      case "盟煦Q":
        splash(140);
        buff(near, "致盲", 1);
        if (near.some((x) => x.s.致盲)) {
          a.v.E = 0;
          a.v.強 = 1;
        }
        break;
      case "盟煦E":
        b.shield(a, t, 260);
        stat(t, "日冕", 3);
        b.shift(t, -0.35);
        break;
      case "盟煦R":
        hit(t, t.s.致盲 ? 700 : 350, "單體", true);
        break;
      case "茈菘Q":
        hit(t, 195);
        b.shift(a, -0.28);
        stat(t, "藤種", 2);
        break;
      case "茈菘E":
        b.heal(a, lowest, 190);
        if (t.s.中毒) stat(t, "定身", 1);
        stat(t, "中毒", 3);
        stat(t, "緩速");
        b.vine(a, t);
        break;
      case "茈菘R":
        buff(e, "劇毒", 3);
        buff(e, "禁拉", 3);
        e.forEach((x) => b.vine(a, x));
        break;
      case "彙靈Q":
        hit(t, 150);
        b.status(a, "鎖魂", 3, t);
        break;
      case "彙靈E":
        stat(t, "分魂", 3);
        b.shield(a, t, 140);
        break;
      case "彙靈R":
        t.s = {};
        t.v.魂 = 0;
        t.hp = Math.round(t.max / 2);
        b.speed(t);
        t.av = base(t);
        a.v.已復 = 1;
        a.heal += t.hp;
        b.event("復活", a, t, t.hp);
        break;
      case "緻璞Q":
        stat(t, "玉片", 4);
        b.shift(t, -0.24);
        b.shield(a, t, 115);
        break;
      case "緻璞E": {
        const c = b.cm.list(i).find((x) => x.hp < x.max);
        if (c) c.hp = c.max;
        else put("玉屏");
        break;
      }
      case "緻璞R":
        buff(f, "免死", 999);
        wave(0.4);
        break;
      case "衛亭Q":
        put("弩塔");
        b.shift(a, -0.22);
        break;
      case "衛亭E":
        put("炸藥桶");
        break;
      case "衛亭R":
        for (let j = 0; j < 3; j++)
          e.forEach((x) => hit(x, j === 2 ? 120 : 72, "穿透"));
        consume("炸藥桶");
        break;
      case "郡埕Q":
        hit(t, 210);
        put("長矛");
        break;
      case "郡埕E": {
        const n = 100 + 95 * (consume("長矛") + consume("矛柵"));
        e.forEach((x) => hit(x, n, "穿透"));
        break;
      }
      case "郡埕R":
        all(220);
        wave(0.3);
        put("矛柵");
        break;
      case "陰嚎Q":
        put("喪鐘");
        break;
      case "陰嚎E":
        all(145);
        wave(0.25);
        for (const x of e)
          if (x.v.死期 >= 3) {
            stat(x, "定身", 1);
            x.s.死期 = x.v.死期 = 0;
          }
        break;
      case "陰嚎R":
        buff(e, "送終", 2);
        break;
      case "鷹橡Q":
        hit(t, 150);
        stat(t, "獵網", 3);
        break;
      case "鷹橡E":
        put("捕獸夾");
        break;
      case "鷹橡R":
        buff(e, "獵圍", 1);
        buff(e, "緩速");
        wave(0.15);
        break;
      case "崇役Q":
        hit(t, 160);
        stat(t, "帥令", 3);
        for (const x of f) t.v["令" + x.id] = 0;
        break;
      case "崇役E":
        put("霸陣旗");
        break;
      case "崇役R":
        b.cm.field = { name: "決鬥", owner: a, target: t, life: 3 };
        self("增傷", 3);
        hit(t, 320);
        break;
      default:
        throw Error("技能不存在");
    }
  if (name === "鴻罡" && a.v.星 >= 7) {
    a.v.星 = a.v.E = 0;
    b.queue.push(() => hit(t, 350, "追擊"));
  }
  a.v.技能 = 0;
}
