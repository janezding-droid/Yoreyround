import { Tactics } from "./Tactics";
const tactics = new Tactics();
import "./style.css";
import { agents } from "../data/agents";
import { factions } from "../data/synergies";
import { twins } from "../data/twins";
import { diagnostics } from "../assets/GlbLoader";
import { SceneManager } from "../render/SceneManager";
import { BattleEngine } from "../engine/BattleEngine";
import { decide } from "../engine/AIController";
import { SeededRNG } from "../engine/SeededRNG";
import { bind } from "../input";
import type { Key, Command, Unit } from "../types";
const main = document.querySelector("main")!,
  panel = document.querySelector("aside")!;
const scene = new SceneManager(),
  rng = new SeededRNG(Date.now());
const btn = (act: string, title: string, cls = "", disabled = false) =>
  '<button data-act="' +
  act +
  '" class="' +
  cls +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  title +
  "</button>";
const keys: Key[] = ["A", "Q", "E", "R"];
let selected = 0,
  team = [0, 6, 10, 15, 20],
  bans: number[] = [],
  bp = false,
  foes: number[] = [],
  locked = false,
  auto = false,
  fast = false,
  key: Key = "A",
  actor = 0,
  target = 5,
  scheduled = 0,
  queued: Command | undefined;
let battle: BattleEngine | undefined;
const sample = (skip: number[]) =>
  rng.pick(agents.map((_, j) => j).filter((j) => !skip.includes(j)));
