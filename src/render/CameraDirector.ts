import * as T from "three";
import type { Rig } from "../assets/RigValidator";
const V = T.Vector3;
export class CameraDirector {
  cam = new T.PerspectiveCamera(36, 1, 0.035, 90);
  look = new V();
  shake = 0;
  draft = true;
  shot?: { a: Rig; t: T.Vector3; ult: boolean };
  update(time: number, dt: number) {
    const c = this.cam,
      s = this.shot;
    let p = new V(
        0.35 * Math.sin(time * 0.3),
        7.15 + Math.sin(time) * 0.06,
        13.45,
      ).multiplyScalar(Math.max(1, 1.65 / c.aspect)),
      l = new V(0, 0.08, 0);
    if (this.draft) {
      p.set(0, 1.36, 4.45);
      l.set(0, 1, 0);
    } else if (s?.ult) {
      p = s.a.point("Camera_Ult_Anchor");
      l = s.a.point("Camera_Ult_LookAt");
      p.lerp(l, 0.06 * Math.sin(time * 3) + 0.1);
    } else if (s) {
      l.copy(s.a.root.position).lerp(s.t, 0.5);
      l.y = 0.94;
      p.copy(l).add(
        new V(
          -1.2,
          2.6,
          Math.max(6.4, s.t.distanceTo(s.a.root.position) * 0.8),
        ),
      );
    }
    const k = dt > 1 ? 1 : 1 - Math.exp(-dt * (s?.ult ? 16 : 8));
    c.position.lerp(p, k);
    this.look.lerp(l, k);
    c.lookAt(this.look);
    c.rotation.z += Math.sin(time * 115) * this.shake;
    this.shake *= Math.exp(-dt * 12);
  }
}
