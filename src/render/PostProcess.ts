import * as T from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
export function post(r: T.WebGLRenderer, s: T.Scene, c: T.Camera) {
  const fx = new EffectComposer(r);
  fx.addPass(new RenderPass(s, c));
  fx.addPass(new UnrealBloomPass(new T.Vector2(512, 256), 0.53, 0.38, 1.04));
  fx.addPass(new OutputPass());
  return fx;
}
