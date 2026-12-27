export const factions = ["鋒刃", "鉄壁", "駭脈", "疾影", "霓生", "裁律"];
export const synergies = [
  [0.2, 0.45],
  [0.12, 0.25],
  [0.15, 0.35],
  [10, 22],
  [0.18, 0.35],
  [0.3, 0.6],
];
export const bonus = (names: string[]) =>
  factions.map((f, i) => {
    const n = names.filter((x) => x === f).length;
    return n >= 2 ? synergies[i][+(n >= 4)] : 0;
  });
