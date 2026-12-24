import * as T from "three";
import { Cinema, look } from "../cinema";

// Board games are printed in flat inks, so colours stay exactly as mixed until they near white.
const printed = `
uniform float exposure;
vec3 finish(vec3 c){
  c=max(c,vec3(0.))*exposure;
  float lo=min(c.r,min(c.g,c.b)),peak;
  c-=(lo<.08?lo-6.25*lo*lo:.04)*.55;peak=max(c.r,max(c.g,c.b));
  if(peak>.72){
    float next=1.-.0784/(peak-.44);
    c=mix(vec3(next),c*next/peak,1./(.13*(peak-next)+1.));
  }
  c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));
  float grey=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(grey),c,1.1);
  c=mix(c,c*c*(3.-2.*c),.2);
  return clamp(c*mix(vec3(.965,.985,1.05),vec3(1.03,1.,.965),smoothstep(.05,.8,grey)),0.,1.);
}`;
import { Presentation, Quality } from "../../../city/time";
import { Painter } from "./painter";

export class Spring {
  x: number; v = 0; to: number; pull: number; drag: number;
  constructor(x = 0, pull = 220, drag = 20) { this.x = this.to = x; this.pull = pull; this.drag = drag; }
  step(dt: number) {
    for (let left = dt; left > 0; left -= 1/120) {
      const h = Math.min(left, 1/120);
      this.v += ((this.to-this.x)*this.pull-this.v*this.drag)*h;
      this.x += this.v*h;
    }
    if (this.still) { this.x = this.to; this.v = 0; }
    return this.x;
  }
  set(x: number) { this.x = this.to = x; this.v = 0; }
  get still() { return Math.abs(this.to-this.x) < .0004 && Math.abs(this.v) < .004; }
}
export const ease = (t: number) => t <= 0 ? 0 : t >= 1 ? 1 : t*t*(3-2*t);
export const out = (t: number) => t >= 1 ? 1 : 1-2**(-9*Math.max(0, t));

// Half the width a shot can see at a given height and depth.
export function span({ eye, at, fov }: Shot, aspect: number, y: number, z: number) {
  const ahead = at.clone().sub(eye).normalize();
  return ahead.dot(new T.Vector3(eye.x, y, z).sub(eye))*Math.tan(fov*Math.PI/360)*aspect;
}
export type Shot = { eye: T.Vector3; at: T.Vector3; fov: number };
export const shot = (eye: [number, number, number], at: [number, number, number], fov: number): Shot =>
  ({ eye: new T.Vector3(...eye), at: new T.Vector3(...at), fov });
const lens = new T.PerspectiveCamera();
type Side = "left" | "right" | "top" | "bottom";
// Slide a prop along one axis until its edge meets a line on screen, from -1 to 1.
export function pin({ eye, at, fov }: Shot, aspect: number, { node, box: [w, h, d], shift = [0, 0, 0] }: Grip, axis: "x" | "y" | "z", side: Side, line: number) {
  lens.fov = fov;
  lens.aspect = aspect;
  lens.position.copy(eye);
  lens.lookAt(at);
  lens.updateProjectionMatrix();
  lens.updateMatrixWorld();
  const flat = side === "left" || side === "right", low = side === "left" || side === "bottom";
  const edge = () => {
    node.updateWorldMatrix(true, false);
    let found = low ? Infinity : -Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(shift[0]+(i&1 ? w : -w)/2, shift[1]+(i&2 ? h : -h)/2, shift[2]+(i&4 ? d : -d)/2).applyMatrix4(node.matrixWorld).project(lens);
      found = Math[low ? "min" : "max"](found, flat ? corner.x : corner.y);
    }
    return found;
  };
  for (let i = 0; i < 5; i++) {
    const now = edge();
    node.position[axis] += .05;
    const slope = (edge()-now)/.05;
    node.position[axis] += (line-now)/slope-.05;
  }
}
// What a hand can take hold of: a node and the box around it, in its own units.
export type Grip = { node: T.Object3D; box: [w: number, h: number, d: number]; shift?: [number, number, number]; full?: boolean };
export interface Show {
  grips: Record<string, Grip>;
  layout(aspect: number): Shot;
  door: Shot;
  frame(dt: number, time: number): boolean;
}
export type Rect = { x: number; y: number; w: number; h: number };
type Options = { canvas: HTMLCanvasElement; small: boolean; reduced: boolean; flat: boolean };

const corner = new T.Vector3(), goal = new T.Vector3(), focus = new T.Vector3();

