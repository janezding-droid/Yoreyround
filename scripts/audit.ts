import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { agents } from "../src/data/agents";
import { factions } from "../src/data/synergies";
interface Row {
  g: number;
  w: number;
  r: number;
  turn: number;
  d: number;
  h: number;
}
interface Sample {
  start: number;
  count: number;
  draws: number;
  rev: number;
  turns: number;
  rows: Record<string, Row>;
}
const baseline: Sample = JSON.parse(
  readFileSync("scripts/previous.json", "utf8"),
);
function measure(count: number, start: number): Sample {
  return JSON.parse(
    execFileSync(
      process.execPath,
      ["--import", "tsx", "scripts/measure.ts", String(count), String(start)],
      { encoding: "utf8" },
    ),
  );
}
const paired = measure(baseline.count, baseline.start);
const check = measure(30000, 950013);
const rates = (s: Sample, n: string) => (100 * s.rows[n].w) / s.rows[n].g;
const pct = (x: number) => x.toFixed(2) + "%";
const names = agents
  .map((a) => a.name)
  .sort((a, b) => rates(check, b) - rates(check, a));
const outside = names.filter((n) => Math.abs(rates(check, n) - 50) > 3);
const stats = (s: Sample) =>
  [s.start, s.count, s.draws, (s.turns / s.count).toFixed(2), s.rev].join("|");
const table = [
  "# 終焉星軌・平衡驗收",
  "前後對照使用相同陣容、站位與戰鬥種子。另用獨立抽隊與戰鬥種子驗收，目標為所有角色勝率落在 47% 至 53%。每場抽十人不重複，平手列入分母。",
  "舊版為 [2bfb454](https://github.com/janezding-droid/Yoreyround/tree/2bfb454de2e884bdba2724c46907baf11941452f)。戰鬥種子從抽隊種子開始逐場加一。以 npm run audit 重現新版兩組結果，舊版原始統計在 scripts/previous.json。",
  "|版本|起始種子|場數|平手|平均回合|成功復活|\n|---|---:|---:|---:|---:|---:|\n|舊版|" +
    stats(baseline) +
    "|\n|調整後|" +
    stats(paired) +
    "|\n|獨立驗收|" +
    stats(check) +
    "|",
  "## 特務勝率",
  outside.length
    ? "超出範圍的角色為" + outside.join("、")
    : "30 位特務全部通過。",
  "|角色|舊版|同組新版|獨立驗收|驗收出賽|\n|---|---:|---:|---:|---:|\n" +
    names
      .map(
        (n) =>
          "|" +
          [
            n,
            ...[baseline, paired, check].map((s) => pct(rates(s, n))),
            check.rows[n].g,
          ].join("|") +
          "|",
      )
      .join("\n"),
  "## 派系勝率",
  "獨立驗收按上場人次加權。",
  "|派系|勝率|\n|---|---:|\n" +
    factions
      .map((f) => {
        const rows = agents
          .filter((a) => a.faction === f)
          .map((a) => check.rows[a.name]);
        return (
          "|" +
          f +
          "|" +
          pct(
            (100 * rows.reduce((s, x) => s + x.w, 0)) /
              rows.reduce((s, x) => s + x.g, 0),
          ) +
          "|"
        );
      })
      .join("\n"),
].join("\n\n");
writeFileSync("BalanceAudit.md", table + "\n");
console.log(table);
if (outside.length) process.exitCode = 1;
