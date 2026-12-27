import type { Unit, Key, Command } from "../types";
import type { BattleEngine } from "./BattleEngine";
import { between, close, clamp, light } from "./Field";
import { base } from "./TimelineAV";
export const allySkill = (a: Unit, k: Key) =>
  ["哨騎Q", "盟煦E", "彙靈E", "緻璞Q"].includes(a.name + k);
export const areaSkill = (a: Unit, k: Key) =>
  "右鋭Q 右鋭E 炳漢Q 炳漢E 虹胤E 鴻罡Q 城礫Q 城礫E 勁樺Q 勁樺E 硯帛Q 釋弘E 官儀Q 辛符Q 雁序E 楷輒Q 哨虞Q 雨槐E 盟煦Q 茈菘Q 茈菘E 衛亭E 郡埕Q 郡埕E 陰嚎E 鷹橡Q"
    .split(" ")
    .includes(a.name + k);
export function cast(
  b: BattleEngine,
  a: Unit,
  t: Unit,
  k: Key,
  name = a.name,
  cmd: Partial<Command> = {},
) {
  const prev = b.reflected;
  b.reflected = new Set();
  try {
    resolveSkill(b, a, t, k, name, cmd);
  } finally {
    b.reflected = prev;
    a.v.技能 = 0;
  }
}
function resolveSkill(
  b: BattleEngine,
  a: Unit,
  t: Unit,
  k: Key,
  name: string,
  cmd: Partial<Command>,
) {
  const i = a.side,
    j = 1 - i,
    f = b.team(i),
    e = b.team(j),
    field = b.field,
    s = a.customState,
    v = a.v;
  s.last = k;
  v.技能 = +(k !== "A");
  const lane = cmd.slot ?? t.slot,
    dir = cmd.direction ?? (lane < 2 ? 1 : -1),
    near = e.filter((x) => Math.abs(x.slot - lane) <= 1);
  const stat = (x: Unit, key: string, n = 2) => b.status(x, key, n, a),
    self = (key: string, n = 2) => stat(a, key, n);
  const hit = (x: Unit, n: number, m = "單體", sure = false) =>
    b.hit(a, x, n, m, sure);
  const all = (n: number, l = e) => l.forEach((x) => hit(x, n, "範圍"));
  const splash = (n: number) =>
    near.forEach((x) => hit(x, x === t ? n : n * 0.65, "範圍"));
  const has = (n: string) => b.cm.list(i, n),
    put = (n: string, p = lane) => b.build(a, n, p);
  const pick = (n: string) =>
    has(n).find((c) => c.id === cmd.structure) || has(n)[0];
  const wave = (n: number, l = e) => l.forEach((x) => b.shift(x, n));
  const buff = (l: Unit[], key: string, n = 2) =>
    l.forEach((x) => stat(x, key, n));
  const lowest = [...f].sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
  const zone = (n: string, r = 2, p = 2, side = j, d = 3) =>
    field.zone(a, n, side, p, r, d);
  const outward = (x: Unit) => (x.slot === 2 ? dir : x.slot < 2 ? -1 : 1);
  if (name === "哨騎" && (k === "Q" || k === "E")) {
    const archer = b.find(i, "哨虞");
    if (archer)
      b.queue.push(() =>
        e.filter((x) => x.s.顯形).forEach((x) => b.hit(archer, x, 90, "追擊")),
      );
  }
  if (k === "A") {
    let n = v.強 ? 310 : 145;
    v.強 = 0;
    if (name === "炳漢") {
      v.重擊 = ((v.重擊 || 0) + 1) % 3;
      if (!v.重擊) n *= 1.8;
    }
    if (name === "釋弘" && (t.s.緩速 || t.s.沉默 || t.s.鎖定)) {
      n *= 1.5;
      b.reduce(a);
    }
    if (name === "郡埕" && has("長矛").length) {
      n += 85;
      all(
        95,
        near.filter((x) => x !== t),
      );
    }
    if (name === "衛亭" && v.爆) {
      all(95, near);
      v.爆 = 0;
    }
    if (a.s.空手 && !close(a, t)) {
      field.travel(a, a.slot + Math.sign(t.slot - a.slot));
      if (!close(a, t)) return;
    }
    if (hit(t, n)) {
      if (name === "雨槐") {
        b.heal(a, lowest, 125);
        b.reduce(a);
      }
      if (name === "炳漢" && !v.重擊) {
        b.heal(a, a, 125);
        b.reduce(a);
      }
      if (name === "鴻罡") {
        v.段 = ((v.段 || 0) % 3) + 1;
        light(a, ["", "一段", "二段", "三段"][v.段]);
        if (v.閃後) {
          light(a, "閃擊");
          v.閃後 = 0;
        }
        if (a.s.位移 || t.s.浮空) light(a, "追擊");
      }
      if (a.s.水刃) near.forEach((x) => hit(x, 168, "穿透"));
      if (name === "鼎渝" && cmd.option && b.can(a, "E")) {
        v.E = 3;
        cast(b, a, t, "E");
      }
      if (name === "裳婷")
        for (const c of has("幻身"))
          b.queue.push(() => {
            const x = e.find((x) => x.hp && x.slot === c.lane) || t;
            hit(x, 72, "追擊");
          });
    }
  } else
    switch (name + k) {
      case "右鋭Q":
        for (const x of near) {
          const stacks = x.v.流血 || 0;
          if (hit(x, 150, "範圍") && stacks) {
            const before = x.hp;
            b.hurt(a, x, stacks * 85);
            b.heal(a, a, (before - x.hp) * 0.6);
            v.E = x.v.流血 = x.s.流血 = 0;
            b.shift(a, -0.15);
            v.弒王 = (v.弒王 || 0) + 1;
          }
        }
        break;
      case "右鋭E": {
        let x = t;
        for (let h = 0; h <= 3; h++) {
          if (h) b.event("場邊彈射", a, x, h);
          hit(x, 72 * 1.25 ** h, "投射");
          const others = b.team(j).filter((y) => y !== x);
          if (others.length) x = b.rng.pick(others);
          else if (!x.hp) break;
        }
        break;
      }
      case "右鋭R":
        for (let h = 1; h <= 5; h++) {
          hit(t, 103, "單體", h === 5);
          b.flush();
        }
        break;
      case "炳漢Q":
        all(90);
        buff(e, "灼燒");
        zone("火海");
        break;
      case "炳漢E": {
        const ignite = field.at(t, "火海")?.owner === a;
        hit(t, 260);
        if (ignite) {
          for (const z of field.zones.filter((z) => z.kind === "火海")) {
            all(175, b.team(z.side));
            z.life = 0;
          }
          field.zones = field.zones.filter((z) => z.life);
        }
        break;
      }
      case "炳漢R":
        self("旋轉", 2);
        s.phase = "煉獄旋轉";
        break;
      case "虹胤Q":
        put("烽火台");
        b.shift(a, -0.18);
        v.火線 = +has("烽火台").some((x) =>
          has("烽火台").some((y) => x !== y && Math.abs(x.lane - y.lane) <= 2),
        );
        break;
      case "虹胤E": {
        const post =
          pick("烽火台") ||
          (a.name !== name ? b.cm.list(j, "烽火台")[0] : undefined);
        if (!post && a.name === name) break;
        const p = post?.lane ?? lane;
        if (post) b.break(a, post);
        for (const x of e)
          if (between(x.slot, p, p + dir * 2) && hit(x, 285, "穿透"))
            stat(x, "灼燒");
        break;
      }
      case "虹胤R":
        for (let h = 0; h < 2; h++) {
          b.event("燎原波次", a, a, h + 1);
          for (const x of e) {
            if (
              hit(
                x,
                (90 + has("烽火台").length * 47) * (h && x.s.灼燒 ? 1.65 : 1),
                "範圍",
              )
            ) {
              if (!h) stat(x, "灼燒");
              else x.s.灼燒 = 0;
            }
          }
          b.flush();
        }
        break;
      case "貫成Q":
        self("免控", 3);
        self("馬勢", 3);
        s.phase = "蓄勢";
        break;
      case "貫成E": {
        const n = 1 + Number(!!a.s.馬勢) + Number(!!cmd.option);
        v.衝鋒 = n;
        let p = a.slot;
        for (let h = 0; h < n; h++) {
          const end =
            h === 0 ? lane : h === 1 ? (dir > 0 ? 4 : 0) : dir > 0 ? 0 : 4;
          for (const c of b.cm.list(j))
            if (between(c.lane, p, end)) b.break(a, c);
          for (const x of e) if (between(x.slot, p, end)) hit(x, 115, "破陣");
          field.travel(a, end, "瞬移");
          p = end;
        }
        if (cmd.option) self("易傷", 2);
        break;
      }
      case "貫成R":
        for (let h = 0; h < 5; h++) {
          b.cm.list(j).forEach((c) => b.break(a, c));
          for (const x of e)
            if (!x.s.位移 && !x.s.高閃 && hit(x, 48, "範圍")) b.shift(x, 0.075);
          b.flush();
        }
        break;
      case "鴻罡Q":
        for (const x of near)
          if (hit(x, 168, "範圍")) {
            light(a, "天罡掌");
            b.shift(x, 0.26);
            if (field.push(a, x, outward(x))) light(a);
          }
        break;
      case "鴻罡E": {
        s.phase = "連踏";
        const targets = cmd.picks?.length
          ? cmd.picks.map((id) => b.units[id])
          : [t, ...e.filter((x) => x !== t)].slice(0, 3);
        for (const x of targets) {
          if (!a.hp) break;
          if (hit(x, 155, "穿透")) light(a, "步罡");
          b.flush();
        }
        s.phase = "待命";
        break;
      }
      case "鴻罡R":
        field.delay(
          a,
          t,
          "北斗",
          12,
          [0, 1, -1, 2, -2, 1, 0].map((d) => (lane + d + 5) % 5),
        );
        break;
      case "鑫鎧Q":
        self("反彈", 999);
        v.反射 = 2;
        s.phase = "劍陣";
        break;
      case "鑫鎧E": {
        const wall = field.push(a, t, dir);
        if (hit(t, wall ? 440 : 220, "破陣")) {
          b.shift(t, 0.45);
          if (wall) stat(t, "暈眩", 1);
        }
        break;
      }
      case "鑫鎧R":
        all(172);
        put("四劍掩體", a.slot);
        break;
      case "城礫Q":
        put("岩牆", cmd.slot ?? a.slot);
        splash(165);
        v.岩域 = 1;
        break;
      case "城礫E": {
        zone("火徑", 1, lane);
        const c = pick("岩牆");
        if (c && cmd.option !== false) {
          b.break(a, c);
          all(205);
          buff(e, "灼燒");
        } else hit(t, 265, "投射");
        break;
      }
      case "城礫R":
        zone("釘陣", 2, 2, j, 2);
        buff(e, "緩速");
        break;
      case "峻欽Q":
        field.interrupt(t);
        if (a.s.舉盾) {
          // 主目標承受完整盾擊，側翼只承受盾牆擴散。
          for (const x of e)
            hit(x, 110 + 1.2 * (v.承 || 0) * (x === t ? 1 : 0.18), "範圍");
          a.s.舉盾 = v.承 = 0;
          s.phase = "待命";
        } else hit(t, 190);
        b.shift(t, 0.5);
        break;
      case "峻欽E":
        a.s.舉盾 = a.s.舉盾 ? 0 : 999;
        v.承 = 0;
        s.phase = a.s.舉盾 ? "舉盾" : "待命";
        break;
      case "峻欽R":
        for (const x of e) {
          hit(x, 158, "範圍");
          field.launch(x, a);
        }
        zone("高地", 0, lane, i, 3);
        zone("高地", 0, lane, j, 3);
        break;
      case "勁樺Q": {
        const n = (v.岳 || 0) * (cmd.option ? 0.5 : 1);
        v.岳 = 0;
        const slam = () => {
          all(54 + n);
          wave(0.12);
        };
        if (cmd.option) slam();
        else {
          self("固守");
          b.queue.push(slam);
        }
        break;
      }
      case "勁樺E": {
        const line = e.filter((x) => between(x.slot, a.slot, lane));
        all(175 + (v.岳 || 0), line);
        v.岳 = 0;
        zone("地裂", Math.abs(a.slot - lane) / 2, (a.slot + lane) / 2);
        buff(line, "緩速");
        break;
      }
      case "勁樺R":
        splash(360);
        v.斧位 = lane;
        if (cmd.option) {
          field.travel(a, lane, "瞬移");
          all(130, near);
        } else {
          self("空手", 3);
          s.phase = "空手";
        }
        break;
      case "哨騎Q": {
        const wide = field.near(i, "軍旗", a.slot),
          friends = wide ? f : f.filter((x) => close(x, t));
        wave(-0.27, friends);
        wave(0.08, wide ? e : near);

        buff(friends, "戍令");
        break;
      }
      case "哨騎E": {
        const c = has("軍旗")[0];
        if (c) {
          for (const x of f.filter((x) => close(a, x) && !field.locked(x))) {
            x.s.定身 = 0;
            field.travel(x, c.lane, "召回");
            stat(x, "安全");
          }
          for (const x of e) {
            field.push(a, x, outward(x));
            stat(x, "緩速");
          }
          b.break(a, c);
          v.軍旗 = 0;
        } else {
          put("軍旗", cmd.slot ?? a.slot);
          v.軍旗 = 1;
        }
        break;
      }
      case "哨騎R":
        for (const x of f) {
          x.s.沉默 = x.s.緩速 = x.s.定身 = 0;
          stat(x, "免控");
          stat(x, "急行");
          stat(x, "戍令");
        }
        wave(-0.16, f);
        break;
      case "釋弘Q":
        if (hit(t, 200)) {
          stat(t, "鎖定", 3);
          t.v.原位 = t.slot;
          v.天鎖 = t.id + 1;
          b.shift(t, 0.35);
        }
        break;
      case "釋弘E":
        for (let h = 0; h < 3; h++)
          if (hit(t, 90, "範圍") && h === 2) {
            stat(t, "沉默", t.s.鎖定 ? 2 : 1);
            stat(t, "易傷", t.s.鎖定 ? 3 : 2);
          }
        break;
      case "釋弘R":
        for (const x of e) {
          const full = x.s.鎖定 || x.s.沉默;
          field.travel(x, 2, "推擠");
          hit(x, full ? 385 : 220, "範圍");
        }
        break;
      case "官儀Q":
        put("符陣");
        break;
      case "官儀E": {
        const to = cmd.slot ?? (a.slot + 1) % 5,
          other = f.find((x) => x.slot === to && x !== a),
          old = a.slot;
        if (field.travel(a, to, "瞬移") && other)
          field.travel(other, old, "瞬移");
        b.shift(a, -0.75);
        self("加速");
        if (!a.s.定身) {
          cast(b, a, t, "A");
          cast(b, a, t, "A");
        }
        break;
      }
      case "官儀R":
        b.cm.field = { name: "八卦", owner: a, target: t, life: 2 };
        buff(e, "沉默", 1);
        buff(e, "緩速", 2);
        break;
      case "硯帛Q":
        for (const x of near)
          if (hit(x, 135, "範圍")) {
            stat(x, "濕透", 2);
            b.shift(x, 0.12);
          }
        break;
      case "硯帛E": {
        const n = t.s.濕透 ? 2 : 1;
        field.travel(a, t.slot, "瞬移");
        if (hit(t, 185 * n)) {
          b.heal(a, a, 120 * n);
          t.s.濕透 = 0;
        }
        break;
      }
      case "硯帛R":
        all(165);
        e.forEach((x) => field.launch(x, a));
        zone("水路", 2, 2, i, 2);
        self("水路");
        break;
      case "辛符Q":
        hit(t, 180);
        if (b.reflected?.size) break;
        zone("墨漬", 1, lane);
        break;
      case "辛符E":
        self("改寫", 999);
        s.phase = "墨幕";
        break;
      case "辛符R":
        for (const x of e.filter((x) => field.visible(x))) {
          hit(x, 108, "範圍");
          stat(x, "封印", field.at(x, "墨漬") ? 2 : 1);
        }
        break;
      case "鼎渝Q":
        self("逆流", 2);
        s.phase = "逆流";
        break;
      case "鼎渝E":
        field.travel(a, lane, "瞬移");
        for (let h = 0; h < 3; h++) hit(t, 138);
        b.shift(a, -0.3);
        break;
      case "鼎渝R":
        self("水刃", 2);
        b.shift(a, -0.4);
        s.phase = "急流";
        break;
      case "雁序Q":
        v.靈鷹 = lane;
        self("偵察", 2);
        s.phase = "靈鷹離體";
        break;
      case "雁序E":
        zone("羽幕", 1, lane);
        zone("羽幕", 1, lane, i);
        buff(near, "標記");
        buff(
          f.filter((x) => Math.abs(x.slot - lane) <= 1),
          "閃避",
        );
        break;
      case "雁序R":
        all(135);
        all(60, near);
        buff(e, "緩速", 1);
        buff(e, "標記", 3);
        break;
      case "楷輒Q":
        if (hit(t, 160)) {
          stat(t, "藤網", 3);
          stat(t, "緩速");
        }
        break;
      case "楷輒E":
        self("隱身", 3);
        self("加速", 3);
        s.phase = "潛行";
        break;
      case "楷輒R":
        for (const x of e.filter((x) => between(x.slot, a.slot, lane)))
          if (hit(x, x.s.藤網 ? 525 : 300, "破陣") && x.s.藤網) v.E = 0;
        break;
      case "勇志Q": {
        if (Math.abs(a.slot - t.slot) > 2 && !t.s.狼痕) break;
        const targets = e.filter((x) => between(x.slot, a.slot, lane));
        for (const x of targets)
          if (hit(x, 205, "破陣")) {
            field.travel(x, lane, "推擠");
            b.reduce(a);
          }
        field.travel(a, lane, "瞬移");
        break;
      }
      case "勇志E":
        buff(f, "增傷");
        buff(e, "緩速");
        v.孤狼 = +!f.some((x) => x !== a && close(a, x));
        if (v.孤狼) self("孤勇");
        break;
      case "勇志R":
        for (const p of [0, 2, 4]) put("靈狼", p);
        break;
      case "裳婷Q": {
        const c = put("殘影", a.slot);
        c.av = a.av;
        c.speed = a.speed;
        stat(t, "轉向");
        self("閃避");
        break;
      }
      case "裳婷E":
        v.起點 = a.slot;
        v.可返 = 1;
        field.travel(a, lane, "瞬移");
        hit(t, 335, "背襲");
        self("高閃");
        if (cmd.option) {
          field.travel(a, v.起點, "瞬移");
          v.可返 = 0;
        }
        break;
      case "裳婷R":
        for (const p of [0, 2, 4]) {
          put("幻身", p);
          b.queue.push(() => hit(t, 118, "追擊"));
        }
        break;
      case "哨虞Q":
        splash(206);
        if (b.reflected?.size) break;
        put("響哨箭");
        buff(near, "顯形");
        v.邊哨 = lane + 1;
        break;
      case "哨虞E":
        put("暗哨");
        break;
      case "哨虞R":
        for (let h = 0; h < 3; h++) {
          const x = near.find((x) => x.hp && x.s.顯形);
          if (h && x) hit(x, 240, "單體", true);
          else all(88, near);
          b.flush();
        }
        break;
      case "雨槐Q":
        self("王旗", 3);
        v.王旗 = 1;
        for (const x of f.filter((x) => close(a, x, 2))) {
          b.heal(a, x, 65);
          stat(x, "增傷");
        }
        buff(
          e.filter((x) => close(a, x, 2)),
          "易傷",
        );
        break;
      case "雨槐E":
        for (const x of e) {
          if (hit(x, 90, "範圍")) {
            b.shift(x, 0.22);
            if (field.push(a, x, outward(x))) stat(x, "定身", 1);
          }
        }
        break;
      case "雨槐R":
        buff(
          f.filter((x) => close(a, x, 2)),
          "靜滯",
          1,
        );
        break;
      case "盟煦Q":
        for (const x of e.filter((x) => field.visible(x))) {
          if (!hit(x, 111, "範圍")) continue;
          stat(x, "致盲", 2);
          if (x.s.致盲) {
            v.E = 0;
            v.強 = 1;
          }
        }
        break;
      case "盟煦E":
        b.shield(a, t, 320);
        stat(t, "日冕", 4);
        stat(t, "加速");
        break;
      case "盟煦R": {
        const x = field.nearest(a);
        if (x) {
          v.光柱 = x.s.致盲 ? 2 : 1;
          field.delay(a, x, "日柱", 64 / v.光柱);
        }
        break;
      }
      case "茈菘Q":
        put("藤種");
        break;
      case "茈菘E":
        zone("藤線", 0, lane);
        zone("藤線", 0, lane, i);
        for (const x of [...e, ...f]) if (x.slot === lane) field.vine(a, x);
        break;
      case "茈菘R":
        buff(e, "劇毒", 3);
        buff(e, "藤環", 3);
        break;
      case "彙靈Q":
        if (hit(t, 310)) {
          field.travel(t, a.slot, "推擠");
          b.status(a, "鎖魂", 3, t);
        }
        break;
      case "彙靈E":
        stat(t, "分魂", 3);
        b.shield(a, t, 275);
        b.shield(a, a, 180);
        break;
      case "彙靈R":
        v.牽魂 = 1;
        b.shield(a, a, 215);
        s.phase = "復活引導";
        field.delay(a, t, "牽魂", 36);
        break;
      case "緻璞Q":
        if (cmd.option) zone("地玉", 0, lane, i, 4);
        else {
          stat(t, "玉片", 4);
          t.v.玉損 = 0;
          b.shield(a, t, 195);
        }
        break;
      case "緻璞E": {
        const c = b.cm.list(i).find((x) => x.id === cmd.structure);
        if (c) {
          c.hp = c.max;
          c.life += 2;
          b.event("修復延壽", a, c, 2);
        } else put("玉屏", cmd.slot ?? a.slot);
        break;
      }
      case "緻璞R":
        buff(
          f.filter((x) => close(x, a, 2) && !x.v.鎖血),
          "免死",
          999,
        );
        break;
      case "衛亭Q":
        put("弩塔", cmd.slot ?? a.slot);
        break;
      case "衛亭E":
        put("炸藥桶");
        break;
      case "衛亭R": {
        v.落空 = 0;
        v.連射 = 0;
        let p = lane;
        while (v.落空 < 5) {
          v.連射++;
          const offset = b.rng.pick([-1, 0, 0, 1]);
          p = lane + offset;
          const x = e.find((x) => x.slot === p && x.hp);
          if (!x || !hit(x, 65, "穿透")) {
            v.落空++;
            b.event("巨矢落空", a, a, v.落空);
          }
          b.flush();
        }
        b.event("末發爆破", a);
        all(145);
        for (const c of has("炸藥桶")) b.break(a, c, 99999, true);
        break;
      }
      case "郡埕Q":
        hit(t, 210, "投射");
        if (b.reflected?.size) break;
        put("長矛");
        v.列矛 = has("長矛").length;
        break;
      case "郡埕E": {
        const poles = [...has("長矛"), ...has("矛柵")];
        if (a.name !== name) {
          for (const c of [...b.cm.list(j, "長矛"), ...b.cm.list(j, "矛柵")])
            poles.push(c);
        }
        for (const c of poles) {
          for (const x of e)
            if (
              c.name === "矛柵"
                ? x.slot !== c.gap
                : between(x.slot, c.lane, a.slot)
            )
              hit(x, 200, "穿透");
          b.break(a, c);
        }
        v.列矛 = 0;
        break;
      }
      case "郡埕R":
        all(220);
        wave(0.3);
        put("矛柵").gap = lane;
        break;
      case "陰嚎Q":
        put("喪鐘");
        break;
      case "陰嚎E":
        for (const x of near)
          if (hit(x, 210, "範圍")) {
            stat(x, "死期", 4);
            b.shift(x, 0.25);
            if (x.v.死期 >= 3) stat(x, "定身", 1);
          }
        break;
      case "陰嚎R":
        v.倒數 = 1;
        field.delay(a, t, "送終", base(a));
        break;
      case "鷹橡Q":
        put("獵網");
        stat(t, "定身", 1);
        break;
      case "鷹橡E":
        put("捕獸夾");
        break;
      case "鷹橡R":
        for (const x of e) {
          stat(x, "獵圍", 3);
          x.v.缺口 = lane;
        }
        break;
      case "崇役Q":
        stat(t, "帥令", 3);
        v.軍令 = t.id + 1;
        for (const x of f) t.v["令" + x.id] = 0;
        hit(t, 165);
        break;
      case "崇役E":
        put("霸陣旗", cmd.slot ?? a.slot);
        break;
      case "崇役R":
        b.cm.field = { name: "決鬥", owner: a, target: t, life: 3 };
        self("增傷", 3);
        hit(t, 320);
        break;
      default:
        throw Error("技能不存在");
    }
  v.技能 = 0;
}
