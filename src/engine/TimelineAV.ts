import type { ActionValue } from "../types";
export const base = (u: ActionValue) => 10000 / u.speed;
export function move(u: ActionValue, delta: number) {
  u.av = Math.max(0, Math.min(base(u) * 2, u.av + delta * base(u)));
}
export function advance(list: ActionValue[]) {
  const first = list.reduce((a, b) => (a.av <= b.av ? a : b));
  const dt = first.av;
  for (const u of list) u.av -= dt;
  return first;
}
