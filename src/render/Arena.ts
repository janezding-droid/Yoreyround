import * as T from "three";
import { seal } from "./VfxSystem";
export function arena(s: T.Scene) {
  s.background = new T.Color(0x17141d);
  s.fog = new T.FogExp2(0x1a1721, 0.034);
  const cube = new T.BoxGeometry(),
    stone = new T.InstancedMesh(
      cube,
      new T.MeshStandardMaterial({ roughness: 0.92 }),
      1200,
    );
  let count = 0;
  function block(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) {
    stone.setMatrixAt(
      count,
      new T.Matrix4().makeScale(w, h, d).setPosition(x, y, z),
    );
    stone.setColorAt(
      count++,
      new T.Color(c).multiplyScalar(
        0.83 + 0.16 * Math.sin(count * 31.4 + count * 0.7),
      ),
    );
  }
  for (let i = -10; i <= 10; i++)
    for (let j = -9; j <= 9; j++)
      block(
        i * 1.35 + (j % 2) * 0.66,
        -0.16,
        j * 1.1,
        1.34,
        0.31,
        1.09,
        0x504b51,
      );
  for (let y = 0; y < 9; y++)
    for (let x = -8; x <= 8; x++)
      block(x * 1.8 + (y % 2) * 0.9, y * 0.7, -8, 1.78, 0.68, 1, 0x423e46);
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.6;
    block(x, 3, -7, 1, 7, 1.1, 0x302324);
    for (const y of [0.4, 3.8, 5.6])
      block(x, y, -7, 1.23, 0.33, 1.27, 0x69615a);
    block(x + 1.3, 4, -7.3, 1.1, 3, 0.12, 0x641e26);
    block(x + 1.3, 4, -7.2, 0.09, 2.7, 0.08, 0xae8358);
    block(x + 1.3, 1, -6.8, 1.7, 0.3, 0.4, 0x412923);
  }
  for (let i = 0; i < 3; i++)
    block(0, 0.12 + i * 0.24, -5.29 - i * 0.45, 18, 0.24, 0.46, 0x686064);
  stone.count = count;
  stone.receiveShadow = true;
  s.add(stone);
  const floor = seal("#95703e", 4.4);
  floor.position.y = 0.005;
  s.add(floor);
  const torches = [
    [-6, -4],
    [-2.8, -4.8],
    [2.8, -4.8],
    [6, -4],
    [-6, 3],
    [6, 3],
  ].map(([x, z]) => {
    const lamp = new T.PointLight(0xff8736, 34, 8);
    lamp.position.set(x, 1.8, z);
    s.add(lamp);
    const fire = new T.Mesh(
      new T.OctahedronGeometry(0.22),
      new T.MeshBasicMaterial({ color: new T.Color(5, 1.5, 0.2) }),
    );
    lamp.add(fire);
    const bowl = new T.Mesh(
      new T.CylinderGeometry(0.38, 0.16, 0.29, 9),
      new T.MeshStandardMaterial({ color: 0x49301b }),
    );
    bowl.position.set(x, 1.38, z);
    s.add(bowl);
    const pole = new T.Mesh(
      new T.CylinderGeometry(0.09, 0.19, 1.34, 8),
      bowl.material,
    );
    pole.position.set(x, 0.65, z);
    s.add(pole);
    return lamp;
  });
  const sun = new T.DirectionalLight(0xffebd9, 2);
  sun.position.set(4, 7, 5);
  const rim = new T.DirectionalLight(0x98bdff, 2.5);
  rim.position.set(-3, 4, -6);
  const sky = new T.HemisphereLight(0xffebe2, 0x887795, 1);
  s.add(sun, rim, sky);
  return (t: number, d: number) => {
    sun.intensity = 1.55 * d;
    rim.intensity = 2 * d;
    sky.intensity = 1.1 * d;
    torches.forEach((l, j) => {
      const k =
        1 + 0.14 * Math.sin(t * 14 + j) + 0.08 * Math.cos(t * 23 + j * 7);
      l.intensity = 36 * k * d;
      l.children[0].scale.y = k * 2;
      l.children[0].rotation.z = 0.2 * Math.sin(j + t * 8);
    });
  };
}
