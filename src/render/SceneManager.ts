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
import { cue } from "./Score";
import { perform, approach } from "./Performance";
import { Ink } from "./Ink";
import { draw, aimAtCaster } from "./Technique";
const wait = (n: number) => new Promise<void>((ok) => setTimeout(ok, n));
const V = T.Vector3;
export class SceneManager {
  scene = new T.Scene();
  director = new CameraDirector();
  vfx = new VfxSystem(this.scene);
  audio = new SfxEngine();
  stop = new HitstopController();
  rigs: Rig[] = [];
  frame?: (dt: number) => void;
  points = new Map<number, T.Vector3>();
  rim = new T.PointLight(0xffe0bb, 0, 5);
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
    r.shadowMap.enabled = innerHeight > 540;
    r.shadowMap.type = T.PCFShadowMap;
    r.toneMapping = T.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    const fx = post(r, this.scene, c),
      lights = arena(this.scene);
    this.scene.add(this.rim, this.ring, this.focus, this.target, this.markers);
    let quality = 1,
      slowFrames = 0;
    const resize = () => {
      const w = r.domElement.clientWidth,
        h = r.domElement.clientHeight;
      c.aspect = w / h;
      c.updateProjectionMatrix();
      const ratio = Math.min(
        devicePixelRatio,
        h < 540 ? 1 : 1.35,
        (h < 540 ? 940 : 1450) / w,
      );
      r.shadowMap.enabled = h > 540 && quality > 0.8;
      r.setSize(w * ratio * quality, h * ratio * quality, false);
      fx.setSize(w * ratio * quality, h * ratio * quality);
    };
    new ResizeObserver(resize).observe(r.domElement);
    resize();
    let last = 0;
    r.setAnimationLoop((ms) => {
      if (this.stop.frozen) {
        last = ms / 1000;
        return;
      }
      const t = ms / 1000,
        dt = Math.min(0.1, t - last);
      last = t;
      slowFrames = dt > 0.037 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
      if (slowFrames > 32 && quality > 0.72) {
        quality -= 0.15;
        slowFrames = 0;
        resize();
      }

      this.ring.rotation.y = t * 0.16;
      this.focus.rotation.y = t;
      for (const rig of this.rigs) rig.mixer.update(dt);
      if (this.director.draft && this.rigs.length)
        this.rigs[0].root.rotation.y = 0.26 + 0.18 * Math.sin(t * 0.7);
      this.frame?.(dt);
      lights(t, this.dim);
      this.director.update(t, dt);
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
        if (
          !el.classList.contains("number") &&
          !el.classList.contains("aimSpot")
        ) {
          y = Math.max(y, bottoms[side] + (innerHeight < 500 ? 30 : 37));
          bottoms[side] = y;
        }
        el.style.top = y + "px";
        el.hidden = v.z > 1 || !!this.director.close;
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
    this.points.clear();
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
      this.points.set(c.id, g.position.clone());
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
      if (
        c.name === "獵網" ||
        c.name === "響哨箭" ||
        c.name === "藤種" ||
        c.name === "靈狼"
      ) {
        if (c.name === "獵網") {
          for (const d of [-1, 1])
            for (let i = -2; i <= 2; i++) {
              const wire = add(
                new T.CylinderGeometry(0.014, 0.014, 1.25, 4),
                0.56,
              );
              wire.position.z = i * 0.21;
              wire.rotation.x = d * 0.53;
            }
        } else if (c.name === "響哨箭") {
          add(new T.CylinderGeometry(0.025, 0.03, 1.36), 0.66).rotation.z =
            -x * 0.16;
          for (const i of [-1, 1])
            add(new T.OctahedronGeometry(0.127), 1.24).position.set(
              x * 0.094,
              1.24,
              i * 0.071,
            );
        } else if (c.name === "靈狼") {
          for (const d of [-1, 1]) {
            add(new T.ConeGeometry(0.118, 0.35, 4), 0.94).position.z = d * 0.14;
            add(new T.OctahedronGeometry(0.19), 0.71).position.z = d * 0.094;
          }
          add(new T.ConeGeometry(0.175, 0.42, 4), 0.62).rotation.z = x * 1.57;
        } else
          for (let i = 0; i < 5; i++)
            add(new T.ConeGeometry(0.12, 0.62, 5), 0.31).rotation.z =
              (i - 2) * 0.42;
        continue;
      }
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
  private impact(e: BattleEvent, units: Unit[], color: string, fast: boolean) {
    const r = this.rigs[e.target],
      a = this.rigs[e.actor],
      p = this.points.get(e.target);
    if (p && ["受擊", "摧毀", "運作", "修復延壽"].includes(e.kind)) {
      this.vfx.circle(p, color, 0.88, fast ? 190 : 430, 6);
      return;
    }
    if (!r) return;
    const center = r.point("Socket_Vfx_Center");
    if (["逆流", "反射", "改寫"].includes(e.kind) && a) {
      this.vfx.circle(
        a.root.position,
        units[e.actor].a.colors[1],
        1.12,
        430,
        6,
      );
      this.vfx.slash(
        a.point("Socket_Weapon_R"),
        center,
        units[e.actor].a.colors[1],
      );
      a.play(e.kind === "逆流" ? "attack" : "skill_e");
      return;
    }
    if (e.kind === "閃避") {
      r.play("dodge");
      return;
    }
    const heal = e.kind === "治療" || e.kind === "復活",
      shield = e.kind === "護盾";
    if (e.kind !== "傷害" && !heal && !shield) return;
    if (heal || shield) {
      if (e.kind === "復活") {
        r.root.visible = true;
        r.play("idle");
      }
      this.vfx.circle(
        r.root.position,
        heal ? "#63ffb2" : "#98cdff",
        0.77,
        fast ? 215 : 580,
        shield ? 6 : 12,
      );
    } else {
      if (r !== this.director.shot?.a) r.play("hit");
      this.vfx.burst(center, color, fast ? 5 : 11);
      r.root.traverse((x) => {
        if (
          x instanceof T.Mesh &&
          x.material instanceof T.MeshStandardMaterial
        ) {
          const m = x.material;
          if (this.flashes.has(m)) return;
          const old = m.emissive.clone();
          this.flashes.add(m);
          m.emissive.setRGB(1.25, 1.25, 1.25);
          setTimeout(
            () => {
              m.emissive.copy(old);
              this.flashes.delete(m);
            },
            fast ? 58 : 108,
          );
        }
      });
    }
    const el = document.createElement("div");
    el.className = "pin number";
    el.dataset.pin = String(e.target);
    el.dataset.h = String(
      1.28 +
        0.32 *
          (document.querySelectorAll('.number[data-pin="' + e.target + '"]')
            .length %
            3),
    );
    el.textContent = (heal ? "＋" : shield ? "盾 " : "−") + e.value;
    if (heal || shield) el.style.color = heal ? "#8affcb" : "#b6dfff";
    document.querySelector("main")?.append(el);
    setTimeout(() => el.remove(), 700);
  }
  flashes = new Set<T.MeshStandardMaterial>();
  async resolve(events: BattleEvent[], units: Unit[], fast: boolean) {
    let source: T.Vector3 | undefined;
    for (const e of events) {
      const u = units[e.actor],
        col = u?.a.colors[1] || "#ffd389";
      if (e.kind === "運作") source = this.points.get(e.actor);
      if (e.kind === "北斗落點") {
        const z = (e.value - 3) * 1.46,
          q = new V((u.side ? -1 : 1) * (2.92 + 0.44 * z), 0, z);
        this.vfx.slash(q.clone().setY(4), q, col);
        this.vfx.circle(q, col, 0.8, 395, 7);
        await wait(fast ? 45 : 166);
      }
      if (e.kind === "傷害" && this.rigs[e.target]) {
        const q = this.rigs[e.target].point("Socket_Vfx_Center");
        if (source || u?.name === "盟煦")
          this.vfx.slash(source?.clone().setY(1) || q.clone().setY(5), q, col);
        if (u?.name === "陰嚎") {
          this.audio.play("喪鐘");
          this.vfx.circle(q, col, 1.42, 510);
        }
      }
      this.impact(e, units, col, fast);
    }
    await wait(fast ? 95 : 355);
  }
  async action(
    cmd: Command,
    units: Unit[],
    events: BattleEvent[],
    fast: boolean,
    items: Construct[],
  ) {
    const { actor: j, target: id } = cmd,
      a = this.rigs[j],
      u = units[j],
      origin = a.root.position.clone();
    const c = cue(
      u.name,
      cmd.reaction
        ? ({ 收盾: "E", 引爆: "Q", 換影: "R", 返身: "E", 追斧: "E" } as const)[
            cmd.reaction
          ]
        : cmd.key,
      events,
    );
    const color = u.a.colors[1],
      pos = (i: number) =>
        this.rigs[i]?.root.position.clone() ||
        this.points.get(i)?.clone() ||
        origin.clone();
    const build = items.find((x) =>
      events.some((e) => e.kind === "架設" && e.target === x.id),
    );
    let p = aimAtCaster(c.motif) ? origin.clone() : pos(id);
    if (build && !c.ult && c.motif !== "岩刺")
      p.set(
        (build.side ? 1 : -1) * (build.tags.includes("trap") ? -1 : 1),
        0,
        (build.lane - 2) * 1.46,
      );
    else if (cmd.structure != null && this.points.has(cmd.structure))
      p = pos(cmd.structure);
    const marks: T.Vector3[] = [],
      groups = c.beats.map(() => [] as BattleEvent[]);
    let index = 0,
      explicit = false;
    const seen = new Map<number, number>();
    for (const e of events) {
      if (e.kind === "燎原波次" || e.kind === "場邊彈射") {
        index = e.value - Number(e.kind === "燎原波次");
        explicit = true;
      }
      if (e.kind === "末發爆破") {
        index = groups.length - 1;
        explicit = true;
      }
      if (
        !explicit &&
        ((["傷害", "閃避", "落空"].includes(e.kind) && e.target !== j) ||
          e.kind === "巨矢落空")
      ) {
        if (c.motif === "衛亭" || c.motif === "連踏") index = marks.length;
        else {
          index = seen.get(e.target) || 0;
          seen.set(e.target, index + 1);
        }
      }
      index = Math.min(index, groups.length - 1);
      groups[index].push(e);
      if (
        ["傷害", "場邊彈射", "閃避", "巨矢落空"].includes(e.kind) &&
        !marks[index] &&
        groups.length > 1
      )
        marks[index] =
          e.kind === "巨矢落空"
            ? p.clone().add(new V(0, 1.9, 1))
            : pos(e.target);
    }
    const gap = cmd.slot ?? units[id]?.slot ?? 2;
    if (c.motif === "鴻罡")
      for (const d of [0, 1, -1, 2, -2, 1, 0]) {
        const z = (((gap + d + 5) % 5) - 2) * 1.46;
        marks.push(new V((u.side ? -1 : 1) * (2.92 + 0.44 * z), 0.04, z));
      }
    const shot = (this.director.shot = { a, t: p, c, time: 0 }),
      pose = perform(a, c),
      ink = new Ink(u.a.colors);
    this.scene.add(ink);
    this.target.visible = this.focus.visible = false;
    if (c.ult) this.audio.play("法陣");
    let beat = 0;
    await new Promise<void>((done) => {
      this.frame = (dt) => {
        const t = (shot.time = Math.min(
          1,
          shot.time + (Math.min(0.1, dt) * 1000) / (c.ms * (fast ? 0.36 : 1)),
        ));
        pose.reset();
        pose.sample(t);
        let goal = p;
        if (c.motif === "連踏" && marks.length) {
          goal = marks[0] || p;
          for (let i = 1; i < marks.length; i++)
            goal = goal
              .clone()
              .lerp(
                marks[i] || p,
                T.MathUtils.smoothstep(t, c.beats[i - 1], c.beats[i]),
              );
        }
        approach(a, c, t, goal);
        const close = !!this.director.close;
        this.dim = close ? 0.15 : 1;
        this.rim.position.copy(origin).add(new V(u.side ? -1 : 1, 2, 1));
        this.rim.intensity = close ? 8 : 0;
        for (const r of this.rigs) if (r !== a) r.model.visible = !close;
        this.markers.visible = !close;
        draw(
          ink,
          c,
          t,
          origin,
          p,
          a.point(
            /箭|弩|衛亭|哨虞|鷹橡/.test(c.motif) &&
              a.model.getObjectByName("Muzzle_Socket")
              ? "Muzzle_Socket"
              : "Socket_Weapon_R",
          ),
          marks,
          gap,
        );
        if (u.s.旋轉 && !c.ult)
          for (let n = 0; n < 3; n++)
            ink.ring(
              origin,
              1 + t * 2,
              0.15,
              ink.color,
              18,
              t * 12 + n * 2.094,
              1.82,
            );
        if (u.s.旋轉 && !c.ult) ink.finish(Math.sin(t * Math.PI));
        while (beat < c.beats.length && t >= c.beats[beat]) {
          const batch = groups[beat++],
            hit = batch.some((e) => e.kind === "傷害" || e.kind === "摧毀");
          this.audio.play(
            /鐘/.test(u.a.weapon)
              ? "喪鐘"
              : /弓|弩/.test(u.a.weapon)
                ? "箭雨"
                : /火|熔/.test(u.a.weapon)
                  ? "火海"
                  : hit
                    ? "金屬"
                    : "法陣",
          );
          if (hit) {
            if (!fast && beat === groups.length) this.stop.hit(c.ult);
            this.director.shake = c.ult ? 0.024 : 0.012;
          }
          for (const e of batch) this.impact(e, units, color, fast);
          if (build && beat === 1)
            this.vfx.circle(p, color, 0.81, fast ? 165 : 440, 6);
        }
        if (t === 1) {
          this.frame = undefined;
          done();
        }
      };
    });
    pose.end();
    a.root.getObjectByName("影")?.position.set(0, 0.016, 0);
    ink.dispose();
    this.director.shot = undefined;
    for (const x of units) this.rigs[x.id].root.visible = !!x.hp;
  }
}
