import { crest } from "./Crest";
import { Ink, V, offset as at, polar, tau } from "./Ink";
import { ease } from "./Performance";
import type { Vector3 } from "three";
import type { Cue } from "./Score";
import { finale } from "./Finale";
const self =
  /^(蓄馬|劍陣|固守|舉盾|逆流|換影|墨幕|羽幕|潛行|戰吼|綾幕|王旗|衝號|炳漢|哨騎|鼎渝|勇志|裳婷|雨槐|緻璞)$/;
export function aimAtCaster(m: string) {
  return self.test(m);
}
export function draw(
  g: Ink,
  c: Cue,
  t: number,
  o: Vector3,
  p: Vector3,
  tip: Vector3,
  marks: Vector3[],
  gap: number,
) {
  const { motif: m, first, beats } = c,
    a = g.gold,
    b = g.color;
  g.begin();
  const glow = Math.sin(Math.PI * ease(t / first));
  g.shard(tip, 0.032 * glow, 0.19 * glow, t * 8);
  if (c.ult) {
    for (let i = 0; i < 12; i++)
      g.shard(
        polar(
          o,
          1.25 - 0.5 * glow,
          (i * tau) / 12 + t * 2,
          ((i / 12 + t * 2) % 1) * 2.25,
        ),
        0.011,
        0.067,
        t * 0.2,
      );
    if (t < 0.405) {
      crest(g, m, o, tip, t);
      for (let i = 0; i < 3; i++)
        g.ring(
          at(o, 0, 0.04 + 0.07 * i),
          (0.8 + 0.25 * i) * ease(t / 0.24),
          0.07,
          i % 2 ? a : b,
          8,
          t * (i + 1),
        );
    } else finale(g, m, o, p, t, beats, marks, gap);
  } else
    beats.forEach((v, j) => {
      const u = (t - v + 0.25) / 0.25,
        k = ease(u),
        pulse = ease((u - 0.9) / 0.94);
      if (u <= 0 || pulse >= 1) return;
      const dest = marks[j] || p,
        q = at(dest, 0, 0.91),
        from = j && marks[j - 1] ? at(marks[j - 1], 0, 1) : tip;
      const x = from.clone().lerp(q, k),
        angle = c.turn * 0.024;
      const fan = (n: number, fn: (i: number, r: number) => void) => {
        for (let i = 0; i < n; i++) fn(i, (tau * i) / n);
      };
      const arc = (r: number, d = angle) =>
        g.cut(q, d, r, Math.min(1, (u - 0.48) * 0.86));
      switch (m) {
        case "斜斬":
        case "馬刀":
        case "逆刃":
        case "斧劈":
        case "杖擊":
        case "雙刃":
        case "戟掃":
        case "滑斬":
        case "背刺":
        case "連踏":
        case "十字鞭":
        case "浪刃":
          arc(/戟掃|浪刃|十字鞭/.test(m) ? 2.1 : 1.26, j % 2 ? -angle : angle);
          if (/雙刃|十字鞭|背刺/.test(m)) arc(1.12, angle + 1.57);
          if (m === "浪刃") g.ring(dest, 2 * pulse, 0.23);
          if (m === "連踏" || m === "背刺") g.line(from, x, 0.21, b);
          break;
        case "飛環":
        case "聖輪":
        case "火環":
          g.ring(x, 0.52 + j * 0.1, 0.14, a, 16, t * 15);
          fan(6, (_, r) =>
            g.shard(polar(x, 0.5, r + t * 14), 0.056, 0.22, r + t * 14, b),
          );
          if (m === "火環") g.ring(dest, k * 2.6, 0.3, b);
          break;
        case "鐘震":
        case "低鳴":
        case "三響":
        case "鐘槌":
        case "衝號":
        case "戰吼":
        case "固守":
        case "聖域":
          fan(m === "三響" ? 1 : 3, (i) =>
            g.ring(
              at(dest, 0, 0.18 + i * 0.31),
              (0.34 + i * 0.2 + k + pulse) *
                (/聖域|戰吼|衝號/.test(m) ? 1.48 : 1),
              0.14,
              i % 2 ? b : a,
            ),
          );
          break;
        case "玉片":
        case "日冕":
        case "蓄馬":
        case "劍陣":
        case "舉盾":
        case "逆流":
        case "墨幕":
        case "綾幕":
        case "羽幕":
        case "王旗":
        case "潛行":
        case "換影":
          fan(m === "劍陣" ? 4 : m === "逆流" ? 2 : 7, (_, r) =>
            g.shard(
              polar(dest, 0.74, r + k * angle, k * 0.95),
              m === "舉盾" ? 0.29 : 0.092,
              k * 0.78,
              angle * 0.3,
            ),
          );
          g.ring(dest, 0.94 * k, 0.09, b, 6, t * 3);
          break;
        case "飛石":
        case "重砸":
        case "玉錘":
        case "熔球":
        case "躍擊":
        case "山崩":
        case "地裂":
        case "岩刺":
        case "火浪":
          g.shard(at(x, 0, Math.sin(k * Math.PI)), 0.31, 0.42, k * 6, b);
          fan(9, (i, r) =>
            g.shard(
              polar(dest, 0.29 + pulse * 1.16, r),
              0.12,
              Math.sin(pulse * Math.PI) * ((i % 3) * 0.48 + 0.4),
              Math.sin(r) * 0.55,
            ),
          );
          if (m === "地裂" || m === "火浪") g.line(o, dest, 0.34);
          break;
        case "天鎖":
        case "鏈錘":
        case "鏈擊":
        case "鎖魂":
        case "分魂":
        case "藤線":
        case "荊棘":
        case "藤刺":
          fan(18, (i, r) => {
            const y = from.clone().lerp(x, i / 18);
            g.ring(
              at(y, 0, 0.15 * Math.sin(r * 2 + t * 12)),
              0.137,
              0.044,
              i % 2 ? a : b,
              6,
            );
          });
          if (m === "荊棘" || m === "藤刺")
            fan(6, (_, r) => g.shard(polar(dest, 0.53, r), 0.051, k, 0.5, b));
          break;
        case "點烽":
        case "軍旗":
        case "符陣":
        case "墨漬":
        case "暗哨":
        case "藤種":
        case "琢玉":
        case "弩塔":
        case "藥桶":
        case "催命":
        case "獸夾":
        case "霸旗":
        case "獵網":
          g.ring(dest, 0.63 * k, 0.118, a, m === "符陣" ? 8 : 6, t * 4);
          fan(m.includes("旗") ? 3 : 8, (i, r) =>
            g.shard(
              polar(dest, 0.42, r + t * angle),
              0.055,
              k * (/旗|塔|烽|玉|催命/.test(m) ? 1.64 : 0.42),
              m === "獸夾" ? 0.8 : 0,
              i % 2 ? a : b,
            ),
          );
          if (m === "獵網")
            fan(9, (_, r) =>
              g.line(polar(dest, 0.74, r), polar(dest, 0.74, r + 2, 1.42)),
            );
          break;
        case "盾推":
        case "盾牆":
        case "掌風":
        case "拳罡":
        case "撞槌":
        case "突襲":
        case "連衝":
          fan(m === "拳罡" ? 1 : 4, (i, r) =>
            g.line(
              at(from, 0, Math.sin(r) * 0.38, i * 0.13),
              at(x, 0, Math.sin(r) * 0.38, i * 0.13),
              0.24,
            ),
          );
          g.ring(dest, 1.55 * pulse, 0.14, a, 6);
          break;
        case "回矛":
          fan(5, (i) =>
            g.line(
              at(q, 0, 0, i - 2),
              at(x.lerpVectors(q, from, k), 0, 0, (i - 2) * (1 - k)),
              0.16,
            ),
          );
          break;
        case "戟刺":
        case "潮刺":
        case "標槍":
        case "騎槍":
        case "矛刺":
        case "列矛":
        case "響箭":
        case "弩矢":
        case "獵箭":
        case "脈衝":
          g.line(from, x, m === "潮刺" ? 0.22 : 0.085);
          g.shard(x, 0.061, m.includes("箭") ? 0.39 : 0.86, 1.57);
          if (m === "脈衝" || m === "潮刺") g.ring(dest, pulse * 1.65, 0.09);
          break;
        case "符箭":
        case "墨點":
        case "飛羽":
        case "靈鷹":
        case "光彈":
        case "閃光":
        case "帥令":
          g.shard(x, 0.14, 0.34, angle);
          fan(m === "靈鷹" || m === "飛羽" ? 2 : 6, (_, r) =>
            g.line(x, polar(x, 0.71, r, 0.32 * Math.sin(t * 14)), 0.095),
          );
          if (m === "閃光") g.shard(x, 0.28, 2 * pulse);
          break;
        default:
          throw Error("缺少演出 " + m);
      }
    });
  g.finish(ease(t / 0.075) * (1 - ease((t - 0.81) / 0.19)));
}
