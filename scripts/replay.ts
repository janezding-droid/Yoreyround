import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { BattleEngine } from "../src/engine/BattleEngine";
import type { ReplayLog } from "../src/types";
const log: ReplayLog = JSON.parse(readFileSync(process.argv[2], "utf8"));
const b = BattleEngine.replay(log);
if (!isDeepStrictEqual(log.events, b.log.events)) throw Error("事件序列不一致");
console.log(
  "驗證通過",
  b.log.commands.length,
  "道指令",
  b.log.events.length,
  "項事件",
);
