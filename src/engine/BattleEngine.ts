import { Field, state, close, light, between, synchronize } from "./Field";
import type {
  Unit,
  Construct,
  Target,
  Key,
  ReplayLog,
  Command,
} from "../types";
import { agents } from "../data/agents";
import { bonus } from "../data/synergies";
import { twins } from "../data/twins";
import { SeededRNG } from "./SeededRNG";
import { base, advance, move } from "./TimelineAV";
import { ConstructManager } from "./ConstructManager";
import { cast, allySkill, areaSkill } from "./EffectResolver";
export const bad =
  "流血 灼燒 中毒 死期 定身 沉默 致盲 易傷 緩速 封印 禁拉 顯形 鎖定 墨漬 藤網 獵網 標記 劇毒".split(
    " ",
  );
export class BattleEngine {
  units: Unit[];
  rng: SeededRNG;
  log: ReplayLog;
  bon: number[][];
  cm = new ConstructManager();
  field = new Field(this);
  turn = 0;
  pending?: Unit;
  // 一次施技只開一次反射視窗，多段投射物共用這次格擋。
  reflected?: Set<number>;
  queue: (() => void)[] = [];
  constructor(teams: string[], seed = 1) {
    if (teams.length !== 10) throw Error("需要十人");
    this.log = { teams: [...teams], seed, events: [], commands: [] };
    this.rng = new SeededRNG(seed);
    this.units = teams.map((name, id) => {
      const a = agents.find((x) => x.name === name)!;
      const customState = state(name);
      return {
        customState,
        a,
        name,
        id,
        side: id < 5 ? 0 : 1,
        slot: id % 5,
        hp: a.hp,
        max: a.hp,
        shield: 0,
        energy: 40,
        speed: a.speed,
        av: 0,
        s: {},
        v: customState.counters,
        damage: 0,
        heal: 0,
        taken: 0,
      };
    });
    this.bon = [0, 1].map((i) => bonus(this.team(i).map((u) => u.a.faction)));
    for (const u of this.units) {
      u.speed += this.bon[u.side][3];
      u.av = base(u);
      this.shield(u, u, u.max * this.bon[u.side][1]);
    }
  }
  team(i: number) {
    return this.units.filter((x) => x.side === i && x.hp > 0);
  }
  find(i: number, n: string) {
    return this.team(i).find((x) => x.name === n);
  }
  get winner() {
    return !this.team(0).length
      ? 1
      : !this.team(1).length
        ? 0
        : this.turn >= 80
          ? 2
          : -1;
  }
  event(kind: string, a: Target, t: Target = a, value = 0, text = kind) {
    this.log.events.push({
      turn: this.turn,
      kind,
      actor: a.id,
      target: t.id,
      value,
      text:
        a.name +
        "・" +
        text +
        (a !== t ? " → " + t.name : "") +
        (value ? " " + value : ""),
    });
  }
  status(u: Unit, k: string, n = 2, a = u) {
    if (
      (u.s.免控 && ["定身", "沉默", "致盲", "緩速", "暈眩"].includes(k)) ||
      (k === "致盲" && u.name === "盟煦")
    )
      return;
    if (k === "沉默") this.field.interrupt(u);
    u.s[k] = Math.max(u.s[k] || 0, n);
    u.v[k + "源"] = a.id;
    if (k === "死期" || k === "流血") u.v[k] = Math.min(3, (u.v[k] || 0) + 1);
    if (k === "中毒" || k === "劇毒") u.s.枯萎 = Math.max(u.s.枯萎 || 0, n);
    if (k === "顯形") u.s.隱身 = 0;
    this.speed(u);
    this.event("狀態", a, u, n, k);
  }
  speed(u: Unit) {
    const old = u.speed;
    u.speed =
      (u.a.speed + this.bon[u.side][3]) *
      (1 +
        (u.s.空手 ? 0.55 : 0) +
        (u.s.水路 ? 0.65 : 0) +
        (u.s.急行 ? 0.4 : 0) +
        (u.s.加速 ? 0.25 : 0) -
        (u.s.緩速 ? 0.25 : 0));
    u.av *= old / u.speed;
  }
  line(t: Unit) {
    this.field.line(t);
  }
  shift(u: Unit, d: number) {
    if (d < 0 && (this.field.tether(u) || u.s.禁拉)) return;
    if (d > 0 && this.field.near(u.side, "霸陣旗", u.slot)) return;
    this.line(u);
    move(u, d);
    this.event(d > 0 ? "推條" : "拉條", u, u, Math.round(Math.abs(d) * 100));
  }
  energy(u: Unit, n: number) {
    if (!u.s.封印)
      u.energy = Math.min(100, u.energy + n * (1 + this.bon[u.side][2]));
  }
  heal(a: Unit, t: Unit, n: number) {
    if (!t.hp) return;
    const v = Math.min(
      t.max - t.hp,
      Math.round(n * (1 + this.bon[a.side][4]) * (t.s.枯萎 ? 0.5 : 1)),
    );
    if (v) {
      t.hp += v;
      a.heal += v;
      this.event("治療", a, t, v);
    }
  }
  shield(a: Unit, t: Unit, n: number) {
    const v = Math.round(n * (1 + this.bon[a.side][4]) * (t.s.枯萎 ? 0.5 : 1));
    if (v) {
      t.shield += v;
      this.event("護盾", a, t, v);
    }
  }
  reduce(u?: Unit) {
    if (u) u.v.E = Math.max(0, (u.v.E || 0) - 1);
  }
  build(u: Unit, n: string, lane = u.slot) {
    const c = this.cm.add(u, n, this.bon[u.side][5], lane);
    this.event("架設", u, c);
    return c;
  }
  break(a: Unit, c: Construct, n = 99999, boost = false) {
    if (!c.hp) return;
    c.hp = Math.max(0, c.hp - n);
    this.event(c.hp ? "受擊" : "摧毀", a, c);
    if (c.name === "玉屏" && a !== c.owner) {
      this.reduce(c.owner);
      c.owner.v.琢磨 = (c.owner.v.琢磨 || 0) + 1;
    }
    if (c.name === "殘影" || c.name === "幻身")
      this.status(a, "顯形", 2, c.owner);
    if (!c.hp) {
      if (a.name === "貫成" && c.side !== a.side) {
        this.shield(a, a, 120);
        this.reduce(a);
      }
      if (c.name === "炸藥桶") {
        const o = c.owner;
        for (const b of this.cm.list(c.side, c.name))
          this.break(o, b, 99999, boost);
        for (const t of this.team(1 - c.side))
          if (this.hit(o, t, boost ? 235 : 125, "追擊")) o.v.爆 = 1;
      }
    }
  }
  hurt(a: Unit, t: Unit, n: number, transfer = true) {
    if (!t.hp || n <= 0 || t.s.偵察) return;
    if (n > 0) t.s.隱身 = 0;
    if (transfer) {
      const guard = this.units[t.v.分魂源];
      if (t.s.分魂 && guard?.hp && guard !== t) {
        let share = n * 0.4;
        n -= share;
        const link = this.units[guard.v.鎖魂源];
        if (guard.s.鎖魂 && link?.hp) {
          share /= 2;
          this.hurt(guard, link, share, false);
        }
        this.hurt(a, guard, share, false);
      }
    }
    if (t.s.玉片) {
      t.v.玉損 = (t.v.玉損 || 0) + n;
      if (n >= 130 || t.v.玉損 >= 130) {
        if (n >= 130) n *= 0.5;
        t.s.玉片 = 0;
        const j = this.find(t.side, "緻璞");
        if (j) {
          this.reduce(j);
          j.v.琢磨 = (j.v.琢磨 || 0) + 1;
        }
      }
    }
    if (t.s.靜滯) {
      n *= 0.5;
      t.v.返 = (t.v.返 || 0) + n;
    }
    n = Math.round(n);
    const block = Math.min(n, t.shield);
    t.shield -= block;
    n -= block;
    if (block && !t.shield) {
      if (a.name === "貫成") {
        this.shield(a, a, 120);
        this.reduce(a);
      }
      if (t.s.日冕) {
        t.s.日冕 = 0;
        this.queue.push(() => this.hurt(t, a, 120, false));
      }
    }
    if (n >= t.hp && t.s.免死) {
      n = t.hp - 1;
      t.s.免死 = 0;
      t.v.鎖血 = 1;
      for (const x of this.team(1 - t.side)) this.shift(x, 0.35);
    }
    n = Math.min(t.hp, n);
    t.hp -= n;
    t.taken += n;
    a.damage += n;
    if (n) t.v.受傷 = 1;
    t.v["助" + a.id] = 1;
    this.event("傷害", a, t, n);
    this.energy(t, 5);
    if (t.name === "勁樺" && n) t.v.挨打 = 1;
    if (t.name === "勁樺") t.v.岳 = (t.v.岳 || 0) + n * 0.4;
    if (t.s.舉盾 && t.v.攔截) {
      t.v.承 = (t.v.承 || 0) + n + block;
      const j = this.find(t.side, twins.峻欽);
      if (j) j.v.岳 = (j.v.岳 || 0) + n * 0.2;
    }
    if (t.name === "官儀" && t.hp && t.hp < t.max * 0.3 && !t.v.護) {
      t.v.護 = 1;
      this.shield(t, t, 245);
    }
    if (!t.hp) {
      this.event("陣亡", t);
      t.v.魂 = 1;
      const ferryman = this.find(t.side, "彙靈");
      if (ferryman && !ferryman.v.已復 && !ferryman.v.牽魂) {
        this.energy(ferryman, 35);
        this.shift(ferryman, -0.5);
      }
      this.field.interrupt(t);
      if (this.cm.field?.owner === t) this.cm.field = undefined;
      for (const x of this.team(1 - t.side))
        if (t.v["助" + x.id]) {
          if (x.name === "右鋭") {
            x.v.E = 0;
            this.shift(x, -0.15);
            x.v.弒王 = (x.v.弒王 || 0) + 1;
          }
          if (x.name === "楷輒") x.v.E = 0;
          if (x.name === "勇志") this.reduce(x);
        }
      const c = this.find(1 - t.side, "崇役"),
        next = this.team(t.side).sort(
          (x, y) => Math.abs(x.slot - t.slot) - Math.abs(y.slot - t.slot),
        )[0];
      if (t.s.帥令 && c && next) {
        this.status(next, "帥令", 3, c);
        for (const member of this.team(c.side)) next.v["令" + member.id] = 0;
        this.reduce(c);
      }
    }
  }
  hit(a: Unit, t: Unit, n: number, mode = "單體", sure = false) {
    if (!t?.hp || t.s.偵察) return false;
    const ranged =
      /弩|弓|符|輪|杖|標槍|飛刀|擲石|鐘/.test(a.a.weapon) || mode === "投射";
    const direct = mode !== "追擊",
      single = ["單體", "穿透", "投射"].includes(mode),
      basic = a.customState.last === "A";
    const f = this.field;
    if (direct && !sure) {
      const g = this.find(t.side, "峻欽");
      if (ranged && g?.s.舉盾) t = g;
      const r = this.find(t.side, "鑫鎧");
      if (
        r &&
        ranged &&
        (!basic || mode === "投射") &&
        (r.v.反射 > 0 || this.reflected?.has(r.id))
      ) {
        if (!this.reflected?.has(r.id)) {
          this.reflected?.add(r.id);
          r.v.反射--;
          this.event("反射", r, a);
          this.shield(r, r, 70);
          this.reduce(r);
          if (!r.v.反射) {
            r.s.反彈 = 0;
            r.customState.phase = "待命";
          }
        }
        this.queue.push(() => {
          this.hit(r, a, n * 0.78, "追擊");
        });
        return false;
      }
      const wall =
        this.cm
          .list(t.side, "殘影")
          .find((c) => single && Math.abs(c.lane - t.slot) <= 1) || f.cover(t);
      if (
        wall &&
        mode !== "破陣" &&
        (single || (wall.name === "玉屏" && ranged))
      ) {
        this.break(a, wall, n);
        if (wall.name === "四劍掩體" && wall.owner.hp) {
          this.shield(wall.owner, wall.owner, 55);
          this.reduce(wall.owner);
        }
        return false;
      }
      if (
        (t.s.逆流 || t.s.水刃) &&
        mode !== "範圍" &&
        !a.s.隱身 &&
        mode !== "背襲"
      ) {
        t.s.逆流 = 0;
        t.v.E = 0;
        t.v.反斬 = 1;
        this.shift(t, -0.45);
        this.event("逆流", t, a);
        this.queue.push(() => {
          if (t.hp) {
            f.travel(t, a.slot, "瞬移");
            this.hit(t, a, 255, "追擊");
          }
        });
        return false;
      }
      const blind = a.s.致盲 && this.rng.next() < 0.85;
      if (a.s.致盲) a.s.致盲 = 0;
      if (
        blind ||
        (!f.near(a.side, "霸陣旗", t.slot) &&
          this.rng.next() <
            (t.s.高閃 ? 0.72 : t.s.閃避 ? 0.22 : t.name === "鴻罡" ? 0.16 : 0))
      ) {
        this.event(blind ? "落空" : "閃避", t);
        if (!blind) {
          t.v.閃後 = 1;
          if (t.name === "裳婷") {
            this.reduce(t);
            t.s.高閃 = 2;
            t.v.綾影 = 1;
          }
          if (t.name === "雁序") this.status(t, "加速");
        }
        return false;
      }
    }
    if (a.name === "鴻罡" && a.customState.stars.length === 7) {
      this.hurt(a, t, 400, false);
      a.customState.stars = [];
      a.v.七星 = a.v.E = 0;
      this.event("七星爆發", a, t);
    }
    if (a.v.反斬 && direct) {
      n *= 1.6;
      a.v.反斬 = 0;
    }
    if (f.at(a, "高地")) n *= 1.25;
    if (t.s.僵直) n *= 1.45;
    if (a.s.孤勇) n *= 1.24;
    if (a.name === "鷹橡" && direct) {
      const net = this.cm
        .list(a.side, "獵網")
        .find((c) => between(c.lane, a.slot, t.slot));
      if (net) {
        net.hp = 0;
        this.status(t, "定身", 1, a);
        this.status(t, "緩速", 2, a);
      }
    }
    const field = this.cm.field;
    if (
      field?.name === "決鬥" &&
      [field.owner, field.target].includes(a) !==
        [field.owner, field.target].includes(t)
    )
      n *= 0.25;
    if (a.s.增傷) n *= 1.24;
    if (t.s.易傷) n *= 1.18;
    if (
      t.s.帥令 &&
      (t.v["令" + a.id] || 0) <
        (f.near(a.side, "霸陣旗", t.slot) ||
        (field?.name === "決鬥" && field.target === t)
          ? 2
          : 1)
    ) {
      n *= 1.72;
      t.v["令" + a.id] = (t.v["令" + a.id] || 0) + 1;
    }
    if (t.s.舉盾 && ranged) t.v.承 = (t.v.承 || 0) + Math.round(n * 0.38);
    if (t.s.固守 || t.s.舉盾 || t.s.安全) n *= 0.62;
    if (t.name === "峻欽" && t.v.蓄 && mode !== "背襲" && !a.s.隱身) n *= 0.8;
    if (
      t.name === "勇志" &&
      !this.team(t.side).some((x) => x !== t && close(x, t))
    )
      n *= 0.78;
    if (t.name === "崇役")
      n *= 1 - this.team(a.side).filter((x) => close(t, x)).length * 0.09;
    if (
      t.name === "城礫" &&
      (this.cm.list(t.side, "岩牆").length ||
        f.zones.some((z) => z.owner === t))
    )
      n *= 0.8;
    if (this.cm.list(t.side, "四劍掩體").length) n *= 0.86;
    if (a.name === "炳漢") n *= 1 + 0.55 * (1 - a.hp / a.max);

    if (
      a.name === "勇志" &&
      !this.team(a.side).some((x) => x !== a && close(a, x))
    )
      n *= 1.45;
    if (a.name === "楷輒" && (a.s.隱身 || t.s.轉向)) {
      n *= 1.65;
      a.v.背襲 = (a.v.背襲 || 0) + 1;
    }
    a.s.隱身 = 0;
    if (a.name === "雁序" && basic && t.s.標記) {
      n *= 1.4;
      this.reduce(a);
    }
    if (t.s.顯形) {
      if (a.name === "哨虞" && basic) {
        n *= 1.48;
        t.s.顯形++;
      } else if (a.name !== "哨虞") this.reduce(this.find(a.side, "哨虞"));
    }
    if (a.s.戍令 && a.name !== "哨騎") this.reduce(this.find(a.side, "哨騎"));
    if (a.s.馬勢 && (basic || a.customState.last === "E")) {
      if (t.shield) n *= 2;
      this.shift(t, 0.45);
      a.s.馬勢 = 0;
    }
    if (a.v.獵) {
      n *= 2;
      a.v.獵 = 0;
    }
    if (this.rng.next() < 0.12) {
      n *= 1.5;
      this.event("暴擊", a, t);
    }
    t.v.攔截 = +(ranged && !!t.s.舉盾);
    this.hurt(a, t, n);
    t.v.攔截 = 0;
    if (a.name === "右鋭" && t.hp) {
      if (basic || a.customState.last === "E") this.status(t, "流血", 3, a);
      if (!basic) this.status(t, "易傷", 2, a);
    }
    if (a.name === "城礫" && a.v.技能) this.reduce(a);
    if (a.name === "釋弘" && a.v.技能) this.status(t, "緩速", 2, a);
    if (a.name === "硯帛") {
      if (a.shield < 160) {
        this.shield(a, a, 52);
        a.shield = Math.min(160, a.shield);
      }
      if (a.shield >= 160) this.reduce(a);
    }
    if (a.name === "茈菘" && basic) {
      a.v.藤 = a.v.毒標 === t.id ? (a.v.藤 || 0) + 1 : 1;
      a.v.毒標 = t.id;
      if (a.v.藤 >= 3) {
        this.status(t, "中毒", 3, a);
        a.v.藤 = 0;
      }
    }
    return true;
  }
  flush() {
    while (this.queue.length) this.queue.shift()!();
    for (const x of this.units) synchronize(this, x);
  }
  tick(c: Construct) {
    const foes = this.team(1 - c.side),
      a = c.owner;
    if (!foes.length) return;
    this.event("運作", c);
    switch (c.name) {
      case "弩塔":
      case "靈狼": {
        const target = this.rng.pick(foes);
        if (
          this.hit(
            a,
            target,
            c.name === "弩塔" ? 159 : 72,
            c.name === "弩塔" ? "投射" : "追擊",
          )
        ) {
          if (c.name === "弩塔") a.v.爆 = 1;
          else this.status(target, "狼痕", 2, a);
        }
        break;
      }
      case "響哨箭":
        for (const x of foes)
          if (Math.abs(x.slot - c.lane) <= 1) this.status(x, "顯形", 2, a);
        break;
      case "幻身":
        this.hit(
          a,
          foes.find((x) => x.slot === c.lane) || foes[0],
          130,
          "追擊",
        );
        break;
      case "殘影":
        this.event("綾幕佯攻", c);
        break;
      case "喪鐘":
        for (const x of foes) {
          this.status(x, "死期", 4, a);
          this.hurt(a, x, 80);
        }
        break;
      case "軍旗":
        for (const x of this.team(c.side))
          if (Math.abs(x.slot - c.lane) <= 1) {
            this.status(x, "增傷", 2, a);
            this.status(x, "戍令", 2, a);
          }
        break;
      case "烽火台":
        for (const x of foes) this.line(x);
        break;
      case "矛柵":
        for (const x of foes) if (x.slot !== c.gap) this.hurt(a, x, 32);
        break;
    }
    if (!--c.life) {
      c.hp = 0;
      this.event("消散", c);
    }
    c.av = base(c);
    this.flush();
  }
  start(u: Unit) {
    for (const [k, n] of Object.entries({
      流血: 36 * (u.v.流血 || 0),
      灼燒: 57,
      中毒: 92,
      劇毒: 148,
      藤網: 44,
    })) {
      if (!u.hp || !u.s[k] || (k === "送終" && u.s[k] > 1)) continue;
      const a = this.units[u.v[k + "源"]];
      this.event("持續", a, u, 0, k);
      this.hurt(
        a,
        u,
        n * (["流血", "灼燒"].includes(k) ? 1 + this.bon[a.side][0] : 1),
      );
    }
    if (!u.hp) return;
    if (u.name === "楷輒" && !u.v.受傷) this.heal(u, u, 95);
    u.v.受傷 = 0;
    const f = this.field;
    if (u.s.逆流) {
      u.s.逆流 = 0;
      u.v.反斬 = 0;
      this.status(u, "僵直", 1);
      u.customState.phase = "僵直";
    }
    if (u.s.偵察) f.eagle(u);
    if (u.s.空手) {
      u.v.回斧 = 1;
    }
    if (u.name === "勁樺") {
      u.v.安穩 = u.v.挨打 ? 0 : (u.v.安穩 || 0) + 1;
      u.v.挨打 = 0;
      if (u.v.安穩 >= 2) u.v.岳 = 0;
    }
    for (const z of f.zones.filter(
      (z) => z.side === u.side && Math.abs(u.slot - z.lane) <= z.radius,
    )) {
      const a = z.owner;
      if (z.kind === "火海") {
        this.hurt(a, u, 58 * (1 + this.bon[a.side][0]));
        this.heal(a, a, 27);
        this.reduce(a);
      }
      if (z.kind === "火徑") this.hurt(a, u, 55);
      if (z.kind === "釘陣" && !u.s.浮空 && !u.s.位移) {
        this.hurt(a, u, 145);
        this.status(u, "緩速", 2, a);
      }
      if (z.kind === "地裂") this.status(u, "緩速", 2, a);
      if (z.kind === "羽幕" && a.side !== u.side) this.status(u, "標記", 2, a);
      if (z.kind === "地玉" && !u.s.玉片) {
        this.status(u, "玉片", 4, a);
        u.v.玉損 = 0;
        z.life = 0;
      }
    }
    if (!u.hp) return;
    for (const j of this.units.filter(
      (x) => x.hp && x.s.王旗 && close(x, u, 2),
    )) {
      if (j.side === u.side) {
        this.heal(j, u, 54);
        this.status(u, "增傷", 1, j);
      } else this.status(u, "易傷", 1, j);
    }
    f.contact(u);
    if (u.name === "彙靈") f.souls(u);
  }
  end(u: Unit) {
    this.flush();
    if (u.name === "峻欽") {
      u.v.蓄 = +!u.v.移動;
    }
    u.v.移動 = 0;
    if (u.v.回斧) {
      u.s.空手 = u.v.回斧 = 0;
      u.customState.phase = "持斧";
      this.event("飛斧歸手", u);
    }
    if (u.s.獵圍) {
      const a = this.units[u.v.獵圍源];
      this.field.travel(u, u.slot + Math.sign(2 - u.slot), "推擠");
      this.hurt(a, u, u.s.獵圍 === 1 ? 230 : 55);
    }
    for (const z of this.field.zones)
      if (z.owner === u || !z.owner.hp) z.life--;
    this.field.zones = this.field.zones.filter((z) => z.life > 0);
    if (u.s.靜滯 === 1 && u.v.返) {
      const foes = this.team(1 - u.side);
      for (const t of foes) this.hurt(u, t, u.v.返 / foes.length);
      u.v.返 = 0;
    }
    for (const k in u.s)
      if (u.s[k] > 0 && !--u.s[k] && ["死期", "流血"].includes(k)) u.v[k] = 0;
    for (const k of ["Q", "E"]) if (u.v[k]) u.v[k]--;
    if (this.cm.field?.owner === u && !--this.cm.field.life)
      this.cm.field = undefined;
    this.speed(u);
    this.flush();
    this.pending = undefined;
    this.turn++;
  }
  prepare(): Unit | undefined {
    if (this.winner >= 0) return;
    if (this.pending?.hp) return this.pending;
    this.pending = undefined;
    while (this.winner < 0) {
      const list = [
        ...[...this.units, ...this.cm.items].filter((x) => x.hp),
        ...this.field.timers,
      ];
      const x = advance(list) as (typeof list)[number];
      if ("lanes" in x) {
        this.field.resolve(x);
        continue;
      }
      if ("owner" in x) {
        this.tick(x);
        continue;
      }
      x.av = base(x);
      this.start(x);
      this.flush();
      if (!x.hp || x.s.定身 || x.s.暈眩 || x.v.牽魂) {
        this.event("跳過", x);
        this.end(x);
        continue;
      }
      if (this.winner >= 0) return;
      return (this.pending = x);
    }
  }
  can(u: Unit, k: Key): boolean {
    if (!u.hp || u.v.牽魂 || u.s.偵察 || u.s.暈眩 || u.s.定身) return false;
    if (k === "A") return !u.s.舉盾;
    if (k === "E" && u.s.舉盾) return true;
    if (
      u.s.沉默 ||
      (this.cm.field?.name === "八卦" && this.cm.field.owner.side !== u.side) ||
      (u.s.封印 && k !== "Q")
    )
      return false;
    if (k === "R")
      return (
        u.energy >= 100 &&
        (u.name !== "彙靈" || (!u.v.已復 && this.targets(u, k).length > 0))
      );
    if (k === "E") {
      if (u.name === "虹胤" && !this.cm.list(u.side, "烽火台").length)
        return false;
      if (
        u.name === "郡埕" &&
        !this.cm.list(u.side).some((c) => ["矛柵", "長矛"].includes(c.name))
      )
        return false;
      if (u.name === "哨騎" && this.cm.list(u.side, "軍旗").length) return true;
    }
    return !u.v[k];
  }
  targets(a: Unit, k: Key): Target[] {
    if (a.name === "彙靈" && k === "R")
      return this.units.filter(
        (x) => x.side === a.side && !x.hp && x.v.魂 && close(a, x),
      );
    if (allySkill(a, k)) {
      const list = this.team(a.side);
      return a.name === "彙靈" && list.length > 1
        ? list.filter((x) => x !== a)
        : list;
    }
    const foes = this.team(1 - a.side),
      seen = foes.filter((x) => this.field.visible(x));
    let list = seen.length ? seen : foes;
    if ((a.s.空手 && k === "A") || (a.name === "勇志" && k === "Q")) {
      const inRange = list.filter(
        (x) => close(a, x, a.s.空手 ? 1 : 2) || (!a.s.空手 && x.s.狼痕),
      );
      list = inRange.length
        ? inRange
        : [...list]
            .sort(
              (x, y) => Math.abs(x.slot - a.slot) - Math.abs(y.slot - a.slot),
            )
            .slice(0, 1);
    }
    if (k !== "A") return list;
    return [
      ...list,
      ...this.cm.list(1 - a.side).filter((c) => !c.tags.includes("trap")),
      ...this.cm
        .list(a.side)
        .filter((c) => c.owner === a && ["玉屏", "炸藥桶"].includes(c.name)),
    ];
  }
  reactions(a: Unit): NonNullable<Command["reaction"]>[] {
    if (!a.hp || a.s.暈眩) return [];
    const list: NonNullable<Command["reaction"]>[] = [];
    if (a.s.舉盾) list.push("收盾");
    if (a.s.偵察) list.push("引爆");
    if (a.name === "裳婷" && this.cm.list(a.side, "幻身").length)
      list.push("換影");
    if (a.v.可返) list.push("返身");
    if (a.s.空手 && !a.v.回斧) list.push("追斧");
    return list;
  }
  play(cmd: Command) {
    const p = this.prepare(),
      a = this.units[cmd.actor],
      k = cmd.key,
      f = this.field;
    if (!p || !a) throw Error("行動者無效");
    const valid = (x: number) => Number.isInteger(x) && x >= 0 && x <= 4;
    if (
      (cmd.slot !== undefined && !valid(cmd.slot)) ||
      (cmd.step !== undefined && !valid(cmd.step)) ||
      (cmd.direction !== undefined && Math.abs(cmd.direction) !== 1)
    )
      throw Error("槽位無效");
    if (cmd.reaction) {
      const r = cmd.reaction;
      if (!this.reactions(a).includes(r)) throw Error("反應已失效");
      if (r === "換影") {
        const c = this.cm.list(a.side, "幻身").find((x) => x.id === cmd.target);
        if (!c) throw Error("無此幻身");
        const old = a.slot;
        if (f.travel(a, c.lane, "瞬移")) c.lane = old;
      }
      if (r === "收盾") {
        a.s.舉盾 = a.v.承 = 0;
        a.customState.phase = "待命";
      }
      if (r === "引爆") f.eagle(a);
      if (r === "返身") {
        f.travel(a, a.v.起點, "瞬移");
        a.v.可返 = 0;
      }
      if (r === "追斧") {
        a.s.空手 = 0;
        this.speed(a);
        a.customState.phase = "持斧";
        f.travel(a, a.v.斧位, "瞬移");
        for (const t of this.team(1 - a.side).filter((x) => close(x, a)))
          this.hit(a, t, 130, "追擊");
      }
      this.log.commands.push({ ...cmd });
      this.event(r, a);
      this.flush();
      if (!p.hp || p.s.定身) this.end(p);
      return;
    }
    if (
      !["A", "Q", "E", "R"].includes(k) ||
      (k !== "R" && a !== p) ||
      !this.can(a, k)
    )
      throw Error("指令無效");
    const t = this.targets(a, k).find((x) => x.id === cmd.target);
    if (!t) throw Error("目標無效");
    if (
      cmd.picks &&
      (!Array.isArray(cmd.picks) ||
        cmd.picks.length > 3 ||
        cmd.picks.some((id) => !this.targets(a, k).some((x) => x.id === id)))
    )
      throw Error("連踏目標無效");
    this.log.commands.push({ ...cmd, picks: cmd.picks?.slice() });
    if (k !== "R") {
      for (const x of this.team(a.side)) x.v.可返 = 0;
      if (cmd.step !== undefined && Math.abs(cmd.step - a.slot) === 1)
        f.travel(a, cmd.step);
      if (!a.hp || a.s.定身 || a.s.暈眩) {
        this.end(a);
        return;
      }
    }
    this.event(k, a, t, 0, a.a.skills[k].name);
    if (k === "R") a.energy = 0;
    else {
      this.energy(a, k === "A" ? 35 : 28);
      if (k !== "A") a.v[k] = k === "Q" ? 2 : 3;
    }
    let stolen = false;
    if (k === "Q" || k === "E") {
      if (f.at(a, "墨漬")) {
        this.shift(a, 0.18);
        this.status(a, "顯形");
      }
      const b = this.find(1 - a.side, "辛符");
      if (b) {
        if (f.visible(a) && close(a, b, 2)) {
          b.v.墨 = (b.v.墨 || 0) + 1;
          if (b.v.墨 === 3) {
            b.v.墨 = 0;
            this.shield(b, b, 90);
            b.v.E = 0;
          }
        }
        if (b.s.改寫 && areaSkill(a, k)) {
          stolen = true;
          b.s.改寫 = 0;
          this.event("改寫", b, a);
          cast(this, b, allySkill(a, k) ? b : a, k, a.name, {
            ...cmd,
            slot: a.slot,
            picks: undefined,
            structure: undefined,
          });
          const j = this.find(b.side, twins.辛符);
          if (j) this.queue.push(() => cast(this, j, a, "Q"));
        }
      }
    }
    if (!stolen && a.hp) {
      if ("owner" in t) {
        if (a === t.owner && t.name === "玉屏") {
          this.break(a, t);
          for (const x of this.team(1 - a.side)) this.hit(a, x, 230, "範圍");
        } else
          this.break(a, t, t.side === a.side ? 99999 : 185, t.side === a.side);
      } else if (t.hp || (a.name === "彙靈" && k === "R"))
        cast(this, a, t, k, a.name, cmd);
    }
    if (k !== "R" && a.s.旋轉 && a.hp) {
      for (const x of this.team(1 - a.side)) this.hit(a, x, 150, "範圍");
      f.zone(a, "火海", 1 - a.side, 2, 2, 3);
    }
    this.flush();
    if (k !== "R") this.end(a);
    else if (!p.hp || p.s.定身 || p.s.暈眩 || p.v.牽魂) this.end(p);
  }
  static replay(log: ReplayLog) {
    const b = new BattleEngine(log.teams, log.seed);
    for (const c of log.commands) b.play(c);
    b.prepare();
    return b;
  }
}