function studio(renderer: T.WebGLRenderer) {
  const room = new T.Scene(), box = new T.BoxGeometry();
  const wall = (color: string, power: number, at: [number, number, number], size: [number, number, number]) => {
    const mesh = new T.Mesh(box, new T.MeshBasicMaterial({ color, side: T.DoubleSide }));
    mesh.material.color.multiplyScalar(power);
    mesh.position.set(...at);
    mesh.scale.set(...size);
    room.add(mesh);
  };
  wall("#24365f", .55, [0, 0, 0], [30, 20, 30]);
  wall("#ffe2b0", 9, [-7, 8, 5], [7, .2, 3]);
  wall("#ffd9a0", 6, [8, 7, 2], [3, .2, 8]);
  wall("#7fb7ff", 4, [12, 2, -8], [.2, 8, 5]);
  wall("#ff9a62", 3, [-12, 1, -6], [.2, 5, 6]);
  wall("#0c1226", 1, [0, -9, 0], [28, .2, 28]);
  const maker = new T.PMREMGenerator(renderer), target = maker.fromScene(room, .035, .1, 60, { size: 128 });
  maker.dispose();
  box.dispose();
  room.traverse(node => { if (node instanceof T.Mesh) node.material.dispose(); });
  return target;
}

export class Stage {
  scene = new T.Scene();
  camera = new T.PerspectiveCamera(32, 1, .5, 160);
  canvas: HTMLCanvasElement;
  small: boolean;
  reduced: boolean;
  renderer?: T.WebGLRenderer;
  painter?: Painter;
  cinema?: Cinema;
  world?: T.WebGLRenderTarget;
  picture = look();
  quality = new Quality(60);
  cadence = new Presentation();
  show?: Show;
  home = shot([0, 5, 20], [0, 0, 0], 32);
  pose = shot([0, 5, 20], [0, 0, 0], 32);
  path?: { from: Shot; to: () => Shot; time: number; length: number; then?: () => void };
  sway = { x: new Spring(0, 40, 11), y: new Spring(0, 40, 11) };
  jolt = 0;
  time = 0;
  last = 0;
  raf = 0;
  width = 1;
  height = 1;
  dirty = true;
  grain = 1;
  aim = () => this.home;
  disposed = false;
  moved?: () => void;
  observer: ResizeObserver;

