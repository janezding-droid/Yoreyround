import type { BattleEngine } from "../engine/BattleEngine";
import type { Unit, Key, Target } from "../types";
export function blocked(b: BattleEngine, a: Unit, k: Key) {
  if (b.can(a, k)) return "";
  if (!a.hp) return "已陣亡";
  if (a.v.牽魂) return "引導中";
  if (a.s.偵察) return "偵察中";
  for (const s of ["暈眩", "定身", "沉默"])
    if (a.s[s] && !(k === "A" && s === "沉默")) return s;
  if (k === "A") return "舉盾中";
  if (b.cm.field?.name === "八卦" && b.cm.field.owner.side !== a.side)
    return "八卦禁技";
  if (a.s.封印 && k !== "Q") return "已封印";
  if (k === "R") {
    if (a.v.已復) return "已復活過";
    if (a.energy < 100) return "能量 " + Math.floor(a.energy) + "/100";
    return "附近無魂火";
  }
  if (a.v[k]) return "冷卻 " + a.v[k] + " 回合";
  return a.name === "虹胤" ? "先立烽火台" : "先插矛";
}
export function cycle(list: Target[], id: number, step: number) {
  const i = list.findIndex((x) => x.id === id);
  return list[(i + step + list.length) % list.length];
}
export function targetMode(a: Unit, k: Key) {
  const code = a.name + k;
  if (
    [
      "炳漢R",
      "貫成Q",
      "鑫鎧Q",
      "峻欽E",
      "辛符E",
      "鼎渝Q",
      "鼎渝R",
      "楷輒E",
      "裳婷Q",
      "裳婷R",
      "勇志R",
    ].includes(code)
  )
    return "自身";
  if (code === "哨騎R") return "我方全體";
  if (["雨槐R", "緻璞R", "雨槐Q"].includes(code)) return "附近隊友";
  if (["辛符R", "盟煦Q"].includes(code)) return "可見敵人";
  if (
    "炳漢Q 虹胤R 貫成R 鑫鎧R 城礫R 釋弘R 官儀R 硯帛R 辛符R 勇志E 雨槐E 盟煦Q 茈菘R 郡埕E 陰嚎R"
      .split(" ")
      .includes(code)
  )
    return "敵方全體";
  if (code === "盟煦R") return "最近敵人";
  return "";
}
export const guide = `<h3>操作指南</h3>
<p>① 看下方金色人名，輪到你時先選招式。普攻預設選好，能回復能量。</p>
<p>② 點戰場人物或兩側亮起的名牌選目標。攻擊選敵方，支援選我方。金框標示目前選擇。普攻也能拆除構造物。</p>
<p>③ 看清招式和目標，按「施放」才會執行。選錯可重選或按「取消」。</p>
<h3>插隊與站位</h3>
<p>能量滿 100 時點亮下方隊友。演出中點選會先預約，再點一次取消。演出結束後可選目標，按施放才消耗能量。</p>
<p>「戰術」可設定出招前移動、落點、方向或連段。第 1 槽在遠端，第 5 槽在近端。相差一槽就是相鄰。上方順序由左至右，數字越小越快行動。</p>
<h3>鍵盤快捷鍵</h3>
<p>A 普攻　Q／E 技能　R 當前角色終結技<br>1–5 選槽位，同槽再按可輪選　方向鍵切換目標<br>Shift ＋ 1–5 按編隊順序插隊　T 戰術<br>空白鍵／Enter 施放　Esc 返回　H 說明　F3 檢視</p>`;
