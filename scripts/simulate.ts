import { agents } from "../src/data/agents";
import { factions } from "../src/data/synergies";
import { BattleEngine } from "../src/engine/BattleEngine";
import { SeededRNG } from "../src/engine/SeededRNG";
import { decide } from "../src/engine/AIController";
import { writeFileSync } from "node:fs";
const rng = new SeededRNG(1663);
const stats = Object.fromEntries(
  [...agents.map((x) => x.name), ...factions].map((n) => [
    n,
    { n, w: 0, g: 0, d: 0, h: 0, t: 0 },
  ]),
);
let verified = 0,
  errors = 0,
  locks = 0,
  turns = 0;
const draws: number[] = [];
for (let seed = 1; seed <= 500; seed++) {
  try {
    const pool = agents.map((x) => x.name);
    const b = new BattleEngine(
      Array.from(
        { length: 10 },
        () => pool.splice(Math.floor(rng.next() * pool.length), 1)[0],
      ),
      seed,
    );
    while (b.prepare()) {
      if (b.log.commands.length > 900) {
        locks++;
        throw Error("指令上限");
      }
      b.play(decide(b));
    }
    if (b.winner === 2) {
      draws.push(seed);
      console.warn("八十回合平手", seed);
    }
    const copy = BattleEngine.replay(b.log);
    if (
      copy.winner !== b.winner ||
      JSON.stringify(copy.log) !== JSON.stringify(b.log) ||
      JSON.stringify(copy.units) !== JSON.stringify(b.units)
    )
      throw Error("重播差異");
    verified++;
    turns += b.turn;
    for (const u of b.units)
      for (const key of [u.name, u.a.faction]) {
        const s = stats[key];
        s.g++;
        s.w += +(u.side === b.winner);
        s.d += u.damage;
        s.h += u.heal;
        s.t += u.taken;
      }
  } catch (e) {
    errors++;
    console.error(seed, e);
  }
}
const table = (names: string[]) =>
  [
    "|名稱|出賽|勝率|平均傷害|平均治療|平均承傷|",
    "|---|---:|---:|---:|---:|---:|",
    ...names
      .map((n) => stats[n])
      .sort((a, b) => b.w / b.g - a.w / a.g)
      .map(
        (s) =>
          "|" +
          [
            s.n,
            s.g,
            ((100 * s.w) / s.g).toFixed(1) + "%",
            ...[s.d, s.h, s.t].map((n) => Math.round(n / s.g)),
          ].join("|") +
          "|",
      ),
  ].join("\n");
const md = [
  "# 終焉星軌 ・ 五百場演練",
  "抽隊種子 1663，戰鬥種子 1 至 500。每場十人不重複，派系按上場人次統計，平手計入分母。",
  "異常 " +
    errors +
    " 場，死鎖 " +
    locks +
    " 場，平手 " +
    draws.length +
    " 場。平均 " +
    (turns / 500).toFixed(2) +
    " 個角色回合。",
  "重播逐事件、角色終態與勝負一致　" + verified + " / 500",
  "## 特務",
  table(agents.map((x) => x.name)),
  "## 派系",
  table(factions),
  "平手種子　" + (draws.join("、") || "無"),
].join("\n\n");
console.log(md);
writeFileSync("Balance.md", md);
if (errors) process.exitCode = 1;
