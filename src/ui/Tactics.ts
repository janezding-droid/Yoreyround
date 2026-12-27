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
  reset() {
    this.plan = {};
  }
  render(b: BattleEngine, a: Unit, k: Key, manual: boolean, btn: Button) {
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
    if (manual) {
      if (k !== "R")
        buttons += btn(
          "plan/step",
          "移動 " + (c.step === undefined ? "停" : c.step + 1),
        );
      if (
        "虹胤Q 貫成E 城礫Q 城礫E 峻欽R 哨騎E 官儀Q 官儀E 辛符Q 雁序Q 雁序E 雁序R 哨虞Q 哨虞E 茈菘Q 茈菘E 緻璞Q 緻璞E 衛亭Q 衛亭E 郡埕Q 郡埕R 鷹橡Q 鷹橡E 鷹橡R 崇役E"
          .split(" ")
          .includes(code)
      )
        buttons += btn(
          "plan/slot",
          (code === "鷹橡R" || code === "郡埕R" ? "缺口" : "落點") +
            " " +
            (c.slot === undefined ? "預設" : c.slot + 1),
        );
      if (["貫成E", "虹胤E", "鑫鎧E", "雨槐E"].includes(code))
        buttons += btn(
          "plan/direction",
          c.direction === 1
            ? "往五槽"
            : c.direction === -1
              ? "往一槽"
              : "自動方向",
        );
      if (optionsFor)
        buttons += btn(
          "plan/option",
          optionsFor[+(c.option ?? code === "城礫E")],
          "sel",
          code === "鼎渝A" && !b.can(a, "E"),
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
    return (
      '<div class="tactics"><small>' +
      [info, zones, a.s.獵圍 ? "獵圍缺口 " + (a.v.缺口 + 1) : ""]
        .filter(Boolean)
        .join("　") +
      "</small><div>" +
      reactions.join("") +
      buttons +
      '</div></div><div class="gauge">' +
      s.phase +
      "　" +
      s.gauge +
      " " +
      gauge +
      "</div>"
    );
  }
  input(v: string, a: Unit, key: Key) {
    const [, kind, num] = v.split("/"),
      c = this.plan;
    if (kind === "step") {
      const moves = [
        undefined,
        ...[a.slot - 1, a.slot + 1].filter((x) => x >= 0 && x < 5),
      ];
      c.step = moves[(moves.indexOf(c.step) + 1) % moves.length];
    }
    if (kind === "slot") c.slot = c.slot === 4 ? undefined : (c.slot ?? -1) + 1;
    if (kind === "direction") c.direction = c.direction === 1 ? -1 : 1;
    if (kind === "option") c.option = !(c.option ?? a.name + key === "城礫E");
    if (kind === "structure") c.structure = +num || undefined;
    if (kind === "picks") c.picks = [];
  }
}
