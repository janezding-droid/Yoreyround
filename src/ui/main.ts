import { blocked, cycle, guide, targetMode } from "./Controls";
let planning = false,
  notice = "";
import { Tactics } from "./Tactics";
const tactics = new Tactics();
import "./style.css";
import "./controls.css";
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
  queued: number | undefined;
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
<div class="row"><small>${bp && !bans.length ? "雙方各禁用一人，之後輪流選取" : "" + (!bp && team.length === 5 && !chosen ? "選擇要替換的隊員　" : bp ? "出戰順序　" : "點隊員移除　") + team.length + " / 5"}</small>${btn("join", bp && !bans.length ? "禁用此人" : chosen ? "移出隊伍" : team.length === 5 && !bp ? "點下方隊員替換" : "加入隊伍", "", disabled || (bp && chosen) || (!chosen && team.length === 5))}</div>
<div class="slots">${Array.from({ length: 5 }, (_, j) => btn("slot" + j, team[j] != null ? j + 1 + " " + agents[team[j]].name : "空位", "", bp || team[j] == null)).join("")}</div>
<div class="row">${btn("help", "操作指南")}${bp ? "" : btn("clear", "清空")}${btn("random", bp ? "重置禁選" : "隨機編隊")}${btn("start", "進入英灝要塞　 ›", "gold", team.length !== 5)}</div></section>`;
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
async function next() {
  const b = battle!;
  clearTimeout(scheduled);
  const before = b.log.events.length;
  const u = b.prepare();
  const delayed = b.log.events.slice(before);
  if (
    delayed.some((e) => ["傷害", "復活", "北斗落點", "運作"].includes(e.kind))
  ) {
    locked = true;
    await scene.resolve(delayed, b.units, fast);
    locked = false;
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
  planning = false;
  notice = "";
  if (queued !== undefined) {
    const c = queued;
    queued = undefined;
    if (b.can(b.units[c], "R")) {
      selectUlt(c);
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
  return b.units
    .slice(0, 5)
    .map((u) =>
      btn(
        "ult" + u.id,
        "<kbd>⇧" +
          (u.id + 1) +
          "</kbd>" +
          u.name +
          " " +
          (b.can(u, "R")
            ? "可插隊"
            : !u.hp
              ? "陣亡"
              : u.energy >= 100
                ? blocked(b, u, "R")
                : Math.floor(u.energy)),
        b.can(u, "R") ? "ready" : "",
        !b.can(u, "R"),
      ),
    )
    .join("");
}
function draw() {
  const b = battle!,
    a = b.units[actor],
    p = b.pending!,
    manual = !a.side && !auto;
  const targets = b.targets(a, key),
    t = targets.find((x) => x.id === target) ?? targets[0];
  target = t.id;
  const code = a.name + key;
  const deploy = ["衛亭Q", "崇役E", "哨騎E", "緻璞E"].includes(code);
  const mode = deploy
      ? tactics.plan.structure
        ? "修復構造物"
        : code === "哨騎E" && b.cm.list(a.side, "軍旗").length
          ? "召回隊友"
          : "我方 " +
            ((tactics.plan.slot ?? tactics.plan.step ?? a.slot) + 1) +
            " 槽"
      : targetMode(a, key),
    interrupt = actor !== p.id;
  const list = [...b.units, ...b.cm.items]
    .filter(
      (x) =>
        x.hp && x !== p && !("owner" in x && x.side && x.tags.includes("trap")),
    )
    .sort((x, y) => x.av - y.av);
  const canAim = (id: number) =>
    manual && !mode && targets.some((x) => x.id === id);
  const teamRail = (side: number) =>
    '<div class="rail side' +
    side +
    '">' +
    b.units
      .filter((x) => x.side === side)
      .sort((x, y) => x.slot - y.slot)
      .map((x) => {
        const state = Object.keys(x.s)
          .filter((k) => x.s[k] > 0)
          .slice(0, 2)
          .join(" ");
        return btn(
          "aim" + x.id,
          "<b>" +
            (x.slot + 1) +
            "</b> " +
            x.name +
            " <span>" +
            (x.hp || "陣亡") +
            (x.shield ? " ◇" + x.shield : "") +
            '</span><i><em style="width:' +
            (100 * x.hp) / x.max +
            '%"></em></i><small>' +
            (state ||
              (!x.hp && canAim(x.id)
                ? "可復活"
                : x.id === actor
                  ? "行動中"
                  : "")) +
            "</small>",
          (x.id === actor ? "acting " : "") +
            (canAim(x.id) && target === x.id ? "sel" : ""),
          !canAim(x.id),
        );
      })
      .join("") +
    "</div>";
  const plan = tactics.plan;
  const notes = [
    plan.step != null ? "移至 " + (plan.step + 1) + " 槽" : "",
    plan.slot != null ? "落點 " + (plan.slot + 1) : "",
    plan.direction ? "往 " + (plan.direction === 1 ? 5 : 1) + " 槽" : "",
    tactics.variant(a, key),
    plan.structure ? b.cm.items.find((x) => x.id === plan.structure)?.name : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const multi = a.name === "鴻罡" && key === "E";
  const scope =
    mode ||
    ("owner" in t ? "構造物" : t.side ? "敵方" : "我方") +
      " " +
      (multi && plan.picks?.length
        ? plan.picks.map((id) => b.units[id].name).join("→")
        : t.name);
  const hint =
    notice ||
    (manual
      ? multi
        ? "依序點選最多三人，再按施放"
        : a.a.skills[key].desc
      : auto
        ? "自動戰鬥中，按「切回手動」接管"
        : "敵方行動中，可預約已就緒的終結技");
  scene.arrange(b.units);
  scene.structures(b.cm.items, b.cm.field?.name);
  scene.mark(actor, mode ? -1 : target);
  main.innerHTML = `<nav><strong>第 ${b.turn + 1} 回</strong>${[p, ...list.slice(0, 5)].map((x, i) => '<span class="' + (x.side ? "foe" : "") + '">' + x.name + " <small>" + (i ? Math.ceil(x.av) : "行動") + "</small></span>").join("")}<div></div>${btn("help", "操作")}${btn("log", "戰報")}${btn("debug", "檢視")}${btn("speed", fast ? "快速中" : "原速", fast ? "sel" : "")}${btn("auto", auto ? "切回手動" : "自動戰鬥")}${btn("leave", "離場")}</nav>
 ${teamRail(0)}${teamRail(1)}
 ${b.units
   .filter((x) => x.hp && scene.rigs[x.id].root.visible)
   .map(
     (x) =>
       '<div class="pin aimSpot" data-pin="' +
       x.id +
       '" data-h="' +
       x.a.height * 0.55 +
       '">' +
       (canAim(x.id)
         ? btn(
             "aim" + x.id,
             "<span>" + x.name + "</span>",
             x.id === target ? "targeted" : "",
           )
         : "") +
       "</div>",
   )
   .join("")}
 <div class="builds">${b.cm.field?.name || ""}${b.cm.items
   .filter((c) => c.hp && !(c.side && c.tags.includes("trap")))
   .map((c) =>
     btn(
       "aim" + c.id,
       (c.side ? "敵" : "我") + c.name + " " + (c.lane + 1) + "槽 " + c.hp,
       c.id === target ? "sel" : "",
       !canAim(c.id),
     ),
   )
   .join("")}</div>
 <footer class="command">${tactics.render(b, a, key, manual, btn, planning)}
 <div class="quick"><div class="ults"><small>終結插隊</small>${ultBar(b)}</div>${manual ? btn("tactics", planning ? "收起戰術" : key === "R" ? "戰術" : "移動／戰術", planning || notes ? "sel" : "") + btn("close", interrupt ? "取消插隊" : "取消") : ""}</div>
 <div class="orders"><div class="brief"><strong>${interrupt ? "插隊 · " : ""}${a.name}　${a.a.skills[key].name}${manual ? " → " + scope : ""}</strong><span role="status">${hint}</span>${notes ? "<small>" + notes + "</small>" : ""}</div>
 ${
   manual
     ? '<div class="actions">' +
       keys
         .map((k) => {
           const why = blocked(b, a, k);
           return btn(
             "key" + k,
             "<kbd>" +
               k +
               "</kbd> " +
               { A: "普攻", Q: "一技", E: "二技", R: "終結" }[k] +
               "<small>" +
               (interrupt && k !== "R"
                 ? "插隊中"
                 : why || (k === "A" ? "回能 35" : a.a.skills[k].name)) +
               "</small>",
             key === k ? "sel" : why ? "notReady" : "",
             interrupt && k !== "R",
           );
         })
         .join("") +
       btn(
         "go",
         (notice ? "重選" : planning ? "完成" : "施放") +
           (notice ? "" : "<small>空白鍵</small>"),
         "gold",
         !!notice,
       ) +
       "</div>"
     : ""
 }</div></footer>`;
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
    (cmd.reaction || a.a.skills[cmd.key].name) +
    '</div><footer class="ults"><small>預約終結</small>' +
    ultBar(b) +
    btn("takeover", auto ? "切回手動" : "自動戰鬥") +
    "</footer>";
  await scene.action(cmd, b.units, events, fast, b.cm.items);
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
function selectUlt(id: number) {
  const b = battle!,
    a = b.units[id];
  if (!a || a.side || !b.can(a, "R") || !b.pending) return;
  clearTimeout(scheduled);
  auto = false;
  planning = false;
  notice = "";
  actor = id;
  key = "R";
  tactics.reset();
  const list = b.targets(a, key);
  if (!list.some((t) => t.id === target)) target = list[0].id;
  draw();
}
function handle(v: string) {
  if (v === "close") {
    if (!panel.hidden) {
      panel.hidden = true;
      return;
    }
    if (locked) {
      queued = undefined;
      const f = main.querySelector("footer");
      if (f) delete f.dataset.queue;
      return;
    }
    if (!battle?.pending) return;
    if (planning) {
      planning = false;
      draw();
      return;
    }
    if (!auto && !battle.units[actor].side) {
      notice = "";
      next();
    }
    return;
  }
  if (!panel.hidden && !["back", "save"].includes(v)) return;
  if (v === "help" && !locked) {
    panel.hidden = false;
    panel.innerHTML = btn("close", "返回") + guide;
    panel.scrollTop = 0;
    return;
  }
  if (v === "leave" && !locked) {
    panel.hidden = false;
    panel.innerHTML =
      "<h3>離開本場戰鬥？</h3><p>目前進度不會保留。</p>" +
      btn("close", "繼續戰鬥", "gold") +
      btn("back", "確定離場");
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
    if (locked) return;
    if (v.startsWith("pick")) selected = +v.slice(4);
    else if (v === "clear") {
      team = [];
      bans = [];
      foes = [];
    } else if (v === "bp" || v === "random") {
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
    } else if (v.startsWith("slot")) {
      const i = +v.slice(4);
      if (team.includes(selected) || team.length < 5) {
        team.splice(i, 1);
      } else team[i] = selected;
    } else if (v === "start" && team.length === 5) {
      start();
      return;
    } else return;
    draft();
    return;
  }
  const b = battle;
  if (v === "takeover" && locked) {
    auto = !auto;
    const toggle = main.querySelector("[data-act=takeover]");
    if (toggle) toggle.textContent = auto ? "切回手動" : "自動戰鬥";
    return;
  }
  if (v.startsWith("ult") && panel.hidden && b.winner < 0) {
    const id = +v.slice(3),
      u = b.units[id];
    if (!u || u.side || !b.can(u, "R")) {
      if (u && !locked && b.pending && !auto && !b.units[actor].side) {
        notice = u.name + " · " + blocked(b, u, "R") + "，請重選招式";
        draw();
      }
      return;
    }
    if (locked) {
      queued = queued === id ? undefined : id;
      const f = main.querySelector("footer");
      if (f)
        f.dataset.queue =
          queued === undefined ? "" : "已預約 " + u.name + " · 再按取消";
    } else selectUlt(id);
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
  const a = b.units[actor];
  if (v === "go" && notice) return;
  notice = "";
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
  if (v.startsWith("react/")) {
    const [, id, reaction, to] = v.split("/");
    void execute({
      actor: +id,
      target: +to,
      key: "A",
      reaction: reaction as Command["reaction"],
    });
    return;
  }
  if (a.side || auto) return;
  if (v === "tactics") {
    planning = !planning;
    draw();
    return;
  }
  if (v === "resetPlan") {
    tactics.reset();
    draw();
    return;
  }
  if (v.startsWith("plan/")) {
    tactics.input(v);
    draw();
    return;
  }
  if (v === "go") {
    if (planning) {
      planning = false;
      draw();
      return;
    }
    if (!b.can(a, key) || !b.targets(a, key).some((t) => t.id === target))
      return;
    void execute({ actor, key, target, ...tactics.plan });
    return;
  }
  if (v.startsWith("key")) {
    const k = v.slice(3) as Key;
    if (!keys.includes(k)) return;
    if (k !== "R" && a !== b.pending) {
      notice = "請先取消插隊，再選其他技能";
      draw();
      return;
    }
    if (!b.can(a, k)) {
      notice = a.a.skills[k].name + " · " + blocked(b, a, k) + "，請重選招式";
      draw();
      return;
    }
    if (key !== k) {
      const step = tactics.plan.step;
      tactics.reset();
      if (k !== "R") tactics.plan.step = step;
    }
    planning = false;
    key = k;
    draw();
    return;
  }
  if (
    targetMode(a, key) ||
    ["衛亭Q", "崇役E", "哨騎E", "緻璞E"].includes(a.name + key)
  )
    return;
  const list = b
    .targets(a, key)
    .sort(
      (a, b) =>
        ("a" in a ? a.slot : a.lane + 5) - ("a" in b ? b.slot : b.lane + 5),
    );
  const t =
    v === "next" || v === "prev"
      ? cycle(list, target, v === "next" ? 1 : -1)
      : v.startsWith("aim")
        ? list.find((x) => "aim" + x.id === v)
        : cycle(
            list.filter((x) => "a" in x && String(x.slot + 1) === v),
            target,
            1,
          );
  if (t) {
    target = t.id;
    if (a.name === "鴻罡" && key === "E" && v !== "next" && v !== "prev") {
      const picks = (tactics.plan.picks ??= []);
      if (picks.length === 3) picks.length = 0;
      picks.push(t.id);
    }
  } else notice = "此槽沒有可選目標，請點亮起的名牌";
  draw();
}
bind(handle);
draft();
