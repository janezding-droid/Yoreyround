import * as T from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import type { Agent } from "../types";
import { validate, type Rig } from "./RigValidator";
const draco = new DRACOLoader().setDecoderPath("./draco/").setWorkerLimit(2);
const loader = new GLTFLoader().setDRACOLoader(draco);
export const diagnostics = new Map<string, string>();
const cache = new Map<string, Promise<Rig>>();
async function load(a: Agent) {
  const response = await fetch("./assets/models/" + a.id + ".glb");
  if (
    response.status === 404 ||
    response.headers.get("content-type")?.includes("text/html")
  ) {
    const group = new T.Group(),
      m = new T.Mesh(
        new T.OctahedronGeometry(0.5),
        new T.MeshBasicMaterial({ color: a.colors[1], wireframe: true }),
      );
    group.add(m);
    diagnostics.set(a.name, "缺少模型");
    return validate(
      {
        scene: group,
        scenes: [group],
        animations: [],
        cameras: [],
        asset: { version: "2" },
        parser: null!,
        userData: {},
      },
      a.height,
    );
  }
  if (!response.ok) throw Error("下載失敗");
  const rig = validate(
    await loader.parseAsync(await response.arrayBuffer(), ""),
    a.height,
  );
  diagnostics.set(a.name, rig.missing.join("、") || "完整");
  return rig;
}
export function getRig(a: Agent) {
  if (!cache.has(a.id))
    cache.set(
      a.id,
      load(a).catch((e) => {
        cache.delete(a.id);
        diagnostics.set(a.name, "載入失敗");
        throw e;
      }),
    );
  return cache.get(a.id)!;
}
