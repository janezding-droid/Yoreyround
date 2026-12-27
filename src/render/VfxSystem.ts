import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as T from "three";
export function seal(color: string, r: number, sides = 8) {
  const group = new T.Group(),
    m = new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(2.1),
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    });
  for (const [size, n] of [
    [1, 96],
    [0.94, 96],
    [0.83, sides],
    [0.82, sides],
    [0.49, 96],
  ]) {
    const x = new T.Mesh(
      new T.RingGeometry(size * r - 0.012 * r, size * r, n),
      m,
    );
    x.rotation.x = -Math.PI / 2;
    if (size === 0.82) x.rotation.z = Math.PI / sides;
    group.add(x);
  }
  for (let j = 0; j < 32; j++) {
    const a = (j * Math.PI) / 16,
      x = new T.Mesh(
        new T.PlaneGeometry(r * 0.012, r * (j % 4 ? 0.055 : 0.145)),
        m,
      );
    x.rotation.set(-Math.PI / 2, 0, -a);
    x.position.set(0.89 * r * Math.sin(a), 0, -0.89 * r * Math.cos(a));
    group.add(x);
  }
  const parts = group.children.map((child) => {
    const mesh = child as T.Mesh;
    mesh.updateMatrix();
    return mesh.geometry.applyMatrix4(mesh.matrix) as T.BufferGeometry;
  });
  group.clear();
  group.add(new T.Mesh(mergeGeometries(parts), m));
  for (const geo of parts) geo.dispose();
  return group;
}
export class VfxSystem {
  constructor(public scene: T.Scene) {}
  run(o: T.Object3D, d: number, fn: (t: number) => void) {
    this.scene.add(o);
    const start = performance.now();
    const tick = () => {
      const t = (performance.now() - start) / d;
      if (t < 1) {
        fn(t);
        requestAnimationFrame(tick);
      } else {
        o.removeFromParent();
        o.traverse((x) => {
          if (x instanceof T.Mesh) {
            x.geometry.dispose();
            x.material.dispose();
          }
        });
      }
    };
    tick();
  }
  circle(p: T.Vector3, c: string, r: number, d: number, sides = 8) {
    const x = seal(c, r, sides);
    x.position.copy(p);
    x.position.y += 0.045;
    this.run(x, d, (t) => {
      x.rotation.y = t * 2;
      x.scale.setScalar(Math.min(1, t * 7, (1 - t) * 5));
      (
        x.children[0] as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
      ).material.opacity = 1 - t * t;
    });
  }
  slash(p: T.Vector3, q: T.Vector3, c: string) {
    const x = new T.Mesh(
      new T.SphereGeometry(0.07),
      new T.MeshBasicMaterial({
        color: new T.Color(c).multiplyScalar(4),
        transparent: true,
      }),
    );
    x.position.copy(p);
    x.lookAt(q);
    this.run(x, 280, (t) => {
      x.position.lerpVectors(p, q, t);
      x.scale.z = 1 + 14 * Math.sin(Math.PI * t);
      x.material.opacity = 1 - t * t;
    });
  }
  burst(p: T.Vector3, c: string, count = 12) {
    const g = new T.Group();
    g.position.copy(p);
    for (let i = 0; i < count; i++) {
      const x = new T.Mesh(
        new T.OctahedronGeometry(0.045),
        new T.MeshBasicMaterial({
          color: new T.Color(i % 3 ? c : "#ffffff").multiplyScalar(4),
        }),
      );
      x.scale.y = 5;
      x.rotation.z = i * 2.4;
      g.add(x);
    }
    this.run(g, 460, (t) => {
      g.children.forEach((x, i) => {
        const r = (1 - (1 - t) ** 3) * (1 + (i % 4) * 0.35);
        x.position.set(
          -Math.sin(i * 2.4) * r,
          Math.cos(i * 2.4) * r - 0.5 * t * t,
          Math.sin(i) * r * 0.36,
        );
      });
      g.scale.setScalar(1 - t * t);
    });
  }
}