  constructor(options: Options) {
    const { canvas, small, reduced, flat } = options;
    this.canvas = canvas;
    this.small = small;
    this.reduced = reduced;
    if (!flat) {
      const context = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance", failIfMajorPerformanceCaveat: true });
      if (context) this.renderer = new T.WebGLRenderer({ canvas, context, alpha: false });
    }
    const { renderer } = this;
    if (renderer) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = T.PCFShadowMap;
      renderer.setClearColor("#070b1a");
      this.world = studio(renderer);
      this.scene.environment = this.world.texture;
      this.scene.environmentIntensity = .42;
      this.cinema = new Cinema(renderer, small, undefined, printed);
    } else this.painter = new Painter(canvas);
    this.observer = new ResizeObserver(() => { this.resize(); this.draw(); });
  }
  light(color: string, power: number, at: [number, number, number], aim: [number, number, number], angle = .5, shadow = true) {
    const spot = new T.SpotLight(color, power, 0, angle, .7, 0);
    spot.position.set(...at);
    spot.target.position.set(...aim);
    spot.castShadow = shadow;
    const side = this.small ? 1024 : 2048;
    spot.shadow.mapSize.set(side, side);
    spot.shadow.camera.near = 8;
    spot.shadow.camera.far = 60;
    spot.shadow.bias = -.003;
    spot.shadow.normalBias = .07;
    spot.shadow.radius = 2;
    this.scene.add(spot, spot.target);
    return spot;
  }
  async open(show: Show) {
    this.show = show;
    this.resize();
    const { renderer, cinema } = this;
    if (renderer && cinema) {
      cinema.allocate(this.canvas.width, this.canvas.height, this.samples, !this.small);
      renderer.setRenderTarget(cinema.capable ? cinema.main! : null);
      const ready = renderer.compileAsync(this.scene, this.camera);
      renderer.setRenderTarget(null);
      await ready;
    }
    if (this.disposed) return;
    this.observer.observe(this.canvas);
    this.set(this.reduced ? this.home : show.door);
    show.frame(0, 0);
    this.draw();
    if (this.painter) this.set(this.home);
    else if (!this.reduced) this.fly(() => this.home, 1.15);
    this.raf = requestAnimationFrame(this.tick);
  }
  get samples() { return this.quality.level < (this.small ? 3 : 2) ? 4 : this.quality.level < 4 ? 2 : 0; }
  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    const limit = (this.small ? 946000 : 1900000)*this.grain;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(limit/(w*h)))*[1, .86, .76, .7, .66, .6][this.quality.level];
    const x = Math.round(w*ratio), y = Math.round(h*ratio);
    if (this.renderer) { if (this.canvas.width !== x || this.canvas.height !== y) this.renderer.setSize(x, y, false); }
    else { this.canvas.width = x; this.canvas.height = y; }
    this.camera.aspect = w/h;
    if (this.show) this.home = this.show.layout(w/h);
    if (!this.path) this.set(this.aim());
    this.dirty = true;
  }
  set({ eye, at, fov }: Shot) {
    this.pose.eye.copy(eye);
    this.pose.at.copy(at);
    this.pose.fov = fov;
  }
  // Every change of view is one camera move. Reduced motion cuts instead.
  fly(to: () => Shot, length: number, then?: () => void) {
    this.aim = to;
    if (this.reduced) { this.path = undefined; this.set(to()); this.dirty = true; then?.(); return; }
    const { eye, at, fov } = this.pose;
    this.path = { from: { eye: eye.clone(), at: at.clone(), fov }, to, time: 0, length, then };
  }
  leave(then: () => void) {
    if (!this.show || this.painter) then();
    else this.fly(() => this.show!.door, .5, then);
  }
  shake(force: number) { if (!this.reduced) this.jolt = Math.min(1, this.jolt+force); }
  point(x: number, y: number) {
    if (this.reduced || this.painter) return;
    this.sway.x.to = x;
    this.sway.y.to = y;
  }
  tick = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.tick);
    if (document.hidden) { this.last = 0; return; }
    if (!this.cadence.due(now, this.quality.fps, !this.last)) return;
    const interval = this.last ? now-this.last : 0, dt = Math.min(.05, interval/1000), began = performance.now();
    this.last = now;
    this.time += dt;
    const { path, sway } = this;
    if (path) {
      path.time += dt;
      const t = Math.min(1, path.time/path.length), k = t < .5 ? 4*t**3 : 1-(2-2*t)**3/2, to = path.to();
      this.pose.eye.lerpVectors(path.from.eye, to.eye, k);
      this.pose.at.lerpVectors(path.from.at, to.at, k);
      this.pose.fov = path.from.fov+(to.fov-path.from.fov)*k;
      if (t === 1) { this.path = undefined; path.then?.(); if (this.disposed) return; }
    }
    sway.x.step(dt);
    sway.y.step(dt);
    this.jolt = Math.max(0, this.jolt-dt*2.6);
    const busy = this.show!.frame(dt, this.time) || !!path || this.jolt > 0 || !sway.x.still || !sway.y.still;
    if (busy || this.dirty || !this.painter) this.draw();
    if (this.painter && performance.now()-began > 24 && this.grain > .3) { this.grain *= .75; this.resize(); }
    if (interval && !this.painter && this.quality.observe(interval, performance.now()-began)) this.resize();
  };
  draw() {
    const { camera, pose, renderer, cinema, picture, jolt, time } = this, { width, height } = this.canvas;
    if (!this.show || this.disposed) return;
    this.dirty = false;
    goal.copy(pose.eye);
    focus.copy(pose.at);
    goal.x += this.sway.x.x*.7+Math.sin(time*61)*jolt*jolt*.16;
    goal.y += this.sway.y.x*.4+Math.cos(time*53)*jolt*jolt*.14;
    camera.position.copy(goal);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.lookAt(focus);
    camera.updateMatrixWorld();
    if (renderer && cinema?.capable) cinema.render(this.scene, camera, width, height, picture, this.samples, time);
    else if (renderer) { renderer.setRenderTarget(null); renderer.render(this.scene, camera); }
    else this.painter!.paint(this.scene, camera);
    this.moved?.();
  }
  // The rectangle a grip covers on screen, in CSS pixels.
  rect({ node, box: [w, h, d], shift = [0, 0, 0], full }: Grip): Rect {
    if (full) return { x: 0, y: 0, w: this.width, h: this.height };
    let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
    for (let i = 0; i < 8; i++) {
      corner.set(shift[0]+(i&1 ? w : -w)/2, shift[1]+(i&2 ? h : -h)/2, shift[2]+(i&4 ? d : -d)/2);
      corner.applyMatrix4(node.matrixWorld).project(this.camera);
      const x = (corner.x+1)*this.width/2, y = (1-corner.y)*this.height/2;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
    return { x: left, y: top, w: right-left, h: bottom-top };
  }
  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.observer.disconnect();
    const seen = new Set<{ dispose(): void }>();
    this.scene.traverse(node => {
      if (node instanceof T.SpotLight) seen.add(node.shadow);
      if (!(node instanceof T.Mesh)) return;
      if (node instanceof T.InstancedMesh) seen.add(node);
      seen.add(node.geometry);
      for (const paint of [node.material].flat()) {
        seen.add(paint);
        for (const map of [paint.map, paint.emissiveMap]) if (map) seen.add(map);
      }
    });
    for (const item of seen) item.dispose();
    this.scene.environment = null;
    this.world?.dispose();
    this.cinema?.dispose();
    if (this.renderer) {
      this.renderer.dispose();
      if (!this.renderer.getContext().isContextLost()) this.renderer.forceContextLoss();
    }
  }
}
