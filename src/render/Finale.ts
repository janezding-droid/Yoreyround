import { Ink, V, offset as at, polar, tau } from "./Ink";
import type { Vector3 } from "three";
import { ease } from "./Performance";
export function finale(
  g: Ink,
  name: string,
  o: Vector3,
  p: Vector3,
  t: number,
  beats: number[],
  marks: Vector3[],
  gap: number,
) {
  const a = g.gold,
    b = g.color,
    mid = at(p, 0, 1),
    k = ease((t - 0.4) / 0.36),
    rise = Math.sin(Math.PI * k),
    side = Math.sign(p.x - o.x) || 1;
  const each = (n: number, fn: (i: number, r: number) => void) => {
    for (let i = 0; i < n; i++) fn(i, (i * tau) / n);
  };
  const gates = (n: number, r: number, h: number) =>
    each(n, (i, u) => {
      const q = polar(p, r, u + t * 0.4);
      g.shard(at(q, 0, h / 2), 0.08, h / 2, 0, i % 2 ? a : b);
      g.line(at(q, 0, h), polar(p, r, u + tau / n + t * 0.4, h), 0.06);
    });
  const wave = (i: number) => ease((t - beats[i] + 0.125) / 0.22);
  switch (name) {
    case "右鋭":
      beats.forEach((v, i) => {
        const f = (t - v + 0.065) / 0.2;
        g.cut(
          mid,
          [-0.65, 0.52, -0.32, 0.88, 1.51][i],
          i === 4 ? 3 : 1.85,
          f,
          i % 2 ? a : b,
        );
        if (i === 4) g.cut(mid, 1.49, 2.7, f, a);
      });
      break;
    case "炳漢":
      each(6, (i, u) =>
        g.stroke(
          (x) =>
            polar(
              o,
              (0.6 + 2 * k) * (1 - x * 0.58),
              u + x * 4 + t * 14,
              0.12 + x * 2.7,
            ),
          0.38,
          i % 2 ? a : b,
        ),
      );
      g.ring(o, 2 * k, 0.26, b);
      break;
    case "虹胤":
      beats.forEach((_, j) =>
        each(9, (i, u) => {
          const q = at(p, 0, 0, (i - 4) * 0.72),
            f = wave(j);
          g.shard(
            at(q, 0, 0.65, -0.3 * Math.cos(u)),
            0.104,
            2 * Math.sin(f * Math.PI),
            0.22 * side,
            j ? a : b,
          );
          g.ring(q, 0.75 * f, 0.14, j ? a : b, 12);
        }),
      );
      break;
    case "貫成":
      beats.forEach((_, j) => {
        const f = wave(j);
        if (f === 0 || f === 1) return;
        const x = o.clone().lerp(p, 1.38 * f);
        each(5, (i) => {
          const q = at(x, 0, 0.83 + 0.18 * Math.sin(f * 7), i - 2);
          g.shard(q, 0.048, 1.2, 1.46);
          g.line(q, at(q, -side * 3, 0.47), 0.37, b);
          g.shard(at(q, -side, 0.36), 0.22, 0.64, -side * 0.32, b);
        });
      });
      break;
    case "鴻罡": {
      const stars = [
        [-2, 1.6],
        [-1.26, 1.26],
        [-0.65, 1.32],
        [0, 0.89],
        [0.95, 1.2],
        [1.46, 0.25],
        [0.33, 0.04],
      ].map(([x, y]) => at(mid, x, y));
      stars.forEach((q, i) => {
        if (i <= k * 7) {
          g.shard(q, 0.115, 0.29);
          g.shard(q, 0.068, 0.31, 1.57);
          if (i) g.line(stars[i - 1], q);
        }
      });
      marks.forEach((q, i) => g.ring(q, 0.53, 0.075, i % 2 ? a : b, 7, t + i));
      break;
    }
    case "鑫鎧":
      each(4, (i, u) => {
        const q = polar(
          p,
          1.66,
          u + 0.5,
          3 * (1 - ease((t - 0.42 - i * 0.034) / 0.16)),
        );
        g.shard(at(q, 0, 1.45), 0.22, 1.65);
        g.shard(at(q, 0, 2.39), 0.11, 0.64, 1.57, b);
        g.ring(q, 0.9 * k, 0.13, a, 6);
      });
      break;
    case "城礫":
      each(35, (i, u) => {
        const q = polar(p, 0.3 + (i % 5) * 0.62, u * 9);
        g.shard(
          q,
          0.068,
          (1.2 + (i % 4) * 0.34) * ease((t - 0.43 - (i % 5) * 0.037) / 0.11),
          Math.sin(u) * 0.28,
          i % 3 ? a : b,
        );
      });
      break;
    case "峻欽":
      each(3, (i) => {
        g.ring(p, (i + 1) * k, 0.19, a, 6);
        each(6, (_, u) =>
          g.shard(polar(p, (i + 1) * k, u), 0.11, (3 - i) * rise, 0, b),
        );
      });
      break;
    case "勁樺": {
      const q = at(o.clone().lerp(p, k), 0, 0.72 + rise * 2.4),
        u = k * tau * 1.5;
      g.shard(q, 0.075, 1.36, u);
      g.cut(at(q, -Math.sin(u), Math.cos(u)), u, 1, 0.5);
      g.ring(p, 2 * k * k, 0.24, b, 8);
      break;
    }
    case "哨騎":
      each(5, (i) => {
        const q = at(o, 0, 0, (i - 2) * 1.1);
        g.shard(q, 0.045, 2.7 * k);
        g.stroke(
          (x) =>
            at(q, -side * x * 1.4, k * 2.5 + 0.12 * Math.sin(x * 6 + t * 21)),
          0.52,
          b,
        );
        g.line(q, at(q, side * k * 4, 0.1), 0.17);
      });
      break;
    case "釋弘":
      each(7, (i, u) =>
        g.stroke(
          (x) =>
            polar(
              mid,
              0.15 + (1 - x) * (3.5 - 3 * k),
              u + t * 9 + x * 5,
              (1 - x) * Math.sin(u),
            ),
          0.26,
          i % 2 ? a : b,
        ),
      );
      g.shard(mid, 0.41 * rise, 0.41 * rise, 0, b);
      break;
    case "官儀":
      g.ring(p, 2.52 * k, 0.12, a, 8, t);
      g.ring(p, 2.9 * k, 0.06);
      each(8, (i, u) =>
        each(3, (j) => {
          const q = u + t,
            r = (1.55 + j * 0.23) * k;
          for (const d of [-1, 1])
            g.line(
              polar(p, r, q + d * ((i >> j) & 1 ? 0.055 : 0), 0.1),
              polar(p, r, q + d * 0.25, 0.1),
              0.13,
            );
        }),
      );
      break;
    case "硯帛":
      each(8, (i) =>
        g.stroke(
          (x) =>
            at(
              o.clone().lerp(p, 1.24 * k),
              Math.sin(x * 4 + i) * 0.42,
              1.1 + x * Math.sin(4 * x + t * 7 + i * 0.14),
              6 * x - 3 + i * 0.13,
            ),
          0.3,
          i % 2 ? a : b,
          30,
          new V(1, 0, 0),
        ),
      );
      break;
    case "辛符":
      each(9, (i, u) => {
        const q = polar(p, 2.35, u - t, 1.18 + 0.4 * Math.sin(u + t * 6));
        g.shard(q, 0.119, 0.67, u * 0.14, b);
        g.cut(q, -0.8, 0.48, 0.5);
        g.cut(q, 1.55, 0.76, 0.5);
      });
      break;
    case "鼎渝":
      for (const d of [-1, 1])
        g.stroke(
          (x) =>
            polar(o, 1.16 + 0.66 * x, d * (t * 12 + x * 4), 0.35 + x * 1.7),
          0.26,
          d > 0 ? a : b,
        );
      break;
    case "雁序":
      each(21, (i, u) => {
        const q = polar(
          p,
          3.4 * (1 - k) + (i % 4) * 0.46,
          u + k,
          4 - 3 * k + 0.42 * Math.cos(u),
        );
        for (const d of [-1, 1])
          g.line(q, at(q, d * 0.42, Math.sin(u + t * 24) * 0.38, 0.25), 0.14);
      });
      break;
    case "楷輒":
      each(11, (i, u) => {
        const q = polar(o.clone().lerp(p, 1.42 * k), 0.78, u, 1);
        g.shard(q, 0.03, 1.2, 1.57);
        g.line(q, at(q, -side * 3, Math.sin(u)), 0.14, b);
      });
      break;
    case "勇志":
      each(3, (i) => {
        const q = at(o.clone().lerp(p, k), 0, 0.88 + rise, (i - 1) * 1.54);
        for (const d of [-1, 1]) {
          g.line(q, at(q, d * 0.5, 0.65), 0.21);
          g.line(at(q, d * 0.28, 0.32), at(q, d * 0.54, 1.06), 0.16);
          g.shard(at(q, d * 0.18, 0.28), 0.04, 0.13, d * 1.17);
          g.line(q, at(q, -side * 2, 1, d * 0.67), 0.21, b);
        }
      });
      break;
    case "裳婷":
      each(3, (i, u) => {
        const q = polar(o, 1.73 * k, u + t, 1);
        g.cut(q, u, 1.28, 0.5);
        g.ring(at(q, 0, -0.94), 0.64, 0.09, b, 5);
      });
      break;
    case "哨虞":
      beats.forEach((_, j) =>
        each(15, (i, u) => {
          const f = wave(j);
          if (f > 0 && f < 1)
            g.shard(
              polar(
                marks[j] || p,
                ((j ? 1 : 2.2) * (i % 5)) / 5,
                u,
                (1 - f) * 5,
              ),
              0.034,
              0.84,
              -side * 0.24,
            );
        }),
      );
      break;
    case "雨槐":
      g.ring(o, 2.54, 0.12);
      g.ring(o, 2.36, 0.05);
      each(60, (i, u) =>
        g.line(polar(o, i % 5 ? 2.2 : 1.87, u), polar(o, 2.4, u), 0.06),
      );
      for (const d of [1, 2]) g.line(o, polar(o, 2.14 / d, 7 * k * d), 0.15);
      break;
    case "盟煦":
      each(16, (_, u) =>
        g.shard(polar(p, 0.78, u + t * 2, 3.1), 0.053, 0.42, u + 1.57),
      );
      g.ring(at(p, 0, 3.1), 0.76, 0.13);
      g.ring(p, 0.9 - 0.54 * k, 0.08);
      break;
    case "茈菘":
      each(10, (i, u) =>
        g.stroke(
          (x) => polar(p, 2.34 - x * k, u + 3 * x * k, x * 2.28 * k),
          0.148,
          i % 2 ? a : b,
        ),
      );
      break;
    case "彙靈":
      each(3, (_, u) =>
        g.stroke(
          (x) =>
            polar(
              o.clone().lerp(p, x),
              0.26,
              u + x * 12 - t * 14,
              0.6 + Math.sin(x * 3.14),
            ),
          0.09,
        ),
      );
      each(12, (i, u) =>
        g.shard(
          polar(p, 0.66, u + t, ((i / 12 + t * 2) % 1) * 2.6),
          0.053,
          0.21,
        ),
      );
      break;
    case "緻璞":
      each(18, (i, u) =>
        g.shard(
          polar(o, 2 * k, u + t, 0.85 + 0.5 * Math.cos(4 * u)),
          0.13,
          0.54,
          -u,
          i % 3 ? a : b,
        ),
      );
      g.ring(o, 2 * k, 0.12, a, 6);
      break;
    case "衛亭":
      beats.slice(0, -1).forEach((_, i) => {
        const f = wave(i);
        if (f > 0 && f < 1)
          g.shard(
            at(o.clone().lerp(marks[i] || p, f), 0, 1, 0.2 * Math.sin(i)),
            0.07,
            1.4,
            1.57,
          );
      });
      if (t > 0.76) g.ring(p, 2 * ease((t - 0.76) / 0.15), 0.29);
      break;
    case "郡埕":
      each(15, (i) => {
        if (Math.floor(i / 3) !== gap)
          g.shard(
            at(o.clone().lerp(p, k), 0, 0.86, (i - 7) * 0.46),
            0.068,
            1.31,
            side * (1 - k) * 1.54,
          );
      });
      break;
    case "陰嚎":
      each(10, (i) =>
        g.ring(
          at(p, 0, 2.92 - i * 0.19),
          (0.44 + 0.008 * i * i) * k,
          0.086,
          i % 3 ? b : a,
        ),
      );
      g.shard(mid, 0.18, 0.44, 0.44 * Math.sin(13 * t));
      g.ring(p, 3 * (1 - k), 0.12);
      break;
    case "鷹橡":
      each(20, (i, u) => {
        if (Math.floor(i / 4) === gap) return;
        for (const d of [-1, 1])
          g.line(
            polar(p, 3 - k, u),
            polar(p, 2.74 - k, u + 0.63 * d, 1.65),
            0.075,
          );
      });
      break;
    case "崇役":
      gates(12, 2.52, 2.75 * k);
      g.ring(p, 2.56, 0.22, b, 12, t * 0.4);
      g.ring(p, 2.31, 0.055);
      break;
  }
}
