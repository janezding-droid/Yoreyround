import * as T from "three";
export function surface(wood = false) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  let state = 197;
  const rand = () => (state = (state * 16807) % 2147483647) / 2147483647;
  g.fillStyle = "#e7e5de";
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4700; i++) {
    const x = rand() * 256,
      y = rand() * 256;
    g.fillStyle = rand() > 0.54 ? "#211d1926" : "#ffffff37";
    g.fillRect(x, y, wood ? 1 : rand() * 6, wood ? rand() * 67 : rand() * 4);
  }
  for (let i = 0; i < (wood ? 33 : 6); i++) {
    let x = rand() * 256,
      y = wood ? 0 : rand() * 256;
    g.beginPath();
    g.moveTo(x, y);
    for (let j = 0; j < 18; j++) {
      x += (rand() - 0.47) * (wood ? 3 : 13);
      y += wood ? 15 : rand() * 6;
      g.lineTo(x, y);
    }
    g.strokeStyle = "#34231939";
    g.stroke();
  }
  g.strokeStyle = "#31291f65";
  g.lineWidth = 6;
  g.strokeRect(0, 0, 256, 256);
  g.strokeStyle = "#fff8";
  g.lineWidth = 2;
  g.strokeRect(4, 4, 248, 248);
  const map = new T.CanvasTexture(c);
  map.anisotropy = 4;
  return new T.MeshStandardMaterial({
    map,
    bumpMap: map,
    bumpScale: wood ? 0.021 : 0.047,
    roughness: 0.9,
  });
}
export function fortress(
  s: T.Scene,
  stone: (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) => void,
) {
  const wood = new T.InstancedMesh(new T.BoxGeometry(), surface(true), 1400);
  const obj = new T.Object3D();
  let n = 0;
  function beam(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    c = 0x582e23,
    rot = 0,
  ) {
    obj.position.set(x, y, z);
    obj.rotation.z = rot;
    obj.scale.set(w, h, d);
    obj.updateMatrix();
    wood.setMatrixAt(n, obj.matrix);
    wood.setColorAt(n++, new T.Color(c));
  }
  function roof(x: number, y: number, z: number, r: number) {
    for (let i = 0; i < 6; i++) {
      beam(
        x,
        y + i * 0.18,
        z,
        r * 2 - i * r * 0.25,
        0.21,
        r * 1.48 - i * r * 0.18,
        0x292834,
      );
      for (const side of [-1, 1])
        beam(
          x + side * r * 0.92,
          y + 0.065 * i,
          z + r * 0.66 - i * 0.1,
          r * 0.32,
          0.1,
          0.19,
          i === 0 ? 0xd2994b : 0x403338,
          side * 0.24,
        );
    }
    beam(x, y - 0.12, z, 2 * r, 0.16, 1.44 * r, 0x95522e);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const x = side * (6 + i * 4),
        z = -14 - (i % 3) * 5,
        h = 7 + 3 * Math.cos(i * 11 + side);
      stone(x, h * 0.5, z, 3.8, h, 4, 0x292637);
      for (let m = 0; m < 3; m++) {
        const y = h + 1.86 * m;
        beam(x, y, z, 3.8 - m * 0.53, 2, 3.2, 0x30232a);
        for (let j = -2; j <= 2; j++)
          beam(x + j * 0.49, y, z + 1.62, 0.19, 0.72, 0.08, 0xc77d43);
        roof(x, y + 0.85, z, 3.3 - m * 0.53);
      }
    }
    for (let i = -4; i <= 4; i++) {
      const z = i * 2.3;
      stone(side * 11, 1.65, z, 1, 4, 2.29, 0x403d47);
      stone(side * 11, 4, z, 1.12, 0.8, 1.45, 0x5e5550);
      beam(side * 10.43, 1.6, z, 0.23, 3.9, 0.31);
    }
    for (let i = 0; i < 8; i++) {
      const x = side * (i + 0.5) * 1.05;
      for (let m = 0; m < 3; m++)
        beam(x, 0.86 + m * 0.31, -6.64, 1, 0.19, 0.3, 0x593622);
      beam(x, 1.19, -6.62, 0.13, 1.28, 0.19, 0x9b7245);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const x = i * 2.6;
    beam(x, 3, -6.86, 0.68, 6, 0.71);
    for (const side of [-1, 1])
      beam(
        x + side * 0.53,
        5.19,
        -6.51,
        1.56,
        0.19,
        0.32,
        0x784131,
        side * 0.69,
      );
    for (let m = 0; m < 3; m++)
      beam(
        x,
        5.42 + m * 0.23,
        -6.71,
        1.29 + m * 0.48,
        0.15,
        0.98,
        m === 1 ? 0xb8894d : 0x4e2420,
      );
    if (i === 5) continue;
    const bx = x + 1.3;
    for (const d of [-1, 1]) {
      beam(bx + d * 0.47, 3.95, -7.13, 0.036, 2.88, 0.04, 0xc89859);
      for (const f of [-1, 1])
        beam(
          bx + d * 0.21,
          4 + f * 0.21,
          -7.08,
          0.61,
          0.048,
          0.04,
          0xe5bf75,
          d * f * 0.785,
        );
    }
  }
  for (let i = 0; i < 21; i++)
    stone((i - 10) * 1.39, 6.64, -8, 1.06, 0.92, 1.12, 0x5c5351);
  roof(0, 6.16, -8, 4.4);
  wood.count = n;
  s.add(wood);
  const moon = new T.Mesh(
    new T.CircleGeometry(3.9, 64),
    new T.MeshBasicMaterial({ color: 0xe2bfa0, fog: false }),
  );
  moon.position.set(-6, 13, -40);
  s.add(moon);
}
export function inlay() {
  const c = document.createElement("canvas");
  c.width = c.height = 1024;
  const g = c.getContext("2d")!;
  g.translate(512, 512);
  g.strokeStyle = "#c09a5c";
  g.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    g.rotate(Math.PI / 4);
    for (const j of [0, 1, 2]) {
      g.fillStyle = "#ac8a53";
      const y = 174 + j * 18;
      if ((i >> j) & 1) {
        g.fillRect(-42, y, 36, 9);
        g.fillRect(6, y, 36, 9);
      } else g.fillRect(-42, y, 84, 9);
    }
    g.beginPath();
    g.moveTo(0, 147);
    g.lineTo(64, 291);
    g.lineTo(0, 365);
    g.lineTo(-64, 291);
    g.closePath();
    g.stroke();
    for (const d of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, 280);
      g.lineTo(34 * d, 314);
      g.lineTo(0, 350);
      g.stroke();
      g.beginPath();
      g.moveTo(d * 7, 474);
      g.lineTo(d * 69, 467);
      g.lineTo(d * 64, 435);
      g.lineTo(d * 33, 439);
      g.lineTo(d * 35, 453);
      g.lineTo(d * 52, 451);
      g.stroke();
    }
  }
  for (const r of [132, 138, 240, 345, 372, 423, 481, 492]) {
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.fillStyle = "#cba970";
  g.beginPath();
  g.arc(0, 0, 121, Math.PI * 0.5, Math.PI * 1.5);
  g.arc(0, -60.5, 60.5, -Math.PI * 0.5, Math.PI * 0.5);
  g.arc(0, 60.5, 60.5, -Math.PI * 0.5, Math.PI * 0.5, true);
  g.fill();
  for (const d of [-1, 1]) {
    g.globalCompositeOperation = d === 1 ? "source-over" : "destination-out";
    g.beginPath();
    g.arc(0, d * 61, 14, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = T.SRGBColorSpace;
  const disc = new T.Mesh(
    new T.PlaneGeometry(9.35, 9.35),
    new T.MeshStandardMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      opacity: 0.77,
      metalness: 0.28,
      roughness: 0.52,
    }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.006;
  return disc;
}
