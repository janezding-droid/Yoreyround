import type { BattleEngine } from "./BattleEngine";
import type { Command, Key } from "../types";
export function decide(
  b: BattleEngine,
  p = b.prepare()!,
  interrupt = true,
): Command {
  const a = (interrupt && b.team(p.side).find((x) => b.can(x, "R"))) || p;
  const order: Key[] =
    a.v.強 ||
    a.v.爆 ||
    a.s.馬勢 ||
    (["衛亭", "緻璞"].includes(a.name) &&
      b.cm.list(a.side, a.name === "衛亭" ? "炸藥桶" : "玉屏").length)
      ? ["R", "A"]
      : ["R", "Q", "E", "A"];
  if (a.name === "虹胤" && b.cm.list(a.side, "烽火台").length < 2)
    order.splice(order.indexOf("E"), 1);
  const key = order.find((k) => b.can(a, k))!;
  const t = b
    .targets(a, key)
    .filter((x) => "a" in x)
    .sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
  return { actor: a.id, key, target: t.id };
}
