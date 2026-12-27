import type { BattleEngine } from "./BattleEngine";
import type { Command, Key } from "../types";
import { close } from "./Field";
export function decide(
  b: BattleEngine,
  p = b.prepare()!,
  interrupt = true,
): Command {
  const a = (interrupt && b.team(p.side).find((x) => b.can(x, "R"))) || p;
  const own = b.cm.list(a.side);
  const order: Key[] = ["R", "Q", "E", "A"];
  if (
    a.v.強 ||
    a.v.爆 ||
    (a.s.馬勢 && a.v.E) ||
    (a.name === "炳漢" && a.v.重擊 === 2)
  )
    order.splice(1, 0, "A");
  if (a.name === "虹胤" && own.filter((x) => x.name === "烽火台").length < 2)
    order.splice(2, 0, "A");
  if (a.name === "郡埕" && own.some((x) => x.name === "長矛"))
    order.splice(1, 0, "E");
  if ((a.name === "峻欽" && !a.s.舉盾) || (a.name === "辛符" && !a.s.改寫))
    order.splice(1, 0, "E");
  // 先製造標記再引爆，保留可銜接普攻的技能。
  if (a.name === "右鋭" && !b.team(1 - a.side).some((t) => t.s.流血))
    order.splice(1, 0, "E");
  if (a.name === "鼎渝" && (a.s.水刃 || b.can(a, "E"))) order.splice(1, 0, "A");
  if (a.name === "緻璞")
    order.splice(1, 0, own.some((c) => c.name === "玉屏") ? "A" : "E");
  if (a.name === "哨虞" && b.team(1 - a.side).some((t) => t.s.顯形) && a.v.Q)
    order.splice(1, 0, "A");
  if (a.name === "彙靈" && !b.team(a.side).some((x) => x.s.分魂))
    order.splice(1, 0, "E");
  const key = order.find((k) => b.can(a, k))!;
  const list = b.targets(a, key);
  const targets = list
    .filter((x) => "a" in x)
    .sort((x, y) => x.hp / x.max - y.hp / y.max);
  let t = targets.find((x) => x.v.牽魂 && x.side !== a.side) || targets[0];
  if (a.name === "右鋭" && key === "Q") t = targets.find((x) => x.s.流血) || t;
  if (a.name === "硯帛" && key === "E") t = targets.find((x) => x.s.濕透) || t;
  if (a.name === "茈菘" && key === "E") t = targets.find((x) => x.s.中毒) || t;
  if (a.name === "哨虞" && key === "A") t = targets.find((x) => x.s.顯形) || t;
  if (a.name === "彙靈" && key === "E")
    t =
      targets.find((x) => x.hp < x.max) ||
      [...targets].sort((x, y) => x.hp - y.hp)[0];
  const c: Command = { actor: a.id, key, target: t.id };
  if (key === "A") {
    const object =
      list.find((x) => "owner" in x && x.owner === a) ||
      list.find(
        (x) =>
          "owner" in x &&
          (x.side === a.side || ["喪鐘", "弩塔", "烽火台"].includes(x.name)),
      );
    if (object) c.target = object.id;
  }
  if (key === "E" && a.name === "緻璞")
    c.structure = own.find((x) => x.hp < x.max || x.life === 1)?.id;
  if (key === "E" && a.name === "虹胤") {
    const post = own.find((x) => x.name === "烽火台")!;
    c.structure = post.id;
    c.direction = post.lane < 2 ? 1 : -1;
  }
  if (a.name === "貫成" || a.name === "勁樺" || a.name === "鼎渝")
    c.option = true;
  if (key !== "R") {
    const soul = b.units.find((x) => x.side === a.side && !x.hp && x.v.魂);
    if (a.name === "彙靈" && !a.v.已復 && soul && !close(a, soul))
      c.step = a.slot + Math.sign(soul.slot - a.slot);
    else if (a.s.獵圍 && Math.abs(a.v.缺口 - a.slot) === 1) c.step = a.v.缺口;
    else if (
      b.field.timers.some(
        (d) => d.owner.side !== a.side && d.lanes.includes(a.slot),
      )
    )
      c.step = a.slot === 4 ? 3 : a.slot + 1;
  }
  return c;
}