function draft() {
  document.body.className = "draft";
  const a = agents[selected],
    disabled = bans.includes(selected) || foes.includes(selected),
    chosen = team.includes(selected);
  main.innerHTML = `<section class="show"><header><small>右鋭宇宙　／　英灝城</small><h1>終焉星軌</h1></header>
<div class="hero"><small>${a.faction}　◆　${a.title}</small><h2>${a.name}</h2><span>${a.weapon}　・　生命 ${a.hp}　速度 ${a.speed}</span></div></section>
<section class="roster"><div class="row"><h3>特務列傳 <small>　${bp ? "禁選演練" : "自由編隊"}</small></h3>${btn("bp", bp ? "退出禁選" : "禁選模式")}</div>
<div class="grid">${factions
    .map(
      (f, i) =>
        "<b>" +
        f +
        "</b>" +
        agents
          .slice(i * 5, i * 5 + 5)
          .map((x, q) => {
            const j = i * 5 + q;
            return btn(
              "pick" + j,
              '<i style="background:' +
                x.colors[1] +
                '"></i>' +
                x.name +
                (bans.includes(j) ? " ×" : foes.includes(j) ? " 敵" : ""),
              (selected === j ? "sel " : "") + (team.includes(j) ? "in " : ""),
            );
          })
          .join(""),
    )
    .join("")}</div>
<div class="info">${[a.passive, ...keys.slice(1).map((k) => a.skills[k])].map((s, j) => "<div><strong>" + ["被動", "技一", "技二", "終結"][j] + "　" + s.name + "</strong><span>" + s.desc + "</span></div>").join("")}</div>
<div class="row"><small>${bp && !bans.length ? "雙方各禁用一人，之後輪流選取" : "出戰順序　" + team.length + " / 5"}</small>${btn("join", bp && !bans.length ? "禁用此人" : chosen ? "移出隊伍" : "加入隊伍", "", disabled || (bp && chosen) || (!chosen && team.length === 5))}</div>
<div class="slots">${Array.from({ length: 5 }, (_, j) => btn("slot" + j, team[j] != null ? agents[team[j]].name : "＋", "", bp)).join("")}</div>
<div class="row">${btn("random", bp ? "重置禁選" : "隨機編隊")}${btn("start", "進入英灝要塞　 ›", "gold", team.length !== 5)}</div></section>`;
  void scene.setup([a]).catch(failure);
}
function failure() {
  locked = false;
  panel.hidden = false;
  panel.innerHTML =
    "模型載入失敗，請檢查資產後重試。" + btn("back", "返回編隊");
}
function start() {
  locked = true;
  scene.audio.unlock();
  document.body.className = "battle";
  main.innerHTML = '<div class="center">正在調集特務…</div>';
  const other = foes.slice();
  while (other.length < 5) other.push(sample([...team, ...other, ...bans]));
  const list = [...team, ...other].map((i) => agents[i]);
  battle = new BattleEngine(
    list.map((a) => a.name),
    Math.floor(rng.next() * 2 ** 31),
  );
  scene
    .setup(list)
    .then(() => {
      locked = false;
      next();
    })
    .catch(failure);
}
function next() {
  const b = battle!;
  clearTimeout(scheduled);
  const before = b.log.events.length;
  const u = b.prepare();
  for (const e of b.log.events.slice(before)) {
    if (e.kind === "傷害" || e.kind === "復活") {
      const r = scene.rigs[e.target];
      if (r) {
        r.play(e.kind === "復活" ? "idle" : "hit");
        scene.vfx.burst(
          r.point("Socket_Vfx_Center"),
          e.kind === "復活" ? "#75ffc2" : "#ffb263",
        );
      }
    }
  }
  for (const x of b.units) scene.rigs[x.id].root.visible = !!x.hp;
  if (!u) {
    finish();
    return;
  }
  actor = u.id;
  tactics.reset();
  key = b.can(u, "A") ? "A" : b.can(u, "Q") ? "Q" : "E";
  target = b.targets(u, key)[0].id;
  if (queued) {
    const c = queued;
    queued = undefined;
    const r = b.units[c.actor];
    if (b.can(r, "R")) {
      if (!b.targets(r, "R").some((t) => t.id === c.target))
        c.target = b.targets(r, "R")[0].id;
      void execute(c);
      return;
    }
  }
  draw();
  if (auto || u.side) schedule();
}
function schedule() {
  clearTimeout(scheduled);
  scheduled = window.setTimeout(
    () => {
      if (!panel.hidden) {
        schedule();
        return;
      }
      if (
        !locked &&
        battle?.pending &&
        (auto || battle.pending.side) &&
        actor === battle.pending.id
      )
        void execute(decide(battle));
    },
    fast
      ? 160
      : battle?.team(0).some((x) => battle!.reactions(x).length)
        ? 2100
        : 790,
  );
}
function ultBar(b: BattleEngine) {
  return b
    .team(0)
    .map((u) =>
      btn(
        "ult" + u.id,
        u.name + " " + Math.floor(u.energy),
        b.can(u, "R") ? "ready" : "",
        !b.can(u, "R"),
      ),
    )
    .join("");
}
function label(u: Unit) {
  const state = Object.keys(u.s)
    .filter((s) => u.s[s] > 0)
    .slice(0, 3)
    .join(" ");
  return (
    '<div class="pin ' +
    (u.side ? "red" : "") +
    '" data-pin="' +
    u.id +
    '" data-h="' +
    (u.a.height + 0.13) +
    '">' +
    btn(
      "aim" + u.id,
      u.slot +
        1 +
        " " +
        u.name +
        " " +
        u.hp +
        (u.shield ? " ◇" + u.shield : "") +
        '<em style="width:' +
        (100 * u.hp) / u.max +
        '%"></em>',
      target === u.id ? "sel" : "",
    ) +
    "<small>" +
    state +
    "</small></div>"
  );
}
function draw() {
  const b = battle!,
    a = b.units[actor],
    p = b.pending!,
    manual = !a.side && !auto;
  const targets = b.targets(a, key);
  const list = [...b.units, ...b.cm.items]
    .filter(
      (t) =>
        t.hp &&
        t !== p &&
        !(
          "owner" in t &&
          t.side &&
          ["符陣", "暗哨", "捕獸夾"].includes(t.name)
        ),
    )
    .sort((x, y) => x.av - y.av);
  const t = targets.find((x) => x.id === target) ?? targets[0];
  target = t.id;
  scene.arrange(b.units);
  scene.structures(b.cm.items, b.cm.field?.name);
  scene.mark(actor, target);
  main.innerHTML = `<nav><strong>第 ${b.turn + 1} 回</strong>${[p, ...list.slice(0, 6)].map((x, i) => '<span class="' + (x.side ? "foe" : "") + '">' + x.name + " <small>" + (i ? Math.ceil(x.av) : "行動") + "</small></span>").join("")}<div></div>${btn("log", "戰報")}${btn("debug", "檢視")}${btn("speed", fast ? "快速" : "原速")}${btn("auto", auto ? "手動" : "自動")}${btn("back", "離場")}</nav>
${b.units
  .filter((u) => u.hp)
  .sort((a, b) => a.slot - b.slot)
  .map(label)
  .join("")}
<div class="builds">${b.cm.field?.name || ""}${b.cm.items
    .filter(
      (c) => c.hp && !(c.side && ["符陣", "暗哨", "捕獸夾"].includes(c.name)),
    )
    .map((c) =>
      btn(
        "aim" + c.id,
        (c.side ? "敵" : "我") + c.name + "〔" + (c.lane + 1) + "〕 " + c.hp,
        c.id === target ? "sel" : "",
      ),
    )
    .join("")}</div>
<footer>${tactics.render(b, a, key, manual, btn)}<div class="row"><div class="ults"><small>插隊</small>${ultBar(b)}</div><span>${b.log.events.at(-1)?.text || "兩軍列陣"}</span></div>
<div class="row"><div class="brief"><strong>${a.name}　${a.a.skills[key].name}</strong>　→　${t.name}<br><span>${manual ? a.a.skills[key].desc : "正在行動…"}</span></div>
${manual ? '<div class="actions">' + keys.map((k) => btn("key" + k, "<small>" + { A: "普攻", Q: "Ｑ", E: "Ｅ", R: "Ｒ" }[k] + "</small> " + (k === "A" ? "攻擊" : k === "R" ? "終結" : k === "Q" ? "一技" : "二技") + ((k === "Q" || k === "E") && a.v[k] ? " " + a.v[k] : ""), k === key ? "sel" : "", !b.can(a, k))).join("") + btn("go", "施放", "gold") + "</div>" : ""}</div>
${manual && targets.some((x) => !x.hp) ? targets.map((x) => btn("aim" + x.id, "復活 " + x.name)).join("") : ""}</footer>`;
}
async function execute(cmd: Command) {
  if (locked) return;
  locked = true;
  clearTimeout(scheduled);
  scene.audio.unlock();
  const b = battle!,
    a = b.units[cmd.actor],
    i = b.log.events.length;
  b.play(cmd);
  const events = b.log.events.slice(i);
  main.innerHTML =
    '<div class="cast">' +
    a.name +
    "　◆　" +
    a.a.skills[cmd.key].name +
    '</div><footer class="ults"><small>預約終結</small>' +
    ultBar(b) +
    "</footer>";
  const damage = new Map<number, number>();
  for (const e of events)
    if (e.kind === "傷害")
      damage.set(e.target, (damage.get(e.target) || 0) + e.value);
  const timer = setTimeout(
    () => {
      for (const [id, n] of damage)
        main.insertAdjacentHTML(
          "beforeend",
          '<div class="pin number" data-pin="' +
            id +
            '" data-h="1.5">−' +
            n +
            "</div>",
        );
    },
    (cmd.key === "R" ? 1150 : 410) * (fast ? 0.36 : 1),
  );
  await scene.action(cmd, b.units, events, fast);
  clearTimeout(timer);
  locked = false;
  next();
}
function finish() {
  const b = battle!;
  main.innerHTML =
    '<section class="result"><small>英灝要塞　／　' +
    b.turn +
    " 回合</small><h2>" +
    ["戰役勝利", "戰役失利", "僵持平手"][b.winner] +
    '</h2><div class="stats">' +
    [0, 1]
      .map(
        (i) =>
          "<div><strong>" +
          (i ? "敵軍" : "我軍") +
          "　傷害／治療／承傷</strong>" +
          b.units
            .filter((u) => u.side === i)
            .map(
              (u) =>
                "<p>" +
                u.name +
                "　" +
                [u.damage, u.heal, u.taken].join(" ／ ") +
                "</p>",
            )
            .join("") +
          "</div>",
      )
      .join("") +
    "</div>" +
    btn("log", "戰報") +
    btn("save", "匯出重播") +
    btn("back", "返回編隊", "gold") +
    "</section>";
}
function inspect(debug: boolean) {
  const b = battle!;
  panel.hidden = false;
  panel.innerHTML =
    btn("close", "關閉") +
    btn("save", "匯出重播") +
    (debug
      ? "<h3>模型與動畫</h3>" +
        Array.from(diagnostics, ([n, d]) => n + "　" + d).join("<br>") +
        "<h3>派系羈絆</h3>" +
        factions
          .map(
            (n, j) =>
              n +
              "　" +
              [
                "持續傷害",
                "起始護盾",
                "能量效率",
                "初始速度",
                "治療護盾",
                "構造物生命",
              ][j] +
              "　＋" +
              (j === 3 ? b.bon[0][j] : Math.round(b.bon[0][j] * 100) + "%"),
          )
          .join("<br>") +
        "<h3>雙生聯動</h3>" +
        Object.entries(twins)
          .map(
            ([l, r]) =>
              l + " × " + r + (b.find(0, l) && b.find(0, r) ? "　已啟用" : ""),
          )
          .join("<br>") +
        "<h3>行動值 ／ 速度</h3>" +
        b.units
          .map((x) => x.name + "　" + x.av.toFixed(1) + " ／ " + x.speed)
          .join("<br>")
      : "<h3>戰鬥紀錄</h3>" +
        b.log.events
          .slice()
          .reverse()
          .map((e) => "第 " + (e.turn + 1) + " 回　" + e.text)
          .join("<br>"));
}
bind((v) => {
  if (v === "close") {
    if (
      panel.hidden &&
      battle?.pending &&
      !locked &&
      actor !== battle.pending.id
    )
      next();
    panel.hidden = true;
    return;
  }
  if (v === "back" && !locked) {
    clearTimeout(scheduled);
    auto = false;
    queued = undefined;
    panel.hidden = true;
    battle = undefined;
    draft();
    return;
  }
  if (!battle) {
    if (v.startsWith("pick")) selected = +v.slice(4);
    else if (v === "bp" || v === "random") {
      bp = v === "bp" ? !bp : bp;
      bans = [];
      foes = [];
      team = [];
      if (!bp) while (team.length < 5) team.push(sample(team));
    } else if (v === "join") {
      if (bp && !bans.length) bans = [selected, sample([selected])];
      else if (team.includes(selected))
        team = team.filter((x) => x !== selected);
      else {
        team.push(selected);
        if (bp) foes.push(sample([...team, ...bans, ...foes]));
      }
    } else if (v.startsWith("slot")) team.splice(+v.slice(4), 1);
    else if (v === "start" && team.length === 5) {
      start();
      return;
    } else return;
    draft();
    return;
  }
  const b = battle;
  if (v === "R" && locked) {
    const r = b.team(0).find((x) => b.can(x, "R"));
    if (r) v = "ult" + r.id;
  }
  if (v.startsWith("ult")) {
    const a = b.units[+v.slice(3)];
    if (!a || !b.can(a, "R")) return;
    if (locked) {
      queued = { actor: a.id, key: "R", target: b.targets(a, "R")[0].id };
      const el = main.querySelector("footer");
      if (el) el.dataset.queue = "已預約 " + a.name;
      return;
    }
    clearTimeout(scheduled);
    auto = false;
    actor = a.id;
    tactics.reset();
    key = "R";
    target = b.targets(a, key)[0].id;
    draw();
    return;
  }
  if (locked) return;
  if (v === "save") {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify(b.log)], { type: "application/json" }),
    );
    link.download = "終焉星軌-" + b.log.seed + ".json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    return;
  }
  if (v === "debug" || v === "log") {
    inspect(v === "debug");
    return;
  }
  if (!panel.hidden || !b.pending || b.winner >= 0) return;
  if (v === "auto") {
    auto = !auto;
    next();
    return;
  }
  if (v === "speed") {
    fast = !fast;
    draw();
    return;
  }
  const a = b.units[actor];
  if (auto) return;
  if (v.startsWith("react/")) {
    const [, id, reaction, to] = v.split("/");
    b.play({
      actor: +id,
      target: +to,
      key: "A",
      reaction: reaction as Command["reaction"],
    });
    next();
    return;
  }
  if (v.startsWith("plan/")) {
    tactics.input(v, a, key);
    draw();
    return;
  }
  if (a.side && v === "R") {
    const r = b.team(0).find((x) => b.can(x, "R"));
    if (r) {
      clearTimeout(scheduled);
      actor = r.id;
      tactics.reset();
      key = "R";
      target = b.targets(r, key)[0].id;
      draw();
    }
    return;
  }
  if (a.side) return;
  if (v === "go") {
    void execute({ actor, key, target, ...tactics.plan });
    return;
  }
  if (v === "R" && !b.can(a, "R")) {
    const r = b.team(0).find((x) => b.can(x, "R"));
    if (r) {
      actor = r.id;
      tactics.reset();
      key = "R";
      draw();
    }
    return;
  }
  const k = (v.startsWith("key") ? v.slice(3) : v) as Key;
  if (keys.includes(k) && b.can(a, k)) {
    if (k !== "R" && a !== b.pending) {
      next();
      return;
    }
    if (key !== k) tactics.reset();
    key = k;
  }
  const t = b
    .targets(a, key)
    .find((x) => v === "aim" + x.id || ("a" in x && v === String(x.slot + 1)));
  if (t) {
    target = t.id;
    if (a.name === "鴻罡" && key === "E") {
      const picks = (tactics.plan.picks ??= []);
      if (picks.length === 3) picks.length = 0;
      picks.push(t.id);
    }
  }
  draw();
});
draft();
