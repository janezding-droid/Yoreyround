import type { Unit, CustomState, Construct } from "../types";
import type { BattleEngine } from "./BattleEngine";
import { base } from "./TimelineAV";
const gauges: Record<string, string> = {
  右鋭: "弒王",
  炳漢: "重擊",
  虹胤: "火線",
  貫成: "衝鋒",
  鴻罡: "七星",
  鑫鎧: "反射",
  城礫: "岩域",
  峻欽: "承",
  勁樺: "岳",
  哨騎: "軍旗",
  釋弘: "天鎖",
  官儀: "護",
  硯帛: "潮盾",
  辛符: "墨",
  鼎渝: "反斬",
  雁序: "靈鷹",
  楷輒: "背襲",
  勇志: "孤狼",
  裳婷: "綾影",
  哨虞: "邊哨",
  雨槐: "王旗",
  盟煦: "光柱",
  茈菘: "藤",
  彙靈: "牽魂",
  緻璞: "琢磨",
  衛亭: "落空",
  郡埕: "列矛",
  陰嚎: "倒數",
  鷹橡: "獵",
  崇役: "軍令",
};
export function state(name: string): CustomState {
  return {
    gauge: gauges[name],
    phase: name === "勁樺" ? "持斧" : "待命",
    stars: [],
    counters: {},
  };
}
export const close = (a: Unit, t: Unit, r = 1) =>
  Math.abs(a.slot - t.slot) <= r;
export const between = (x: number, a: number, b: number) =>
  x >= Math.min(a, b) && x <= Math.max(a, b);
