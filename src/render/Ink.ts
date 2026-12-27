import * as T from "three";
import { ease } from "./Performance";
export const V = T.Vector3,
  tau = Math.PI * 2;
export const offset = (p: T.Vector3, x = 0, y = 0, z = 0) =>
  new V(p.x + x, p.y + y, p.z + z);
export const polar = (p: T.Vector3, r: number, a: number, y = 0) =>
  offset(p, r * Math.cos(a), y, r * Math.sin(a));
// One dynamic batch for tapered calligraphic strokes, one for faceted fragments.
export class Ink extends T.Group {
  private pos = new T.BufferAttribute(new Float32Array(36000), 3).setUsage(
    T.DynamicDrawUsage,
  );
  private rgb = new T.BufferAttribute(new Float32Array(36000), 3).setUsage(
    T.DynamicDrawUsage,
  );
  private geo = new T.BufferGeometry()
    .setAttribute("position", this.pos)
    .setAttribute("color", this.rgb);
  private mat = new T.MeshBasicMaterial({
    vertexColors: true,
    blending: T.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  private shards = new T.InstancedMesh(
    new T.OctahedronGeometry(),
    new T.MeshBasicMaterial({
      blending: T.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
    240,
  );
  private pen = new T.Object3D();
  private n = 0;
  gold: T.Color;
  color: T.Color;
  constructor(colors: string[]) {
    super();
    this.gold = new T.Color(colors[1]).multiplyScalar(2.9);
    this.color = new T.Color(colors[0])
      .multiplyScalar(7)
      .add(this.gold.clone().multiplyScalar(0.22));
    const sheet = new T.Mesh(this.geo, this.mat);
    sheet.frustumCulled = this.shards.frustumCulled = false;
    this.mat.forceSinglePass = true;
    this.add(sheet, this.shards);
    this.begin();
    this.finish(0);
  }
  begin() {
    this.n = this.shards.count = 0;
  }
  finish(alpha: number) {
    this.geo.setDrawRange(0, this.n);
    for (const a of [this.pos, this.rgb]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 3);
      a.needsUpdate = true;
    }
    this.shards.instanceMatrix.needsUpdate = true;
    if (this.shards.instanceColor) this.shards.instanceColor.needsUpdate = true;
    this.mat.opacity = this.shards.material.opacity = alpha;
  }
  dispose() {
    this.removeFromParent();
    this.mat.dispose();
    this.geo.dispose();
    this.shards.geometry.dispose();
    this.shards.material.dispose();
    this.shards.dispose();
  }
  shard(
    p: T.Vector3,
    w: number,
    h: number,
    angle = 0,
    c = this.gold,
    tilt = 0,
  ) {
    const o = this.pen,
      i = this.shards.count;
    if (i >= 240) return;
    o.position.copy(p);
    o.rotation.set(tilt, 0, angle);
    o.scale.set(w, h, w);
    o.updateMatrix();
    this.shards.setMatrixAt(i, o.matrix);
    this.shards.setColorAt(i, c);
    this.shards.count++;
  }
  private vertex(p: T.Vector3, c: T.Color, f: number) {
    const i = this.n++;
    this.pos.setXYZ(i, p.x, p.y, p.z);
    this.rgb.setXYZ(i, c.r * f, c.g * f, c.b * f);
  }
  stroke(
    fn: (u: number) => T.Vector3,
    w: number,
    c = this.gold,
    n = 28,
    normal = new V(0, 0, 1),
    taper = true,
  ) {
    if (this.n + n * 6 > this.pos.count) return;
    let p = fn(0),
      q = p;
    for (let i = 1; i <= n; i++) {
      const u = i / n,
        a = fn(u),
        b = a
          .clone()
          .sub(p)
          .cross(normal)
          .normalize()
          .multiplyScalar(w * (taper ? Math.sin(Math.PI * u) : 1))
          .add(a);
      this.vertex(p, c, 1);
      this.vertex(q, c, 0.04);
      this.vertex(a, c, 1);
      this.vertex(q, c, 0.04);
      this.vertex(b, c, 0.04);
      this.vertex(a, c, 1);
      p = a;
      q = b;
    }
  }
  line(a: T.Vector3, b: T.Vector3, w = 0.08, c = this.gold) {
    this.stroke(
      (u) => a.clone().lerp(b, u),
      w,
      c,
      6,
      Math.abs(a.z - b.z) > Math.abs(a.x - b.x) + Math.abs(a.y - b.y)
        ? new V(1, 0, 0)
        : undefined,
    );
  }
  ring(
    p: T.Vector3,
    r: number,
    w = 0.09,
    c = this.gold,
    n = 48,
    spin = 0,
    span = tau,
  ) {
    this.stroke(
      (u) => polar(p, r, spin + span * u),
      w,
      c,
      n,
      new V(0, 1, 0),
      span < tau,
    );
  }
  cut(p: T.Vector3, a: number, r: number, k: number, c = this.gold) {
    if (k <= 0 || k >= 1) return;
    this.stroke(
      (u) => {
        const x = r * (u * 2 - 1 + (ease(k) - 0.5) * 0.74),
          y = (u * u - u) * r * 1.3;
        return offset(
          p,
          x * Math.cos(a) - y * Math.sin(a),
          x * Math.sin(a) + y * Math.cos(a),
          Math.sin(u * Math.PI) * 0.55,
        );
      },
      r * 0.24 * Math.sin(Math.PI * k),
      c,
    );
  }
}
