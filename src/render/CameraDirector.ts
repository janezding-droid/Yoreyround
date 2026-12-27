import * as T from "three";
import type { Rig } from "../assets/RigValidator";
import type { Cue } from "./Score";
import { ease } from "./Performance";
const V = T.Vector3;
export class CameraDirector {
  cam = new T.PerspectiveCamera(36, 1, 0.045, 100);
  look = new V();
  shake = 0;
  draft = true;
  shot?: { a: Rig; t: T.Vector3; c: Cue; time: number };
  get close() {
    return this.shot?.c.ult && this.shot.time < 0.405;
  }
  update(time: number, dt: number) {
    const c = this.cam,
      s = this.shot;
    const p = new V(
        0.35 * Math.sin(time * 0.3),
        7.15 + Math.sin(time) * 0.06,
        13.45,
      ).multiplyScalar(Math.max(1, 1.65 / c.aspect)),
      l = new V(0, 0.08, 0);
    let roll = 0;
    if (this.draft) {
      p.set(0, 1.36, 4.45);
      l.set(0, 1, 0);
    } else if (s) {
      const { a, t, c: q, time: u } = s,
        [, , , , start, end, h, elev] = q.shot;
      const aim = a.root.position.clone(),
        angle = ((start + (end - start) * ease(u / 0.48)) * Math.PI) / 180;
      if (this.close) {
        const head = a.point("Camera_Ult_LookAt"),
          tip = a.point("Socket_Weapon_R");
        l.copy(head).lerp(tip, 0.19);
        l.y = Math.max(
          0.92,
          l.y - 0.12 + Math.max(0, tip.y - head.y - 0.42) * 0.38,
        );
        const range =
          Math.max(
            2.42,
            Math.abs(tip.y - l.y) * 3.45,
            head.y * 1.92,
            tip.distanceTo(head) * 1.5,
          ) *
          (1.16 - 0.22 * ease(u / 0.36));
        p.set(
          Math.sin(angle) * range,
          h + 0.51 * ease(u / 0.4),
          Math.cos(angle) * range,
        )
          .applyQuaternion(a.root.quaternion)
          .add(aim);
        // Reserve the upper title strip even when a long weapon points toward the lens.
        const axis = p.clone().sub(l).normalize(),
          right = new V().crossVectors(c.up, axis).normalize(),
          up = new V().crossVectors(axis, right);
        for (const mark of [head, tip]) {
          const v = mark.clone().sub(l);
          const depth =
            v.dot(axis) +
            Math.max(
              Math.abs(v.dot(up)) / 0.265,
              Math.abs(v.dot(right)) / (0.29 * c.aspect),
            );
          if (depth > p.distanceTo(l)) p.copy(l).addScaledVector(axis, depth);
        }
        p.z = Math.max(-5.35, p.z);
        roll = Math.sin(u * 7) * Math.sign(start) * 0.064;
      } else {
        const wide = q.ult && !/右鋭|楷輒|勁樺|彙靈|鼎渝|盟煦/.test(q.name);
        const center = aim.clone().lerp(t, q.ult ? (wide ? 0.56 : 0.74) : 0.5);
        if (wide) center.z *= 0.35;
        center.y = 1;
        const distance = wide
          ? 10
          : Math.max(
              q.ult ? 5.8 : 6.3,
              aim.distanceTo(t) * 1.05,
              7.8 / c.aspect,
            );
        const eye = new V(
          q.ult ? end * 0.033 * (1.5 - u) : q.turn * 0.037,
          q.ult ? elev * (1.25 - 0.43 * u) : 3.2,
          distance,
        ).add(center);
        const k = (q.ult ? 1 : ease(u / 0.27)) * (1 - ease((u - 0.83) / 0.17));
        p.lerp(eye, k);
        l.lerp(center, k);
      }
    }
    const k = dt > 1 || s ? 1 : 1 - Math.exp(-dt * 9);
    c.position.lerp(p, k);
    this.look.lerp(l, k);
    c.lookAt(this.look);
    c.rotation.z += roll + Math.sin(time * 115) * this.shake;
    this.shake *= Math.exp(-dt * 15);
  }
}
