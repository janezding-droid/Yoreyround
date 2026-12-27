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
  turn = 0;
  pending?: Unit;
  queue: (() => void)[] = [];
  constructor(teams: string[], seed = 1) {
    if (teams.length !== 10) throw Error("需要十人");
    this.log = { teams: [...teams], seed, events: [], commands: [] };
    this.rng = new SeededRNG(seed);
    this.units = teams.map((name, id) => {
      const a = agents.find((x) => x.name === name)!;
      return {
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
        v: {},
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
      (u.s.免控 && ["定身", "沉默", "致盲", "緩速"].includes(k)) ||
      (k === "致盲" && u.name === "盟煦")
    )
      return;
    u.s[k] = Math.max(u.s[k] || 0, n);
    u.v[k + "源"] = a.id;
    if (k === "死期" || k === "流血") u.v[k] = Math.min(3, (u.v[k] || 0) + 1);
    if (k === "顯形") u.s.隱身 = 0;
    this.speed(u);
    this.event("狀態", a, u, n, k);
  }
  speed(u: Unit) {
    const old = u.speed;
    u.speed =
      (u.a.speed + this.bon[u.side][3]) *
      (1 + (u.s.加速 ? 0.25 : 0) - (u.s.緩速 ? 0.25 : 0));
    u.av *= old / u.speed;
  }
  line(t: Unit) {
    const b = this.cm.list(1 - t.side, "烽火台");
    if (b.length >= 2) {
      this.status(t, "灼燒", 3, b[0].owner);
      this.status(t, "顯形", 2, b[0].owner);
    }
  }
  shift(u: Unit, d: number) {
    if (d < 0) {
      if (u.s.禁拉) return;
      this.line(u);
    }
    if (d > 0 && this.cm.list(u.side, "霸陣旗").length) return;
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
  build(u: Unit, n: string) {
    const c = this.cm.add(u, n, this.bon[u.side][5]);
    this.event("架設", u, c);
    return c;
  }
  break(a: Unit, c: Construct, n = 99999) {
    if (!c.hp) return;
    c.hp = Math.max(0, c.hp - n);
    this.event(c.hp ? "受擊" : "摧毀", a, c);
    if (c.name === "玉屏") this.reduce(c.owner);
    if (c.name === "殘影") this.status(a, "顯形", 2, c.owner);
    if (!c.hp) {
      if (a.name === "貫成" && c.side !== a.side) {
        this.shield(a, a, 120);
        this.reduce(a);
      }
      if (c.name === "炸藥桶") {
        const o = c.owner;
        for (const b of this.cm.list(c.side, c.name)) this.break(o, b);
        for (const t of this.team(1 - c.side)) this.hit(o, t, 155, "追擊");
        o.v.爆 = 1;
      }
    }
  }
  hurt(a: Unit, t: Unit, n: number, transfer = true) {
    if (!t.hp || n <= 0) return;
    if (transfer) {
      const link = this.units[t.v.鎖魂源],
        guard = this.units[t.v.分魂源];
      if (t.s.鎖魂 && link?.hp && t !== link) {
        this.hurt(t, link, n * 0.5, false);
        n *= 0.5;
      }
      if (t.s.分魂 && guard?.hp && guard !== t) {
        this.hurt(a, guard, n * 0.4, false);
        n *= 0.6;
      }
    }
    if (t.s.玉片 && n >= 130) {
      n *= 0.5;
      t.s.玉片 = 0;
      this.reduce(this.find(t.side, "緻璞"));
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
    }
    n = Math.min(t.hp, n);
    t.hp -= n;
    t.taken += n;
    a.damage += n;
    t.v.受傷 = 1;
    t.v["助" + a.id] = 1;
    this.event("傷害", a, t, n);
    this.energy(t, 5);
    if (t.name === "勁樺") t.v.岳 = Math.min(280, (t.v.岳 || 0) + n * 0.4);
    if (t.s.舉盾) {
      t.v.承 = (t.v.承 || 0) + n;
      const j = this.find(t.side, twins.峻欽);
      if (j) j.v.岳 = Math.min(280, (j.v.岳 || 0) + n * 0.2);
    }
    if (t.name === "官儀" && t.hp && t.hp < t.max * 0.3 && !t.v.護) {
      t.v.護 = 1;
      this.shield(t, t, 245);
    }
    if (!t.hp) {
      this.event("陣亡", t);
      t.v.魂 = 1;
      for (const x of this.units.filter((x) => x.hp)) {
        if (x.name === "彙靈") {
          this.heal(x, x, 95);
          x.v.E = 0;
        }
        if (
          (x === a && x.name === "右鋭") ||
          (x.name === "楷輒" && t.v["助" + x.id])
        )
          x.v.E = 0;
      }
      const c = this.find(1 - t.side, "崇役"),
        next = this.team(t.side)[0];
      if (t.s.帥令 && c && next) {
        this.status(next, "帥令", 3, c);
        for (const member of this.team(c.side)) next.v["令" + member.id] = 0;
        this.reduce(c);
      }
    }
  }
  hit(a: Unit, t: Unit, n: number, mode = "單體", sure = false) {
    if (!t?.hp) return false;
    const ranged = /弩|弓|符|輪|杖|標槍|飛刀|擲石|鐘/.test(a.a.weapon);
    const single = mode === "單體" || mode === "穿透",
      direct = mode !== "追擊";
    if (direct) {
      const wall = this.cm
        .list(t.side)
        .find(
          (c) =>
            (c.name === "殘影" && single) ||
            (c.name === "岩牆" && single) ||
            (c.name === "玉屏" && (single || ranged)),
        );
      if (wall && !sure) {
        this.break(a, wall, n);
        return false;
      }
      const g = this.find(t.side, "峻欽");
      if (ranged && g?.s.舉盾) t = g;
      const reflect = this.find(t.side, "鑫鎧");
      if (!sure && ((reflect?.s.反彈 && ranged) || t.s.逆流 || t.s.水刃)) {
        const r = reflect?.s.反彈 && ranged ? reflect : t;
        this.event("反擊", r, a);
        if (r === reflect) {
          this.shield(r, r, 35);
          this.reduce(r);
        } else {
          r.s.逆流 = 0;
          r.v.E = 0;
          this.shift(r, -0.45);
        }
        this.queue.push(() => {
          if (r.hp) this.hit(r, a, r === reflect ? 78 : 155, "追擊");
        });
        return false;
      }
      if (
        !sure &&
        ((a.s.致盲 && this.rng.next() < 0.6) ||
          (!this.cm.list(a.side, "霸陣旗").length &&
            this.rng.next() < (t.s.高閃 ? 0.72 : t.s.閃避 ? 0.32 : 0)))
      ) {
        this.event("閃避", t);
        if (t.name === "裳婷") {
          this.reduce(t);
          this.shift(t, -0.35);
        }
        if (t.name === "雁序") this.status(t, "加速");
        return false;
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
    if (t.s.帥令 && !t.v["令" + a.id]) {
      n *= 1.72;
      t.v["令" + a.id] = 1;
    }
    if (t.s.固守 || t.s.舉盾 || t.s.安全) n *= 0.62;
    if (t.name === "峻欽" && t.v.蓄) n *= 0.8;
    if (t.name === "崇役") n *= 1 - this.team(a.side).length * 0.05;
    if (t.name === "城礫" && this.cm.list(t.side).length) n *= 0.8;
    if (this.cm.list(t.side, "四劍掩體").length) n *= 0.78;
    if (a.name === "炳漢") n *= 1 + 0.55 * (1 - a.hp / a.max);
    if (a.name === "右鋭" && t.s.流血) n *= 1.18;
    if (a.name === "勇志")
      n *= 1 + 0.15 * (5 - this.team(a.side).length) + (a.s.前壓 ? 0.25 : 0);
    if (a.name === "楷輒" && (a.s.隱身 || t.s.易傷)) n *= 1.5;
    if (a.name === "雁序" && t.s.標記) {
      n *= 1.4;
      this.reduce(a);
    }
    if (t.s.顯形) {
      if (a.name === "哨虞") {
        n *= 1.48;
        t.s.顯形++;
      } else this.reduce(this.find(a.side, "哨虞"));
    }
    if (a.s.增傷 || a.s.加速 || a.shield)
      this.reduce(this.find(a.side, "哨騎"));
    if (a.s.馬勢) {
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
    this.hurt(a, t, n);
    if (a.name === "右鋭" && t.hp) {
      this.status(t, "流血", 3, a);
      this.status(t, "易傷", 2, a);
    }
    if (a.name === "城礫" && a.v.技能) this.reduce(a);
    if (a.name === "釋弘" && a.v.技能) this.status(t, "緩速", 2, a);
    if (a.name === "硯帛") {
      if (a.shield < 160) this.shield(a, a, 80);
      if (a.shield >= 160) this.reduce(a);
    }
    if (a.name === "茈菘") this.vine(a, t);
    if (a.name === "鷹橡" && t.s.獵網) {
      t.s.獵網 = 0;
      this.status(t, "定身", 1, a);
      this.status(t, "緩速", 2, a);
    }
    return true;
  }
  vine(a: Unit, t: Unit) {
    t.v.藤 = (t.v.藤 || 0) + 1;
    if (t.v.藤 >= 3) {
      t.v.藤 = 0;
      this.status(t, "中毒", 3, a);
      this.status(t, "枯萎", 3, a);
    }
  }
  flush() {
    while (this.queue.length) this.queue.shift()!();
  }
  tick(c: Construct) {
    const foes = this.team(1 - c.side),
      a = c.owner;
    if (!foes.length) return;
    this.event("運作", c);
    switch (c.name) {
      case "弩塔":
      case "靈狼":
        this.hit(a, this.rng.pick(foes), c.name === "弩塔" ? 159 : 72, "追擊");
        if (c.name === "弩塔") a.v.爆 = 1;
        break;
      case "喪鐘":
        for (const x of foes) {
          this.status(x, "死期", 4, a);
          this.hurt(a, x, 62);
        }
        break;
      case "軍旗":
        for (const x of this.team(c.side)) this.status(x, "增傷", 2, a);
        break;
      case "烽火台":
        for (const x of foes) this.line(x);
        break;
      case "矛柵":
        for (const x of foes) this.hurt(a, x, 32);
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
      火海: 49,
      火徑: 48,
      送終: 220 + 100 * (u.v.死期 || 0),
    })) {
      if (!u.hp || !u.s[k] || (k === "送終" && u.s[k] > 1)) continue;
      const a = this.units[u.v[k + "源"]];
      this.event("持續", a, u, 0, k);
      this.hurt(
        a,
        u,
        n * (["流血", "灼燒"].includes(k) ? 1 + this.bon[a.side][0] : 1),
      );
      if (k === "火海") {
        this.heal(a, a, 27);
        this.reduce(a);
      }
    }
    if (!u.hp) return;
    if (u.name === "楷輒" && !u.v.受傷) this.heal(u, u, 95);
    u.v.受傷 = 0;
    if (u.s.藤種) {
      const a = this.units[u.v.藤種源];
      for (const x of this.team(u.side).filter(
        (x) => Math.abs(x.slot - u.slot) <= 1,
      )) {
        this.status(x, "中毒", 2, a);
        this.vine(a, x);
      }
    }
    this.line(u);
    for (const c of this.cm
      .list(1 - u.side)
      .filter((c) => ["符陣", "暗哨", "捕獸夾"].includes(c.name))) {
      this.status(u, "顯形", 2, c.owner);
      if (c.name !== "暗哨") {
        this.status(u, "定身", 1, c.owner);
        c.hp = 0;
        if (c.name === "符陣") c.owner.v.E = 0;
        else {
          c.owner.v.獵 = 1;
          const j = this.find(c.side, twins.鷹橡);
          if (j) this.status(u, "死期", 4, j);
        }
      }
    }
  }
  end(u: Unit) {
    this.flush();
    if (u.s.獵圍) this.hurt(this.units[u.v.獵圍源], u, 260);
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
      const list: Target[] = [...this.units, ...this.cm.items].filter(
        (x) => x.hp,
      );
      const x = advance(list) as Target;
      if ("owner" in x) {
        this.tick(x);
        continue;
      }
      x.av = base(x);
      this.start(x);
      this.flush();
      if (!x.hp || x.s.定身) {
        this.event("跳過", x);
        this.end(x);
        continue;
      }
      if (this.winner >= 0) return;
      return (this.pending = x);
    }
  }
  can(u: Unit, k: Key) {
    if (!u.hp || u.s.定身) return false;
    if (k === "A") return true;
    if (u.s.沉默) return false;
    if (k === "R")
      return (
        u.energy >= 100 &&
        (u.name !== "彙靈" ||
          (!u.v.已復 &&
            this.units.some((t) => t.side === u.side && !t.hp && t.v.魂)))
      );
    return !u.v[k] && !(k === "E" && u.s.封印);
  }
  targets(a: Unit, k: Key): Target[] {
    if (a.name === "彙靈" && k === "R")
      return this.units.filter((t) => t.side === a.side && !t.hp && t.v.魂);
    if (allySkill(a, k)) {
      const allies = this.team(a.side);
      return a.name === "彙靈" && allies.length > 1
        ? allies.filter((x) => x !== a)
        : allies;
    }
    const all = this.team(1 - a.side),
      seen = all.filter((x) => !x.s.隱身 || x.s.顯形);
    return [
      ...(seen.length ? seen : all),
      ...(k === "A"
        ? this.cm
            .list(1 - a.side)
            .filter((c) => !["符陣", "捕獸夾", "暗哨"].includes(c.name))
        : []),
    ];
  }
  play(cmd: Command) {
    const p = this.prepare(),
      a = this.units[cmd.actor],
      k = cmd.key;
    if (
      !p ||
      !a ||
      !["A", "Q", "E", "R"].includes(k) ||
      (k !== "R" && a !== p) ||
      !this.can(a, k)
    )
      throw Error("指令無效");
    const t = this.targets(a, k).find((x) => x.id === cmd.target);
    if (!t) throw Error("目標無效");
    this.log.commands.push({ ...cmd });
    this.event(k, a, t, 0, a.a.skills[k].name);
    if (k === "R") a.energy = 0;
    else {
      this.energy(a, k === "A" ? 35 : 28);
      if (k !== "A") a.v[k] = k === "Q" ? 2 : 3;
    }
    let stolen = false;
    if (k === "Q" || k === "E") {
      if (a.s.墨漬) {
        this.status(a, "緩速");
        this.status(a, "顯形");
      }
      const b = this.find(1 - a.side, "辛符");
      if (b) {
        b.v.墨 = (b.v.墨 || 0) + 1;
        if (b.v.墨 === 3) {
          b.v.墨 = 0;
          this.shield(b, b, 140);
          b.v.E = 0;
        }
        if (b.s.改寫 && areaSkill(a, k)) {
          stolen = true;
          b.s.改寫 = 0;
          this.event("改寫", b, a);
          cast(this, b, allySkill(a, k) ? b : a, k, a.name);
          const j = this.find(b.side, twins.辛符);
          if (j) this.queue.push(() => cast(this, j, a, "Q"));
        }
      }
    }
    if (!stolen) {
      if ("owner" in t) this.break(a, t, 165);
      else cast(this, a, t, k);
    }
    this.flush();
    if (k !== "R") this.end(a);
    else if (!p.hp || p.s.定身) this.end(p);
  }
  static replay(log: ReplayLog) {
    const b = new BattleEngine(log.teams, log.seed);
    for (const c of log.commands) b.play(c);
    b.prepare();
    return b;
  }
}
