import { agents } from "../src/data/agents";
import { SeededRNG } from "../src/engine/SeededRNG";
import { BattleEngine } from "../src/engine/BattleEngine";
import { decide } from "../src/engine/AIController";
const [count = 6000, start = 90127] = process.argv.slice(2).map(Number);
const rng = new SeededRNG(start);
const rows = Object.fromEntries(
  agents.map((x) => [x.name, { g: 0, w: 0, r: 0, d: 0, h: 0, turn: 0 }]),
);
let draws = 0,
  turns = 0,
  rev = 0;
for (let i = 0; i < count; i++) {
  const pool = agents.map((x) => x.name);
  const b = new BattleEngine(
    Array.from(
      { length: 10 },
      () => pool.splice(Math.floor(rng.next() * pool.length), 1)[0],
    ),
    start + i,
  );
  while (b.prepare()) {
    if (b.log.commands.length > 900) throw Error("指令上限");
    b.play(decide(b));
  }
  if (b.winner === 2) draws++;
  turns += b.turn;
  rev += b.log.events.filter((x) => x.kind === "復活").length;
  for (const u of b.units) {
    const s = rows[u.name];
    s.g++;
    s.w += +(b.winner === u.side);
    s.d += u.damage;
    s.h += u.heal;
  }
  for (const c of b.log.commands) {
    const s = rows[b.units[c.actor].name];
    if (c.key === "R") s.r++;
    else s.turn++;
  }
}
console.log(JSON.stringify({ count, start, draws, rev, turns, rows }));
