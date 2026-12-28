import type { Unit, Key, Command } from "../types";
import type { BattleEngine } from "../engine/BattleEngine";
type Button = (
  act: string,
  label: string,
  cls?: string,
  disabled?: boolean,
) => string;
const options: Record<string, [string, string]> = {
  貫成E: ["直衝", "轉向再衝"],
  勁樺Q: ["固守", "提早震開"],
  勁樺R: ["空手", "躍斧追擊"],
  鼎渝A: ["單擊", "接渦旋步"],
  裳婷E: ["留在敵後", "立即返身"],
  緻璞Q: ["給予玉片", "落地玉片"],
  城礫E: ["直射", "碎牆"],
};
export class Tactics {
  plan: Partial<Command> = {};
  variant(a: Unit, k: Key) {
    if (this.plan.option === undefined) return "";
    return options[a.name + k]?.[Number(this.plan.option)] || "";
  }
  reset() {
    this.plan = {};
  }
  render(
    b: BattleEngine,
    a: Unit,
    k: Key,
    manual: boolean,
    btn: Button,
    open: boolean,
  ) {
    const c = this.plan,
      code = a.name + k,
      s = a.customState,
      optionsFor = options[code];
    const reactions = b
      .team(0)
      .flatMap((u) =>
        b
          .reactions(u)
          .flatMap((r) =>
            r === "換影"
              ? b.cm
                  .list(0, "幻身")
                  .map((x) =>
                    btn(
                      "react/" + u.id + "/" + r + "/" + x.id,
                      u.name + "換影" + (x.lane + 1),
                    ),
                  )
              : [btn("react/" + u.id + "/" + r + "/" + u.id, u.name + r)],
          ),
      );
    const info = b.field.timers
      .map(
        (z) =>
          z.name +
          " " +
          Math.ceil(z.av) +
          (z.lanes.length
            ? "〔" + z.lanes.map((x) => x + 1).join("→") + "〕"
            : ""),
      )
      .join("　");
    const zones = b.field.zones
      .map(
        (z) =>
          (z.side ? "敵" : "我") +
          z.kind +
          (z.radius >= 2 ? "全域" : z.lane + 1),
      )
      .join(" ");
    let buttons = "";
    if (manual && open) {
      function choose(
        label: string,
        kind: string,
        values: [string, number][],
        selected: number,
      ) {
        return (
          "<section><strong>" +
          label +
          "</strong>" +
          values
            .map(([text, n]) =>
              btn("plan/" + kind + "/" + n, text, n === selected ? "sel" : ""),
            )
            .join("") +
          "</section>"
        );
      }
      if (k !== "R")
        buttons += choose(
          "出招前移動",
          "step",
          [
            ["留在 " + (a.slot + 1) + " 槽", -1],
            ...[a.slot - 1, a.slot + 1]
              .filter((x) => x >= 0 && x <= 4)
              .map((x): [string, number] => ["移至 " + (x + 1) + " 槽", x]),
          ],
          c.step ?? -1,
        );
      if (
        "虹胤Q 貫成E 城礫Q 城礫E 峻欽R 哨騎E 官儀Q 官儀E 辛符Q 雁序Q 雁序E 雁序R 哨虞Q 哨虞E 茈菘Q 茈菘E 緻璞Q 緻璞E 衛亭Q 衛亭E 郡埕Q 郡埕R 鷹橡Q 鷹橡E 鷹橡R 崇役E"
          .split(" ")
          .includes(code)
      )
        buttons += choose(
          code === "鷹橡R" || code === "郡埕R" ? "缺口" : "技能落點",
          "slot",
          [
            ["預設", -1],
            ...Array.from({ length: 5 }, (_, i): [string, number] => [
              String(i + 1),
              i,
            ]),
          ],
          c.slot ?? -1,
        );
      if (["貫成E", "虹胤E", "鑫鎧E"].includes(code))
        buttons += choose(
          "方向",
          "direction",
          [
            ["自動", 0],
            ["往 1 槽", -1],
            ["往 5 槽", 1],
          ],
          c.direction ?? 0,
        );
      if (
        optionsFor &&
        (code !== "城礫E" || b.cm.list(a.side, "岩牆").length) &&
        (code !== "鼎渝A" || b.can(a, "E"))
      )
        buttons += choose(
          "出招方式",
          "option",
          [
            [optionsFor[0], 0],
            [optionsFor[1], 1],
          ],
          +(c.option ?? code === "城礫E"),
        );
      if (["緻璞E", "虹胤E", "城礫E"].includes(code)) {
        const list = b.cm
          .list(a.side)
          .filter(
            (x) =>
              code === "緻璞E" ||
              x.name === (code === "虹胤E" ? "烽火台" : "岩牆"),
          );
        if (list.length)
          buttons +=
            btn(
              "plan/structure/0",
              code === "緻璞E" ? "立玉屏" : "自動選取",
              !c.structure ? "sel" : "",
            ) +
            list
              .map((x) =>
                btn(
                  "plan/structure/" + x.id,
                  x.name + (x.lane + 1),
                  c.structure === x.id ? "sel" : "",
                ),
              )
              .join("");
      }
      if (code === "鴻罡E")
        buttons += btn(
          "plan/picks",
          "連踏 " +
            (c.picks?.map((x) => b.units[x].name).join("→") || "點名牌指定"),
        );
    }
    const gauge = s.stars.length
      ? s.stars.join("・")
      : String(a.v[s.gauge] || 0);
    const data = [info, zones, a.s.獵圍 ? "獵圍缺口 " + (a.v.缺口 + 1) : ""]
      .filter(Boolean)
      .join("　");
    return (
      (manual && open
        ? '<div class="plans"><header><strong>' +
          a.name +
          " · " +
          a.a.skills[k].name +
          "</strong>" +
          btn("resetPlan", "清除設定") +
          btn("tactics", "完成", "gold") +
          "</header>" +
          buttons +
          "<p>" +
          s.phase +
          "　" +
          s.gauge +
          " " +
          gauge +
          "　" +
          data +
          "</p></div>"
        : "") +
      (reactions.length
        ? '<div class="react">立即反應 ' + reactions.join("") + "</div>"
        : "") +
      (data && !open ? '<div class="zones">' + data + "</div>" : "")
    );
  }
  input(v: string) {
    const [, kind, n] = v.split("/"),
      num = Number(n),
      c = this.plan;
    if (kind === "step" || kind === "slot") c[kind] = num < 0 ? undefined : num;
    if (kind === "direction")
      c.direction = num === 1 || num === -1 ? num : undefined;
    if (kind === "option") c.option = !!num;
    if (kind === "structure") c.structure = num || undefined;
    if (kind === "picks") c.picks = [];
  }
}
