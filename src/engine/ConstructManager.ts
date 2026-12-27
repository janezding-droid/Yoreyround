import type { Unit, Construct } from "../types";
export class ConstructManager {
  items: Construct[] = [];
  serial = 10;
  field?: { name: string; owner: Unit; target: Unit; life: number };
  list(side: number, name?: string) {
    return this.items.filter(
      (x) => x.hp > 0 && x.side === side && (!name || x.name === name),
    );
  }
  add(owner: Unit, name: string, bonus: number, lane = owner.slot) {
    const side = owner.side,
      old = this.list(side, name),
      all = this.list(side);
    const limit = ["靈狼", "長矛", "炸藥桶", "烽火台", "幻身"].includes(name)
      ? 3
      : name === "弩塔"
        ? 2
        : 1;
    if (old.length >= limit) old[0].hp = 0;
    else if (all.length === 3) all[0].hp = 0;
    const slot = [0, 1, 2].find(
      (i) => !this.list(side).some((x) => x.slot === i),
    )!;
    const speed =
      (name === "弩塔" ? 116 : name === "靈狼" ? 128 : 95) * (bonus ? 1.15 : 1);
    const max = Math.round(
      (["岩牆", "玉屏"].includes(name) ? 340 : 190) * (1 + bonus),
    );
    const tags: Construct["tags"] = ["destructible"];
    if (["岩牆", "玉屏", "四劍掩體"].includes(name)) tags.push("blocking");
    if (["符陣", "捕獸夾", "暗哨"].includes(name)) tags.push("trap");
    const c: Construct = {
      tags,
      lane,
      id: this.serial++,
      owner,
      side,
      slot,
      name,
      hp: max,
      max,
      speed,
      av: 10000 / speed,
      life: name === "響哨箭" ? 2 : 4,
    };
    this.items = this.items.filter((x) => x.hp > 0);
    this.items.push(c);
    return c;
  }
}
