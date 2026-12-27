import * as T from "three";
import type { GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
export const clips = [
  "idle",
  "attack",
  "skill_q",
  "skill_e",
  "ult_cast",
  "hit",
  "dodge",
  "death",
];
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export function validate(g: GLTF, h: number) {
  const root = new T.Group(),
    model = g.scene;
  const box = new T.Box3().setFromObject(model, true);
  if (box.isEmpty()) throw Error("模型無網格");
  const scale = h / Math.max(0.01, box.max.y - box.min.y);
  model.scale.multiplyScalar(scale);
  model.position.y -= box.min.y * scale;
  root.add(model);
  model.traverse((x) => {
    if (x instanceof T.Mesh) {
      x.frustumCulled = false;
      x.castShadow = true;
    }
  });
  const mixer = new T.AnimationMixer(model);
  const actions = new Map<string, T.AnimationAction>();
  for (const k of clips) {
    const c = g.animations.find((c) => norm(c.name).includes(norm(k)));
    if (c) actions.set(k, mixer.clipAction(c));
  }
  const missing = clips.filter((k) => !actions.has(k));
  const points: Record<string, number[]> = {
    Camera_Ult_Anchor: [0.55, h * 0.86, 1.75],
    Camera_Ult_LookAt: [0, h * 0.78, 0],
    Socket_Weapon_R: [0.42, h * 0.6, 0.32],
    Socket_Weapon_L: [-0.42, h * 0.6, 0.32],
    Socket_Vfx_Center: [0, h * 0.5, 0],
  };
  const alias: Record<string, string> = {
    Socket_Weapon_R: "Weapon_Tip",
    Socket_Weapon_L: "hand_l",
    Socket_Vfx_Center: "VFX_Chest",
    Camera_Ult_LookAt: "head",
  };
  for (const [k, [x, y, z]] of Object.entries(points))
    if (!root.getObjectByName(k)) {
      const node = new T.Object3D();
      node.name = k;
      const bone = model.getObjectByName(alias[k]);
      if (bone) bone.add(node);
      else {
        node.position.set(x, y, z);
        root.add(node);
      }
    }
  let last: T.AnimationAction | undefined;
  function play(k: string) {
    const next = actions.get(k) || actions.get("idle");
    if (!next) return;
    if (last && last !== next) last.fadeOut(0.09);
    next.reset().fadeIn(0.09);
    next.clampWhenFinished = true;
    next.setLoop(
      next === actions.get("idle") ? T.LoopRepeat : T.LoopOnce,
      Infinity,
    );
    next.play();
    last = next;
  }
  mixer.addEventListener("finished", (e) => {
    if (e.action === last && last !== actions.get("death")) play("idle");
  });
  play("idle");
  return {
    root,
    model,
    actions,
    mixer,
    play,
    missing,
    point: (k: string) =>
      root.getObjectByName(k)!.getWorldPosition(new T.Vector3()),
  };
}
export type Rig = ReturnType<typeof validate>;
