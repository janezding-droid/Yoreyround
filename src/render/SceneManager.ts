import * as T from "three";
import { clone } from "three/examples/jsm/utils/SkeletonUtils.js";
import { getRig } from "../assets/GlbLoader";
import type { Rig } from "../assets/RigValidator";
import type { Agent, Unit, Command, BattleEvent, Construct } from "../types";
import { CameraDirector } from "./CameraDirector";
import { VfxSystem, seal } from "./VfxSystem";
import { post } from "./PostProcess";
import { HitstopController } from "./HitstopController";
import { arena } from "./Arena";
import { SfxEngine } from "../audio/SfxEngine";
import { factions } from "../data/synergies";
const wait = (n: number) => new Promise<void>((ok) => setTimeout(ok, n));
const V = T.Vector3;
export class SceneManager {
  scene = new T.Scene();
  director = new CameraDirector();
  vfx = new VfxSystem(this.scene);
  audio = new SfxEngine();
  stop = new HitstopController();
  rigs: Rig[] = [];
  version = 0;
  dim = 1;
  markers = new T.Group();
  ring = seal("#c69b48", 1.2);
  focus = seal("#ffcf68", 0.67);
  target = seal("#df3949", 0.69);
  constructor() {
    const r = new T.WebGLRenderer({
        antialias: true,
        canvas: document.querySelector("canvas")!,
      }),
      c = this.director.cam;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    const fx = post(r, this.scene, c),
      lights = arena(this.scene);
    this.scene.add(this.ring, this.focus, this.target, this.markers);
    const resize = () => {
      const w = r.domElement.clientWidth,
        h = r.domElement.clientHeight;
      c.aspect = w / h;
      c.updateProjectionMatrix();
      const ratio = Math.min(devicePixelRatio, 1.4, 1550 / w);
      r.setSize(w * ratio, h * ratio, false);
      fx.setSize(w * ratio, h * ratio);
    };
    new ResizeObserver(resize).observe(r.domElement);
    resize();
    let last = 0;
    r.setAnimationLoop((ms) => {
      if (this.stop.frozen) return;
      const t = ms / 1000,
        dt = Math.min(0.1, t - last);
      last = t;
      lights(t, this.dim);
      this.director.update(t, dt);
      this.ring.rotation.y = t * 0.16;
      this.focus.rotation.y = t;
      for (const rig of this.rigs) rig.mixer.update(dt);
      if (this.director.draft && this.rigs.length)
        this.rigs[0].root.rotation.y = 0.26 + 0.18 * Math.sin(t * 0.7);
      fx.render();
      const bottoms = [0, 0];
      document.querySelectorAll<HTMLElement>("[data-pin]").forEach((el) => {
        const rig = this.rigs[Number(el.dataset.pin)];
        if (!rig) return;
        const v = rig.root.position.clone();
        v.y = Number(el.dataset.h);
        v.project(c);
        el.style.left = (1 + v.x) * 50 + "%";
        let y = ((1 - v.y) * innerHeight) / 2;
        const side = Number(el.dataset.pin) >= 5 ? 1 : 0;
        if (!el.classList.contains("number")) {
          y = Math.max(y, bottoms[side] + (innerHeight < 500 ? 30 : 37));
          bottoms[side] = y;
        }
        el.style.top = y + "px";
        el.hidden = v.z > 1 || !!this.director.shot?.ult;
      });
    });
  }
  async setup(list: Agent[]) {
    const version = ++this.version,
      draft = list.length === 1;
    this.director.draft = draft;
    this.director.update(0, 2);
    this.markers.visible = !draft;
    this.ring.visible = draft;
    this.focus.visible = this.target.visible = false;
    for (const r of this.rigs) r.root.removeFromParent();
    this.rigs = [];
    const rigs = await Promise.all(list.map(getRig));
    if (version !== this.version) return;
    this.rigs = rigs;
    rigs.forEach((r, j) => {
      const s = j < 5 ? -1 : 1,
        z = ((j % 5) - 2) * 1.46;
      r.root.position.set(draft ? 0 : s * (2.92 + 0.44 * z), 0, draft ? 0 : z);
      r.root.rotation.y = draft ? 0.2 : -s * 1.36;
      r.root.visible = true;
      r.mixer.stopAllAction();
      r.play("idle");
      this.scene.add(r.root);
      const shadow = new T.Mesh(
        new T.CircleGeometry(0.49, 32),
        new T.MeshBasicMaterial({
          color: 0x080508,
          transparent: true,
          opacity: 0.58,
        }),
      );
      shadow.rotation.x = -Math.PI / 2;
      shadow.position.y = 0.016;
      if (!r.root.getObjectByName("影")) {
        shadow.name = "影";
        r.root.add(shadow);
      }
    });
  }
  arrange(units: Unit[]) {
    for (const u of units) {
      const r = this.rigs[u.id],
        group = units.filter(
          (x) => x.hp && x.side === u.side && x.slot === u.slot,
        );
      if (!r || !u.hp) continue;
      const z = (u.slot - 2) * 1.46,
        dx = group.indexOf(u) - (group.length - 1) / 2;
      r.root.position.set(
        (u.side ? 1 : -1) * (2.92 + 0.44 * z + dx * 0.73),
        0,
        z + dx * 0.16,
      );
      r.root.visible = !u.side || !u.s.隱身 || !!u.s.顯形;
    }
  }
  structures(items: Construct[], field?: string) {
    const list = items.filter(
      (c) => c.hp && !(c.side && ["符陣", "暗哨", "捕獸夾"].includes(c.name)),
    );
    const fingerprint =
      field +
      "-" +
      list.map((c) => c.id + c.name + c.side + ":" + c.lane).join();
    if (this.markers.name === fingerprint) return;
    this.markers.name = fingerprint;
    this.markers.traverse((x) => {
      if (x instanceof T.Mesh) {
        x.geometry.dispose();
        x.material.dispose();
      }
    });
    this.markers.clear();
    if (field) {
      const ring = seal(field === "八卦" ? "#cfaa44" : "#ec432b", 4.85);
      ring.position.y = 0.025;
      this.markers.add(ring);
    }
    for (const c of list) {
      const trap = ["符陣", "暗哨", "捕獸夾"].includes(c.name);
      const x = (c.side ? 1 : -1) * (trap ? -1 : 1),
        color = c.owner.a.colors[1];
      const g = seal(color, 0.42, 6);
      g.position.set(x, 0.03, (c.lane - 2) * 1.46);
      this.markers.add(g);
      const mat = new T.MeshStandardMaterial({
        color: 0x514538,
        emissive: new T.Color(color).multiplyScalar(0.32),
        metalness: 0.5,
        roughness: 0.4,
      });
      const add = (geo: T.BufferGeometry, y: number) => {
        const o: T.Mesh = new T.Mesh(geo, mat);
        o.position.y = y;
        g.add(o);
        return o;
      };
      if (trap) continue;
      if (c.name === "殘影" || c.name === "幻身") {
        const shade = clone(this.rigs[c.owner.id].root);
        const glow = new T.MeshBasicMaterial({
          transparent: true,
          opacity: 0.47,
          color: c.owner.a.colors[1],
        });
        shade.traverse((x) => {
          if (x instanceof T.Mesh) {
            x.geometry = x.geometry.clone();
            x.material = glow;
          }
        });
        shade.position.set(x * 0.4, 0, 0);
        g.add(shade);
        continue;
      }
      if (c.name.includes("旗") || c.name === "長矛") {
        add(new T.CylinderGeometry(0.025, 0.035, 1.65), 0.83);
        add(new T.ConeGeometry(0.095, 0.33), 1.8);
        if (c.name !== "長矛")
          add(new T.BoxGeometry(0.55, 0.68, 0.04), 1.23).position.x = 0.27;
      } else if (["玉屏", "岩牆", "矛柵", "四劍掩體"].includes(c.name)) {
        for (let j = -1; j <= 1; j++) {
          const h = 1.25 - 0.23 * Math.abs(j);
          add(new T.CylinderGeometry(0.15, 0.23, h, 6), h / 2).position.z =
            j * 0.39;
        }
      } else if (c.name === "喪鐘") {
        add(new T.CylinderGeometry(0.21, 0.5, 0.64, 12), 0.64);
        add(new T.TorusGeometry(0.15, 0.05), 1.06);
      } else if (c.name === "炸藥桶") {
        add(new T.CylinderGeometry(0.3, 0.3, 0.7, 10), 0.35);
        add(new T.CylinderGeometry(0.035, 0.04, 0.18), 0.79);
      } else if (c.name === "弩塔") {
        add(new T.CylinderGeometry(0.19, 0.27, 0.9), 0.45);
        add(new T.BoxGeometry(0.09, 0.09, 0.89), 0.91);
        add(new T.ConeGeometry(0.16, 0.75), 0.95).rotation.z = x * 1.57;
      } else {
        add(new T.CylinderGeometry(0.28, 0.36, 0.69, 6), 0.35);
        add(new T.OctahedronGeometry(0.27), 1).material =
          new T.MeshBasicMaterial({
            color: new T.Color(color).multiplyScalar(3),
          });
      }
    }
  }
  mark(u: number, id: number) {
    for (const [o, j] of [
      [this.focus, u],
      [this.target, id],
    ] as const) {
      o.visible = !!this.rigs[j];
      if (o.visible) {
        o.position.copy(this.rigs[j].root.position);
        o.position.y = 0.03;
      }
    }
  }
  async action(
    cmd: Command,
    units: Unit[],
    events: BattleEvent[],
    fast: boolean,
  ) {
    const { actor: j, key: k, target: id } = cmd,
      a = this.rigs[j],
      u = units[j],
      color = u.a.colors[1],
      ult = k === "R",
      origin = a.root.position.clone(),
      p = this.rigs[id]?.root.position.clone() || new V(),
      scale = fast ? 0.36 : 1;
    this.director.shot = { a, t: p, ult };
    a.play({ A: "attack", Q: "skill_q", E: "skill_e", R: "ult_cast" }[k]);
    if (ult) {
      this.dim = 0.15;
      this.vfx.circle(
        origin,
        color,
        2,
        1300 * scale,
        [7, 6, 8, 5, 12, 9][factions.indexOf(u.a.faction)],
      );
      this.audio.play("法陣");
      await wait(960 * scale);
      this.dim = 1;
      this.director.shot.ult = false;
    } else if (id !== j && units[id]?.side !== u.side) {
      const ghost = clone(a.root),
        mat = new T.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.19,
        });
      ghost.traverse((x) => {
        if (x instanceof T.Mesh) x.material = mat;
      });
      this.scene.add(ghost);
      const start = performance.now();
      await new Promise<void>((resolve) => {
        const step = () => {
          const t = Math.min(1, (performance.now() - start) / (260 * scale));
          a.root.position.lerpVectors(origin, p, t * t * 0.43);
          mat.opacity = 0.19 * (1 - t);
          if (t < 1) requestAnimationFrame(step);
          else resolve();
        };
        step();
      });
      ghost.removeFromParent();
      mat.dispose();
    }
    this.vfx.slash(
      a.point("Socket_Weapon_R"),
      p.clone().add(new V(0, 1, 0)),
      color,
    );
    await wait(175 * scale);
    this.audio.play(
      /鐘/.test(u.a.weapon)
        ? "喪鐘"
        : /弓|弩/.test(u.a.weapon)
          ? "箭雨"
          : /火|熔/.test(u.a.weapon)
            ? "火海"
            : "金屬",
    );
    this.stop.hit(ult);
    this.director.shake = ult ? 0.045 : 0.018;
    const affected = new Set(
      events.filter((e) => e.kind === "傷害").map((e) => e.target),
    );
    for (const x of affected) {
      const rig = this.rigs[x];
      if (!rig) continue;
      rig.play(units[x].hp ? "hit" : "death");
      this.vfx.burst(rig.point("Socket_Vfx_Center"), color);
      rig.root.traverse((m) => {
        if (
          m instanceof T.Mesh &&
          m.material instanceof T.MeshStandardMaterial
        ) {
          const mat = m.material,
            old = mat.emissive.clone();
          mat.emissive.setRGB(3, 3, 3);
          setTimeout(() => mat.emissive.copy(old), 112);
        }
      });
    }
    for (const e of events)
      if (e.kind === "閃避" || e.kind === "復活")
        this.rigs[e.actor === e.target ? e.actor : e.target]?.play(
          e.kind === "閃避" ? "dodge" : "idle",
        );
    if (ult) this.vfx.circle(p, color, 4, 640);
    await wait(340 * scale);
    this.director.shot = undefined;
    for (let j = 1; j <= 7; j++) {
      a.root.position.lerp(origin, 1 / (8 - j));
      await wait(23 * scale);
    }
    for (const x of units) this.rigs[x.id].root.visible = !!x.hp;
  }
}
