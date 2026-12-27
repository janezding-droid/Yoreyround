import { fortress, surface, inlay } from "./Fortress";
import * as T from "three";

export function arena(s: T.Scene) {
  s.background = new T.Color(0x353044);
  s.fog = new T.FogExp2(0x393445, 0.041);
  const cube = new T.BoxGeometry(),
    stone = new T.InstancedMesh(cube, surface(), 1200);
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
  fortress(s, block);
  stone.count = count;
  stone.receiveShadow = true;
  s.add(stone);
  const floor = inlay();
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
      new T.ConeGeometry(0.165, 0.53, 8, 3),
      new T.MeshBasicMaterial({ color: new T.Color(5, 1.5, 0.2) }),
    );
    lamp.add(fire);
    for (let i = 0; i < 3; i++) {
      const tongue = new T.Mesh(
        new T.ConeGeometry(0.078, 0.51, 5),
        new T.MeshBasicMaterial({ color: new T.Color(5, 0.62, 0.08) }),
      );
      tongue.position.set(
        0.15 * Math.cos(i * 2.1),
        -0.09,
        0.15 * Math.sin(i * 2.1),
      );
      fire.add(tongue);
    }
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
    const trim = new T.MeshStandardMaterial({
      color: 0x967044,
      roughness: 0.38,
      metalness: 0.54,
    });
    for (const y of [0.18, 0.92, 1.49]) {
      const band = new T.Mesh(
        new T.CylinderGeometry(
          y > 1 ? 0.39 : 0.195,
          y > 1 ? 0.37 : 0.21,
          0.09,
          12,
        ),
        trim,
      );
      band.position.set(x, y, z);
      s.add(band);
    }
    return lamp;
  });
  const sun = new T.DirectionalLight(0xffebd9, 2);
  sun.position.set(4, 7, 5);
  const rim = new T.DirectionalLight(0x98bdff, 2.5);
  rim.position.set(-3, 4, -6);
  const sky = new T.HemisphereLight(0xffebe2, 0x887795, 1);
  s.add(sun, rim, sky);
  const motes = new T.BufferAttribute(new Float32Array(126 * 3), 3);
  const sparks = new T.Points(
    new T.BufferGeometry().setAttribute("position", motes),
    new T.PointsMaterial({
      size: 0.035,
      color: new T.Color(3, 1.2, 0.36),
      transparent: true,
      depthWrite: false,
    }),
  );
  sparks.frustumCulled = false;
  s.add(sparks);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, {
    left: -7,
    right: 7,
    top: 7,
    bottom: -7,
    near: 0.1,
    far: 24,
  });
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = 0.024;
  sun.shadow.camera.updateProjectionMatrix();
  return (t: number, d: number) => {
    for (let i = 0; i < motes.count; i++) {
      const p = torches[i % 6].position,
        k = (i * 0.619 + t * (0.37 + (i % 4) * 0.1)) % 1;
      motes.setXYZ(
        i,
        p.x + Math.sin(i + t * 3) * k * 0.46,
        p.y + k * 1.66,
        p.z + Math.cos(i + t) * k * 0.38,
      );
    }
    motes.needsUpdate = true;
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