export const clamp = (x: number) => Math.min(4, Math.max(0, x));
export const sources = [
  "一段",
  "二段",
  "三段",
  "天罡掌",
  "步罡",
  "閃擊",
  "追擊",
];
export function light(a: Unit, k?: string) {
  const s = a.customState.stars;
  const n = k || sources.find((x) => !s.includes(x));
  if (n && !s.includes(n)) s.push(n);
  a.v.七星 = s.length;
}
export type Zone = {
  owner: Unit;
  kind: string;
  side: number;
  lane: number;
  radius: number;
  life: number;
};
export type Timer = {
  name: string;
  owner: Unit;
  target: Unit;
  speed: number;
  av: number;
  lanes: number[];
};
export class Field {
  zones: Zone[] = [];
  timers: Timer[] = [];
  constructor(public b: BattleEngine) {}
  near(side: number, name: string, slot: number, r = 1) {
    return this.b.cm.list(side, name).find((c) => Math.abs(c.lane - slot) <= r);
  }
  cover(t: Unit) {
    return this.b.cm
      .list(t.side)
      .find(
        (c) =>
          c.tags.includes("blocking") &&
          (c.name === "四劍掩體" || Math.abs(t.slot - c.lane) <= 1),
      );
  }
  visible(t: Unit) {
    return !!t.s.顯形 || (!t.s.隱身 && !this.at(t, "羽幕"));
  }
  zone(
    owner: Unit,
    kind: string,
    side: number,
    lane: number,
    radius: number,
    life: number,
  ) {
    this.zones = this.zones.filter(
      (x) => x.owner !== owner || x.kind !== kind || x.side !== side,
    );
    this.zones.push({ owner, kind, side, lane, radius, life });
    this.b.event(kind, owner, owner, life);
  }
  at(t: Unit, kind: string) {
    return this.zones.find(
      (z) =>
        z.side === t.side &&
        z.kind === kind &&
        Math.abs(z.lane - t.slot) <= z.radius,
    );
  }
  delay(
    owner: Unit,
    target: Unit,
    name: string,
    av: number,
    lanes: number[] = [],
  ) {
    this.timers.push({ owner, target, name, av, speed: 100, lanes });
    this.b.event(
      "預警",
      owner,
      target,
      0,
      name + " " + lanes.map((x) => x + 1).join("、"),
    );
  }
  interrupt(u: Unit) {
    if (u.v.牽魂) {
      u.v.牽魂 = 0;
      u.customState.phase = "中斷";
      this.timers = this.timers.filter(
        (x) => x.owner !== u || x.name !== "牽魂",
      );
      this.b.event("引導中斷", u);
    }
  }
  resolve(timer: Timer) {
    const { name, owner: a, target: t, lanes } = timer,
      b = this.b;
    this.timers.splice(this.timers.indexOf(timer), 1);
    if (name === "牽魂") {
      if (a.hp && a.v.牽魂 && !a.s.沉默 && !t.hp && t.v.魂 && close(a, t)) {
        t.hp = Math.round(t.max / 2);
        t.s = {};
        t.v.魂 = 0;
        t.v.死期 = t.v.流血 = 0;
        b.speed(t);
        t.av = base(t);
        a.heal += t.hp;
        a.v.已復 = 1;
        b.event("復活", a, t, t.hp);
      } else b.event("牽魂失敗", a, t);
      a.v.牽魂 = 0;
      a.customState.phase = "待命";
    } else if (name === "北斗") {
      const lane = lanes.shift()!;
      b.event("北斗落點", a, a, lane + 1);
      for (const x of b
        .team(1 - a.side)
        .filter((x) => x.slot === lane && !x.s.位移)) {
        if (b.hit(a, x, 156, "範圍")) light(a, "追擊");
      }
      if (lanes.length) {
        timer.av = 19;
        this.timers.push(timer);
      }
    } else if (name === "日柱") {
      const x = t.hp ? t : this.nearest(a);
      if (x) b.hit(a, x, x.s.致盲 ? 650 : 350, "單體", true);
      a.v.光柱 = 0;
    } else if (name === "送終") {
      for (const x of b.team(1 - a.side)) {
        if (this.cover(x)) {
          b.event("掩體避鐘", a, x);
          continue;
        }
        b.hurt(a, x, 220 + 100 * (x.v.死期 || 0));
      }
      a.v.倒數 = 0;
    }
    b.flush();
  }
  nearest(a: Unit) {
    return this.b
      .team(1 - a.side)
      .sort((x, y) => Math.abs(x.slot - a.slot) - Math.abs(y.slot - a.slot))[0];
  }
  locked(t: Unit) {
    const f = this.b.cm.field;
    return f?.name === "決鬥" && (f.target === t || f.owner === t);
  }
  tether(t: Unit) {
    if (!t.s.鎖定) return false;
    t.s.鎖定 = 0;
    t.slot = t.v.原位;
    this.b.event("天鎖拉回", t);
    return true;
  }
  line(t: Unit, from = t.slot) {
    const b = this.b,
      posts = b.cm.list(1 - t.side, "烽火台");
    for (const l of posts)
      for (const r of posts)
        if (
          l.id < r.id &&
          Math.abs(l.lane - r.lane) <= 2 &&
          Math.max(from, t.slot) >= Math.min(l.lane, r.lane) &&
          Math.min(from, t.slot) <= Math.max(l.lane, r.lane)
        ) {
          b.status(t, "灼燒", 3, l.owner);
          b.status(t, "顯形", 2, l.owner);
          l.owner.v.火線 = 1;
          return;
        }
  }
  souls(u: Unit) {
    for (const x of this.b.units.filter((x) => !x.hp && x.v.魂)) {
      if (u.name === "彙靈" && close(u, x)) {
        if (x.side === u.side && u.energy >= 100 && !u.v.已復) continue;
        x.v.魂 = 0;
        this.b.heal(u, u, 120);
        u.v.E = 0;
        this.b.event("吸魂", u, x);
      } else if (x.side !== u.side && x.slot === u.slot) {
        x.v.魂 = 0;
        this.b.event("踏滅", u, x);
      }
    }
  }
  contact(t: Unit, from = t.slot, moving = false) {
    const b = this.b;
    this.line(t, from);
    for (const c of b.cm.list(1 - t.side)) {
      const o = c.owner;
      if (!between(c.lane, from, t.slot)) continue;
      if (c.tags.includes("trap")) {
        c.hp = 0;
        b.event("踩中", t, c);
        b.status(t, "顯形", 2, o);
        if (c.name !== "暗哨") b.status(t, "定身", 1, o);
        if (c.name === "符陣") o.v.E = 0;
        if (c.name === "捕獸夾") {
          o.v.獵 = 1;
          const j = b.find(o.side, "陰嚎");
          if (j) b.status(t, "死期", 4, j);
        }
      }
      if (c.name === "炸藥桶" && moving) b.break(o, c);
      if (c.name === "獵網") b.status(t, "定身", 1, o);
      if (c.name === "藤種" && this.visible(t) && !moving)
        for (const x of b.team(t.side).filter((x) => close(x, t)))
          b.status(x, "中毒", 2, o);
    }
    if (moving) {
      for (const z of this.zones.filter(
        (z) =>
          z.side === t.side &&
          Math.min(from, t.slot) <= z.lane + z.radius &&
          Math.max(from, t.slot) >= z.lane - z.radius,
      )) {
        if (z.kind === "藤線") this.vine(z.owner, t);
        if (z.kind === "羽幕")
          b.status(t, z.owner.side === t.side ? "加速" : "標記", 2, z.owner);
        if (z.kind === "地裂") b.status(t, "緩速", 2, z.owner);
      }
      for (const c of b.cm.list(1 - t.side, "矛柵"))
        if (t.slot !== c.gap) b.hurt(c.owner, t, 75);
      this.souls(t);
    }
  }
  vine(a: Unit, t: Unit) {
    const b = this.b;
    if (a.side === t.side) b.heal(a, t, 165);
    else {
      if (t.s.中毒 || t.s.劇毒) b.status(t, "定身", 1, a);
      b.status(t, "中毒", 3, a);
      b.status(t, "緩速", 2, a);
    }
  }
  travel(
    t: Unit,
    to: number,
    mode: "步行" | "推擠" | "瞬移" | "召回" = "步行",
  ) {
    const b = this.b,
      old = t.slot;
    if (
      !t.hp ||
      old === to ||
      to < 0 ||
      to > 4 ||
      t.s.固守 ||
      this.locked(t) ||
      this.tether(t)
    )
      return false;
    if (
      (t.s.定身 && mode !== "召回") ||
      (mode === "推擠" && this.near(t.side, "霸陣旗", old))
    )
      return false;
    if (t.s.藤環 && mode !== "瞬移" && mode !== "召回") {
      b.status(t, "定身", 1);
      return false;
    }
    if (t.s.獵圍 && to === t.v.缺口 && mode !== "推擠") t.s.獵圍 = 0;
    t.slot = to;
    t.v.蓄 = 0;
    t.v.移動 = 1;
    if (mode === "瞬移") b.status(t, "位移", 1);
    b.event(mode, t, t, to + 1);
    if (mode !== "召回") this.contact(t, mode === "瞬移" ? to : old, true);
    return true;
  }
  push(a: Unit, t: Unit, d: number) {
    if (this.near(t.side, "霸陣旗", t.slot) || t.s.固守) return false;
    const wall = this.cover(t),
      edge = t.slot === 0 || t.slot === 4;
    if (wall || edge) {
      this.b.event("撞牆", a, t);
      if (wall && a.name === "鑫鎧") this.b.break(a, wall);
      return true;
    }
    this.travel(t, clamp(t.slot + d), "推擠");
    return false;
  }
  launch(t: Unit, a: Unit) {
    if (t.s.免控 || t.s.固守 || this.near(t.side, "霸陣旗", t.slot)) return;
    this.interrupt(t);
    this.b.status(t, "浮空", 1, a);
    this.b.shift(t, 0.4);
  }
  eagle(a: Unit) {
    a.s.偵察 = 0;
    a.customState.phase = "待命";
    for (const t of this.b.team(1 - a.side))
      if (Math.abs(t.slot - a.v.靈鷹) <= 1) this.b.hit(a, t, 220, "範圍");
  }
}
// 各角色以自身量表、架勢與當前場地決定可觀測狀態。
export function synchronize(b: BattleEngine, u: Unit) {
  const { s, v, customState: c } = u,
    own = (name: string) => b.cm.list(u.side, name);
  const mode = (value: string) => {
    c.phase = u.hp ? value : "陣亡";
  };
  switch (u.name) {
    case "右鋭":
      mode(!v.E ? "飛環就緒" : "收環");
      break;
    case "炳漢":
      mode(s.旋轉 ? "煉獄旋轉" : v.重擊 === 2 ? "重擊就緒" : "蓄力");
      break;
    case "虹胤":
      v.火線 = own("烽火台").filter((x) =>
        own("烽火台").some(
          (y) => x.id < y.id && Math.abs(x.lane - y.lane) <= 2,
        ),
      ).length;
      mode(v.火線 ? "連烽" : "待點烽");
      break;
    case "貫成":
      mode(s.馬勢 ? "蓄勢" : s.易傷 ? "空檔" : "騎陣");
      break;
    case "鴻罡":
      mode(c.stars.length === 7 ? "七星齊明" : "步罡");
      break;
    case "鑫鎧":
      mode(v.反射 ? "劍陣" : "禦守");
      break;
    case "城礫":
      v.岩域 =
        own("岩牆").length + b.field.zones.filter((z) => z.owner === u).length;
      mode(v.岩域 ? "不動心印" : "投石");
      break;
    case "峻欽":
      mode(s.舉盾 ? "舉盾" : v.蓄 ? "守崖" : "行軍");
      break;
    case "勁樺":
      mode(s.空手 ? "空手" : s.固守 ? "架斧" : "持斧");
      break;
    case "哨騎":
      v.軍旗 = own("軍旗").length;
      mode(v.軍旗 ? "可召回" : "衝陣");
      break;
    case "釋弘":
      v.天鎖 = b.team(1 - u.side).filter((x) => x.s.鎖定).length;
      mode(v.天鎖 ? "鎖鏈維持" : "回聲");
      break;
    case "官儀":
      mode(v.護 ? "護身已用" : "八卦護身");
      break;
    case "硯帛":
      v.潮盾 = u.shield;
      mode(u.shield >= 160 ? "滿潮" : "漲潮");
      break;
    case "辛符":
      mode(s.改寫 ? "墨幕" : "集墨");
      break;
    case "鼎渝":
      mode(s.逆流 ? "逆流" : s.水刃 ? "雙刀" : s.僵直 ? "僵直" : "流轉");
      break;
    case "雁序":
      mode(s.偵察 ? "離體" : "歸巢");
      break;
    case "楷輒":
      mode(s.隱身 ? "潛行" : "現身");
      break;
    case "勇志":
      v.孤狼 = +!b.team(u.side).some((x) => x !== u && close(x, u));
      mode(v.孤狼 ? "孤狼" : "結陣");
      break;
    case "裳婷":
      v.綾影 = own("幻身").length;
      mode(v.可返 ? "返身" : v.綾影 ? "換影" : "綾幕");
      break;
    case "哨虞":
      v.邊哨 = b.team(1 - u.side).filter((x) => x.s.顯形).length;
      mode(v.邊哨 ? "追蹤" : "巡哨");
      break;
    case "雨槐":
      v.王旗 = s.王旗 || 0;
      mode(v.王旗 ? "王旗光環" : "遊俠");
      break;
    case "盟煦":
      mode(v.強 ? "日耀" : "聖衛");
      break;
    case "茈菘":
      mode(v.藤 === 2 ? "毒發將至" : "滋蔓");
      break;
    case "彙靈":
      mode(v.牽魂 ? "復活引導" : v.已復 ? "牽魂已用" : "擺渡");
      break;
    case "緻璞":
      mode(own("玉屏").length ? "可碎屏" : "琢玉");
      break;
    case "衛亭":
      mode(v.爆 ? "爆裂就緒" : "架弩");
      break;
    case "郡埕":
      v.列矛 = own("長矛").length + own("矛柵").length;
      mode(v.列矛 ? "可號令" : "列陣");
      break;
    case "陰嚎":
      mode(v.倒數 ? "送終倒數" : "催命");
      break;
    case "鷹橡":
      mode(v.獵 ? "獵徑倍傷" : "埋伏");
      break;
    case "崇役":
      v.軍令 = b.team(1 - u.side).filter((x) => x.s.帥令).length;
      mode(b.cm.field?.owner === u ? "決鬥" : "霸陣");
      break;
  }
}
