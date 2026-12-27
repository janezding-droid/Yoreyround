import { Ink, offset, polar, tau } from "./Ink";
import type { Vector3 } from "three";
import { ease } from "./Performance";
// The weapon leads the charge. Its silhouette stays clear of the central crest.
export function crest(
  g: Ink,
  name: string,
  o: Vector3,
  tip: Vector3,
  t: number,
) {
  const charge = ease(t / 0.3),
    c = g.color,
    a = g.gold;
  if (/右鋭|鼎渝|裳婷|楷輒|郡埕/.test(name)) {
    const n = (
      { 右鋭: 5, 鼎渝: 2, 裳婷: 3, 楷輒: 7, 郡埕: 9 } as Record<string, number>
    )[name];
    for (let i = 0; i < n; i++) {
      const d = i - (n - 1) * 0.5,
        rot = d * 0.33;
      const q = polar(o, 1.06, rot + t * 3 + Math.PI, 1.12 + 0.1 * Math.abs(d));
      g.shard(
        q,
        0.037,
        charge * (0.63 - Math.abs(d) * 0.057),
        -rot,
        i % 2 ? a : c,
      );
    }
  } else if (/釋弘|盟煦|雨槐|陰嚎|官儀|辛符/.test(name)) {
    const n =
      name === "官儀" ? 8 : name === "雨槐" ? 12 : name === "陰嚎" ? 3 : 6;
    for (let i = 0; i < n; i++) {
      const u = (i * tau) / n + t * 3,
        q = polar(o, 1.13, u, 0.24 + charge * 0.81);
      g.shard(q, 0.036, 0.19, -u, c);
      g.line(q, polar(o, 1.13, u + tau / n, 0.24 + charge * 0.81), 0.026);
    }
    g.ring(tip, 0.28 * charge, 0.034, a, n, t * 6);
  } else if (/哨虞|鷹橡|衛亭|雁序/.test(name)) {
    for (let i = 0; i < 7; i++) {
      const q = polar(
        tip,
        0.54 * (1.1 - charge),
        (tau * i) / 7 + t * 5,
        0.17 * Math.sin(i),
      );
      g.line(q, offset(q, Math.sign(o.x) * 0.54, 0.12), 0.036, i % 2 ? a : c);
    }
  } else {
    const count = /鴻罡/.test(name) ? 7 : /鑫鎧/.test(name) ? 4 : 3;
    for (let i = 0; i < count; i++)
      g.stroke(
        (x) =>
          polar(
            o,
            0.95 + 0.18 * x,
            t * 6 + (tau * i) / count + x * 1.36,
            x * charge * 1.53,
          ),
        0.046,
        i % 2 ? a : c,
      );
  }
}
