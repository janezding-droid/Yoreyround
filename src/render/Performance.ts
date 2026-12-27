import * as T from "three";
import type { Rig } from "../assets/RigValidator";
import type { Cue } from "./Score";
export const ease = (x: number) => T.MathUtils.smoothstep(x, 0, 1);
const rad = Math.PI / 180;
// Sample the supplied clip, then rotate the shoulder girdle as a unit.
// Hand, grip, muzzle and blade remain in their original hierarchy.
export function perform(r: Rig, c: Cue) {
  const key = { A: "attack", Q: "skill_q", E: "skill_e", R: "ult_cast" }[c.key];
  r.play(key);
  const clip = r.actions.get(key),
    rest = r.model.position.clone(),
    orientation = r.model.quaternion.clone();
  if (clip) clip.paused = true;
  const saved = new Map<T.Object3D, T.Quaternion>();
  function reset() {
    for (const [bone, q] of saved) bone.quaternion.copy(q);
    saved.clear();
    r.model.position.copy(rest);
    r.model.quaternion.copy(orientation);
  }
  function bend(name: string, x: number, y: number, z: number) {
    const bone = r.model.getObjectByName(name);
    if (!bone?.parent) return;
    saved.set(bone, bone.quaternion.clone());
    const basis = bone.parent
      .getWorldQuaternion(new T.Quaternion())
      .invert()
      .multiply(r.root.quaternion);
    const q = new T.Quaternion().setFromEuler(
      new T.Euler(x * rad, y * rad, z * rad),
    );
    bone.quaternion.premultiply(
      basis.clone().multiply(q).multiply(basis.invert()),
    );
  }
  return {
    reset,
    sample(t: number) {
      const { shot: s, first: f, turn, ult, motif } = c;
      const wind = ease(t / (f * 0.7)),
        release = ease((t - f * 0.72) / (f * 0.28)),
        settle = ease((t - 0.81) / 0.19);
      const pull = wind - release,
        push = release - settle,
        accent = c.beats.reduce(
          (n, k) => Math.max(n, Math.max(0, 1 - Math.abs(t - k) * 22)),
          0,
        );
      if (clip) {
        clip.time =
          clip.getClip().duration *
          (0.32 * wind +
            0.23 * release +
            0.28 * ease((t - f) / (0.86 - f)) +
            0.17 * settle);
        r.mixer.update(0);
      }
      bend(
        "spine_02",
        (ult ? s[1] : -turn * 0.17) * pull + push * 6 - accent * 3,
        turn * (pull - 0.42 * push),
        pull * (ult ? s[2] : turn * 0.23),
      );
      bend("neck_01", -3 * push, -turn * pull * 0.52, 0);
      if (ult && s[3]) bend("upperarm_l", -pull * 6, 0, pull * s[3] * 0.64);
      if (/躍擊|連踏|背刺|換影|裳婷|勁樺|雁序/.test(motif))
        r.model.position.y +=
          Math.sin(Math.PI * ease((t - 0.13) / (f - 0.13))) *
          (/躍擊|勁樺/.test(motif) ? 0.89 : 0.34);
      if (/炳漢|滑斬|火環|羽幕|綾幕/.test(motif))
        bend("Root", 0, 360 * ease((t - 0.23) / 0.52), 0);
    },
    end() {
      reset();
      if (clip) clip.paused = false;
      r.play("idle");
    },
  };
}

// Move only the visual rig, never the slot or the floor marker.
export function approach(r: Rig, c: Cue, t: number, goal: T.Vector3) {
  const m = c.motif;
  if (
    !/^(斜斬|重砸|戟掃|撞槌|拳罡|盾推|斧劈|馬刀|戟刺|雙刃|騎槍|逆刃|玉錘|矛刺|杖擊|躍擊|連衝|連踏|山崩|盾牆|潮刺|滑斬|突襲|背刺|右鋭)$/.test(
      m,
    )
  )
    return;
  const run = goal.clone().sub(r.root.position);
  run.y = 0;
  const length = run.length();
  if (length < 1.4) return;
  const f = c.first,
    k = ease((t - (c.ult ? 0.38 : f * 0.31)) / (c.ult ? f - 0.38 : f * 0.69)),
    back = ease((t - Math.max(0.68, c.beats.at(-1)!)) / 0.18);
  const stride = k - back;
  const jump = Math.sin(Math.PI * stride);
  const dir = run.normalize(),
    reach = /拳罡|逆刃|背刺/.test(m)
      ? 0.78
      : /矛刺|戟掃|騎槍|潮刺/.test(m)
        ? 1.52
        : 1.09;
  const delta = dir.clone().multiplyScalar((length - reach) * stride);
  delta.y = jump * (m === "躍擊" ? 0.2 : 0.3);
  if (/滑斬|連踏|背刺/.test(m)) delta.z += 0.46 * jump;
  const shadow = r.root.getObjectByName("影");
  delta.applyQuaternion(r.root.quaternion.clone().invert());
  if (shadow) shadow.position.set(delta.x, 0.016, delta.z);
  const heading = dir.applyQuaternion(r.root.quaternion.clone().invert());
  r.model.rotateY(Math.atan2(heading.x, heading.z) * stride);
  r.model.position.add(delta);
}
