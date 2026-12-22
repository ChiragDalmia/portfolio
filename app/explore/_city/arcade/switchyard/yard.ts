import * as T from "three";
import { Build, ball, block, drum, enamel, lamp, matte, metal, paper, poster, sheet, turned, words, type Brush, type Sheet, type XYZ } from "../../../stage/build";
import { needle, plate, wayOut } from "../../../stage/props";
import { Spring, ease, out, pin, shot, span, type Grip, type Show, type Stage } from "../../../stage/stage";

export const platforms = ["Quay", "Bay", "Park", "Pass"];
const paints = ["#ff7352", "#ffc02e", "#3fcf9b", "#56a8ff"];
const green = "#0c4a48", deep = "#072b30";
const lanes = [-3.9, -1.3, 1.3, 3.9];
type Spot = { x: number; z: number; turn: number };

function bend(ax: number, az: number, bx: number, bz: number) {
  return new T.CubicBezierCurve3(new T.Vector3(ax, 0, az), new T.Vector3(ax, 0, az+(bz-az)*.55), new T.Vector3(bx, 0, bz-(bz-az)*.5), new T.Vector3(bx, 0, bz));
}
const stem = new T.LineCurve3(new T.Vector3(0, 0, 5.4), new T.Vector3(0, 0, 1.1));
const fork = [-1, 1].map(k => bend(0, 1.1, k*2.6, -1.5));
const twig = lanes.map((x, i) => bend(i < 2 ? -2.6 : 2.6, -1.5, x, -3.4));
const tail = lanes.map(x => new T.LineCurve3(new T.Vector3(x, 0, -3.4), new T.Vector3(x, 0, -9)));
const routes = lanes.map((_, i) => {
  const path = new T.CurvePath<T.Vector3>();
  path.curves.push(stem, fork[i>>1], twig[i], tail[i]);
  return path;
});
const lead = stem.getLength(), split = lead+fork[0].getLength(), homes = twig.map(curve => split+curve.getLength()+1.75);
const point = new T.Vector3(), tangent = new T.Vector3();
function along(i: number, s: number): Spot {
  const path = routes[i], t = Math.min(1, Math.max(0, s/path.getLength()));
  path.getPointAt(t, point);
  path.getTangentAt(t, tangent);
  return { x: point.x, z: point.z, turn: Math.atan2(-tangent.x, -tangent.z) };
}

function rail(curve: T.Curve<T.Vector3>, side: number) {
  const steps = Math.ceil(curve.getLength()*7), xyz: number[] = [], rows: [number, number][][] = [];
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i/steps), t = curve.getTangentAt(i/steps);
    rows.push([-.035, .035].map(k => [p.x-t.z*(side+k), p.z+t.x*(side+k)]));
  }
  const quad = (a: XYZ, b: XYZ, c: XYZ, d: XYZ) => xyz.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < steps; i++) {
    const [[a, b], [c, d]] = [rows[i], rows[i+1]], y = .13;
    quad([a[0], y, a[1]], [b[0], y, b[1]], [d[0], y, d[1]], [c[0], y, c[1]]);
    quad([a[0], 0, a[1]], [a[0], y, a[1]], [c[0], y, c[1]], [c[0], 0, c[1]]);
    quad([b[0], y, b[1]], [b[0], 0, b[1]], [d[0], 0, d[1]], [d[0], y, d[1]]);
  }
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  shape.computeVertexNormals();
  return shape;
}

// The harbour at ten past five, the way the city's transit posters print it.
function harbour(c: Brush, w: number, h: number) {
  const band = (y: number, color: string) => { c.fillStyle = color; c.fillRect(0, y*h, w, h); };
  for (const [y, color] of [[0, "#0d3a4c"], [.16, "#14586a"], [.3, "#2b7d83"], [.42, "#6fa793"], [.53, "#eab36b"], [.63, "#f98d4c"], [.72, "#ee5f3e"]] as const) band(y, color);
  const x = w*.5, y = h*.7;
  c.save();
  c.globalAlpha = .16;
  c.fillStyle = "#fff1cf";
  for (let i = 0; i < 17; i++) {
    const a = Math.PI*(1+i/16.5);
    c.beginPath(); c.moveTo(x, y); c.arc(x, y, w, a, a+.095); c.fill();
  }
  c.restore();
  for (const [r, color] of [[.2, "#ff9f43"], [.165, "#ffc02e"], [.13, "#fff1cf"]] as const) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r*h*1.5, 0, 7); c.fill(); }
  c.fillStyle = "#fff1cf";
  for (const [cx, cy, r] of [[.14, .26, 1], [.8, .17, 1.3], [.66, .4, .7], [.3, .12, .8]]) {
    c.globalAlpha = .82;
    c.beginPath();
    c.roundRect(cx*w-90*r, cy*h, 180*r, 16*r, 8*r); c.roundRect(cx*w-50*r, cy*h-14*r, 120*r, 16*r, 8*r); c.roundRect(cx*w-120*r, cy*h+14*r, 130*r, 12*r, 6*r);
    c.fill();
  }
  c.globalAlpha = 1;
  c.fillStyle = "#b23a45";
  c.beginPath(); c.moveTo(0, h);
  for (let i = 0; i <= 24; i++) c.lineTo(w*i/24, h*(.74+.05*Math.sin(i*1.3)+.03*Math.sin(i*2.9)));
  c.lineTo(w, h); c.fill();
}
function skyline(c: Brush, w: number, h: number) {
  let seed = 510;
  const random = () => (seed = seed*16807%2147483647)/2147483647;
  for (const [base, tall, color, light] of [[.55, .5, "#7b2f49", ""], [.4, .55, "#33234a", "#ffc02e"]] as const) {
    for (let x = -10; x < w;) {
      const wide = 26+random()*54, middle = Math.abs(x/w-.5), high = h*(base*.35+tall*random()*(.35+middle*1.1));
      c.fillStyle = color;
      c.fillRect(x, h-high, wide, high);
      if (random() > .6) c.fillRect(x+wide*.4, h-high-22, 5, 24);
      if (light) for (let y = h-high+12; y < h-10; y += 15) for (let k = 7; k < wide-8; k += 12) if (random() > .62) { c.fillStyle = light; c.fillRect(x+k, y, 5, 7); }
      x += wide+(random() > .7 ? 10 : 0);
    }
  }
  const x = w*.235;
  c.fillStyle = "#10142b";
  c.beginPath(); c.moveTo(x-13, h); c.lineTo(x-4, h*.2); c.lineTo(x+4, h*.2); c.lineTo(x+13, h); c.fill();
  c.beginPath(); c.ellipse(x, h*.3, 24, 9, 0, 0, 7); c.fill(); c.fillRect(x-1.5, h*.02, 3, h*.25);
  c.fillStyle = "#ff5a3c"; c.fillRect(x-18, h*.295, 36, 4);
}

type Tram = { node: T.Group; sign: T.Group; board: Sheet; band: T.MeshStandardMaterial; track: number; to: number; s: number; move?: Move; squash: Spring; lean: Spring };
type Move = { time: number; delay: number; length: number; from: number; to: number; curve: (t: number) => number; done?: () => void };

// One board tile. Its two faces swap the letter every half turn.
class Flap {
  node = new T.Group();
  sides: Sheet[];
  spin = new Spring(0, 260, 21);
  up = 0;
  text = "";
  delay = 0;
  next?: [string, string];
  constructor(w: number, h: number, edge: T.MeshStandardMaterial) {
    this.sides = [0, 1].map(i => {
      const side = sheet(w, h, paper(120, 160, c => { c.fillStyle = "#141a30"; c.fillRect(0, 0, 120, 160); }));
      side.position.z = i ? -.051 : .051;
      side.rotation.x = i ? Math.PI : 0;
      return side;
    });
    const body = new T.Mesh(block(w, h, .09, .03), edge);
    body.castShadow = true;
    this.node.add(body, ...this.sides);
  }
  show(text: string, color: string, delay = 0) { this.next = [text, color]; this.delay = delay; }
  step(dt: number) {
    if (this.next && (this.delay -= dt) <= 0) {
      const [text, color] = this.next;
      this.next = undefined;
      if (text+color !== this.text) {
        this.text = text+color;
        this.up ^= 1;
        const map = this.sides[this.up].material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!;
        c.fillStyle = "#141a30"; c.fillRect(0, 0, 120, 160);
        words(c, text, 57, 80, 158, color);
        c.fillStyle = "#05070f"; c.fillRect(0, 78, 120, 4);
        map.needsUpdate = true;
        this.spin.to += Math.PI;
      }
    }
    this.node.rotation.x = -this.spin.step(dt);
    return !!this.next || !this.spin.still;
  }
}

export class Yard implements Show {
  stage: Stage;
  grips: Record<string, Grip> = {};
  door = shot([0, 4.4, 40], [0, 2.9, 0], 32);
  levers: { arm: T.Group; angle: Spring; held: boolean; down: boolean; from: number }[] = [];
  arrows: { node: T.Group; spin: Spring }[][] = [];
  blades: { node: T.Group; spin: Spring }[][] = [];
  plunger = new T.Group();
  pull = new Spring(0, 520, 17);
  bulbs: T.InstancedMesh;
  spots: { path: number; s: number }[] = [];
  trams: Tram[] = [];
  flaps: Flap[] = [];
  crowds: { node: T.Group; hop: number }[] = [];
  lamps: T.MeshStandardMaterial[] = [];
  glows: T.MeshStandardMaterial[] = [];
  signal = new Spring(0, 160, 12);
  arm = new T.Group();
  card: Sheet;
  dial!: Sheet;
  deck = new T.Group();
  apron!: T.Group;
  board = new T.Group();
  clock = new T.Group();
  tally = new T.Group();
  walls: T.Group[] = [];
  marquee = new T.Group();
  beam = new T.Group();
  footlights: T.InstancedMesh;
  chads = { mesh: new T.InstancedMesh(new T.CylinderGeometry(.13, .13, .02, 8), new T.MeshStandardMaterial({ roughness: .7 }), 120), at: new Float32Array(120*6), left: 0 };
  mask = 0;
  tempt = -1;
  idle = 0;
  hint(at: number) { this.tempt = at; this.idle = 0; }
  cheer = 0;
  alarm = 0;
  hand = needle();
  exit = wayOut("Arcade");
  punched = 0;
  ring: T.MeshStandardMaterial;

  constructor(stage: Stage) {
    this.stage = stage;
    const { scene } = stage;
    const cabinet = enamel(green, .3), dark = enamel(deep, .5), cream = enamel(poster.cream, .4), red = enamel(poster.red, .24), ink = enamel(poster.ink, .4);
    const brass = metal(poster.brass), steel = metal(poster.steel, .2), stone = matte("#c5b48f"), ballast = matte("#4a3866"), timber = matte("#5b3a2c");
    const coat = [poster.red, "#ffc02e", "#3a6fb5", "#f3e4c3", "#2f8f78"].map(c => enamel(c, .6)), skin = ["#8d5a3c", "#c98b62", "#5f3a28"].map(c => enamel(c, .7));

    stage.light("#ffdca8", 3.1, [-9, 17, 13], [0, 0, -2], .56);
    stage.light("#6fb0ff", 1.1, [13, 9, -3], [0, 0, -2], .7, false);
    scene.add(new T.HemisphereLight("#8fb8ff", "#4a2f2a", .25));

    // Yard floor, track, retaining wall with its four arches, platforms.
    const set = new Build();
    set.add(ballast, block(26, .5, 13.6, 0), [0, -.27, -3.5]);
    const wall = new T.Shape([[-10, 0], [10, 0], [10, 2.3], [-10, 2.3]].map(([x, y]) => new T.Vector2(x, y)));
    for (const x of lanes) {
      const arch = new T.Path();
      arch.moveTo(x-.72, 0); arch.lineTo(x-.72, .95); arch.absarc(x, .95, .72, Math.PI, 0, true); arch.lineTo(x+.72, 0); arch.closePath();
      wall.holes.push(arch);
      set.add(dark, block(1.6, 1.9, 2.4, 0), [x, .9, -10.2]);
      set.add(cream, new T.TorusGeometry(.79, .07, 6, 20, Math.PI), [x, .95, -6.92]);
    }
    set.add(cabinet, new T.ExtrudeGeometry(wall, { depth: .5, bevelEnabled: false }), [0, 0, -7.5]);
    set.add(cream, block(20, .16, .72), [0, 2.34, -7.2]);
    for (const curve of [new T.LineCurve3(new T.Vector3(0, 0, 3.3), stem.v2), ...fork, ...twig, ...tail]) {
      for (const side of [-.25, .25]) set.add(steel, rail(curve, side));
      const count = Math.floor(curve.getLength()/.34);
      for (let i = 0; i < count; i++) {
        const t = (i+.5)/count, p = curve.getPointAt(t), d = curve.getTangentAt(t);
        set.add(timber, block(.86, .06, .15, 0), [p.x, .01, p.z], [0, Math.atan2(d.x, d.z), 0]);
      }
    }
    lanes.forEach((x, i) => {
      const paint = enamel(paints[i], .4);
      set.add(stone, block(1.02, .3, 3.5, .04), [x+1.28, .12, -4.95]);
      set.add(paint, block(.13, .31, 3.5, .03), [x+.8, .125, -4.95]);
      set.add(brass, drum(.035, 1.5, 8), [x+1.6, .95, -3.5]);
      set.add(cream, turned([[0, .16], [.05, .15], [.24, 0], [.22, -.02]], 14), [x+1.6, 1.68, -3.5]);
    });
    // The sheds and trees either side, for wide screens.
    set.add(cream, block(1.9, 1.7, 1.7, .04), [-7.6, .85, -2.6]).add(red, new T.ConeGeometry(1.62, .9, 4), [-7.6, 2.12, -2.6], [0, Math.PI/4, 0]);
    set.add(ink, block(1.5, .6, .06, 0), [-7.6, 1.05, -1.73]).add(brass, block(1.62, .06, .1), [-7.6, .72, -1.72]);
    set.add(timber, block(1.2, .12, 1.2), [7.7, 1.5, -3.6]).add(red, drum(.78, 1.2, 18), [7.7, 2.15, -3.6]).add(cream, new T.ConeGeometry(.94, .5, 18), [7.7, 3, -3.6]);
    for (const [x, z] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) set.add(timber, block(.1, 1.5, .1, 0), [7.7+x, .75, -3.6+z]);
    const leaf = [matte("#d8562f"), matte("#f0a032"), matte("#1f7a62")];
    for (const [i, [x, z, s]] of [[-6.2, -4.9, 1.1], [-8.9, -5, 1.3], [6.3, -5.3, 1], [9.1, -5.2, 1.4], [-6.3, .5, .9], [6.5, -.4, 1.05], [8.6, -1, 1.2], [-8.7, .2, 1.1], [-5.6, 1.3, .6], [5.4, 1.4, .7]].entries()) {
      set.add(timber, drum(.07*s, .8*s, 7), [x, .35*s, z]);
      set.add(leaf[i%3], new T.IcosahedronGeometry(.62*s, 1), [x, 1.05*s, z]).add(leaf[i%3], new T.IcosahedronGeometry(.42*s, 1), [x+.26*s, 1.5*s, z+.06]);
    }
    scene.add(set.group());

    const sky = sheet(34, 17, paper(1700, 850, harbour), { glow: true });
    sky.position.set(0, 6.4, -11.6);
    const city = sheet(26, 4.4, paper(1560, 264, skyline), { glow: true, clear: true });
    city.position.set(0, 3.9, -9.4);
    scene.add(sky, city);

    lanes.forEach((x, i) => {
      const sign = sheet(2.15, .68, plate(platforms[i], paints[i]));
      const back = new T.Mesh(block(2.23, .76, .1, .04), brass);
      sign.position.set(x, 2.16, -6.84);
      back.position.set(x, 2.16, -6.91);
      back.castShadow = true;
      const glow = lamp(paints[i], .35);
      const globe = new T.Mesh(ball(.15), glow);
      globe.position.set(x+1.6, 1.62, -3.5);
      this.glows.push(glow);
      const crowd = new Build();
      for (let k = 0; k < 4; k++) {
        const at: XYZ = [x+1.16+(k%2)*.3, .27, -6.1+k*.62];
        crowd.add(coat[(i+k*2)%5], turned([[0, 0], [.13, 0], [.15, .06], [.11, .3], [.07, .42], [0, .42]], 12), at);
        crowd.add(skin[(i+k)%3], ball(.105, 12), [at[0], at[1]+.5, at[2]]);
        if ((i+k)%2) crowd.add(coat[(i+k)%5], drum(.12, .07, 12), [at[0], at[1]+.6, at[2]]);
      }
      const node = crowd.group();
      this.crowds.push({ node, hop: 0 });
      scene.add(sign, back, globe, node);
    });

    // Bulbs between the rails show the road that is set.
    const seen = new Set<string>();
    routes.forEach((_, i) => {
      for (let s = 2.4; s < homes[i]+.9; s += .42) {
        const { x, z } = along(i, s), key = Math.round(x*9)+","+Math.round(z*9);
        const shared = s < lead ? "" : key;
        if (shared && seen.has(shared) || !shared && i) continue;
        seen.add(shared);
        this.spots.push({ path: i, s });
      }
    });
    this.bulbs = new T.InstancedMesh(ball(.085, 8), new T.MeshBasicMaterial(), this.spots.length);
    const matrix = new T.Matrix4();
    this.spots.forEach(({ path, s }, i) => { const { x, z } = along(path, s); this.bulbs.setMatrixAt(i, matrix.makeTranslation(x, .09, z)); });
    this.bulbs.frustumCulled = false;
    scene.add(this.bulbs);

    // Both points: moving blades between the rails and a lettered arrow beside them.
    const hinge = (x: number, z: number, letter: string, dx: number, dz: number) => {
      const blade = new T.Group(), parts = new Build();
      for (const k of [-.17, .17]) parts.add(steel, block(.05, .1, .95, 0), [k, .09, -.47]);
      parts.add(red, block(.46, .05, .07, 0), [0, .08, -.7]);
      blade.add(parts.group());
      blade.position.set(x, 0, z);
      const arrow = new T.Group(), stand = new Build();
      stand.add(brass, drum(.045, .62, 8), [0, .31, 0]);
      const post = stand.group();
      post.position.set(x+dx, 0, z+dz);
      const tip = new Build();
      const shape = new T.Shape([[-.44, 0], [-.05, .34], [-.05, .15], [.44, .15], [.44, -.15], [-.05, -.15], [-.05, -.34]].map(([a, b]) => new T.Vector2(a, b)));
      tip.add(cream, new T.ExtrudeGeometry(shape, { depth: .08, bevelEnabled: true, bevelSize: .03, bevelThickness: .02, bevelSegments: 1 }), [0, 0, 0]);
      arrow.add(tip.group());
      arrow.position.set(x+dx, .93, z+dz);
      const disc = sheet(.34, .34, paper(96, 96, c => { c.fillStyle = poster.cream; c.fillRect(0, 0, 96, 96); words(c, letter, 46, 48, 96, poster.ink); }));
      disc.position.set(x+dx, .93, z+dz+.13);
      scene.add(blade, post, arrow, disc);
      return { blade: { node: blade, spin: new Spring(.16, 420, 24) }, arrow: { node: arrow, spin: new Spring(0, 260, 15) }, disc };
    };
    const a = hinge(0, 1.1, "A", 1.75, -.7), left = hinge(-2.6, -1.5, "B", -1.35, -.1), right = hinge(2.6, -1.5, "B", 1.35, -.1);
    this.arrows = [[a.arrow], [left.arrow, right.arrow]];
    this.blades = [[a.blade], [left.blade, right.blade]];

    // The starting signal beside the first tram.
    const mast = new Build();
    mast.add(cream, drum(.06, 1.8, 10), [-1.5, .9, 2.5]).add(red, ball(.11, 12), [-1.5, 1.86, 2.5]).add(ink, drum(.12, .3, 10), [-1.5, .15, 2.5]);
    const flag = new Build();
    flag.add(red, block(1, .26, .06, .02), [-.52, 0, 0]).add(cream, block(.12, .27, .07, 0), [-.78, 0, 0]).add(ink, drum(.09, .12, 12), [0, 0, 0], [Math.PI/2, 0, 0]);
    this.arm.add(flag.group());
    this.arm.position.set(-1.5, 1.5, 2.57);
    this.ring = lamp("#ff3b28", 2.6);
    const eye = new T.Mesh(ball(.1, 12), this.ring);
    eye.position.set(-1.5, 1.14, 2.6);
    scene.add(mast.group(), this.arm, eye);

    for (let i = 0; i < 6; i++) this.trams.push(this.tram(cream, ink, steel, brass));

    // Split-flap destination board over the wall.
    const rack = new Build();
    rack.add(brass, block(5.5, 1.22, .16, .08), [0, 0, -.16]).add(ink, block(5.34, 1.06, .16, .06), [0, 0, -.1]);
    for (const x of [-2.2, 2.2]) rack.add(brass, drum(.05, 1.4, 8), [x, -1.1, -.2]);
    this.board.add(rack.group());
    for (let i = 0; i < 6; i++) {
      const flap = new Flap(.76, .9, ink);
      flap.node.position.set(-2.12+(i ? .4 : 0)+i*.8, 0, .02);
      this.flaps.push(flap);
      this.board.add(flap.node);
    }
    scene.add(this.board);

    this.controls(cabinet, cream, red, ink, brass, steel);
    this.card = sheet(3, 1.36, paper(900, 408, () => {}));
    this.card.rotation.x = -Math.PI/2;
    this.stampCard(0);
    this.tally.add(this.card);
    const frame = new Build();
    frame.add(brass, block(3.16, .05, 1.52, .02), [0, -.03, 0]);
    for (let i = 0; i < 5; i++) {
      frame.add(brass, drum(.17, .08, 18), [-1.2+i*.6, .02, -1.06]);
      const glow = lamp("#ffb52e", 2.4), bulb = new T.Mesh(ball(.12, 14), glow);
      bulb.position.set(-1.2+i*.6, .1, -1.06);
      this.lamps.push(glow);
      this.tally.add(bulb);
    }
    this.tally.add(frame.group());
    this.deck.add(this.tally);

    this.fittings(cream, brass);
    this.footlights = new T.InstancedMesh(ball(.085, 8), new T.MeshBasicMaterial(), 34);
    this.footlights.frustumCulled = false;
    this.beam.add(this.footlights);
    this.chads.mesh.frustumCulled = false;
    this.chads.mesh.visible = false;
    for (let i = 0; i < 120; i++) this.chads.mesh.setColorAt(i, new T.Color([poster.cream, poster.gold, ...paints][i%6]));
    stage.scene.add(this.chads.mesh);
    this.shell(cabinet, dark, cream, brass, red);
    this.route(0, true);
  }

  tram(cream: T.MeshStandardMaterial, ink: T.MeshStandardMaterial, steel: T.MeshStandardMaterial, brass: T.MeshStandardMaterial): Tram {
    const node = new T.Group(), band = enamel(paints[0], .25), body = new Build(), glass = lamp("#ffd27a", .85);
    body.add(band, block(1.04, .52, 2.2, .1), [0, .42, 0]).add(cream, block(1, .5, 2.12, .1), [0, .82, 0]);
    body.add(brass, block(1.07, .045, 2.23, .02), [0, .66, 0]).add(ink, block(.92, .12, 1.9, .05), [0, 1.11, 0]).add(cream, block(.7, .12, 1.5, .05), [0, 1.18, 0]);
    for (const x of [-.51, .51]) for (let i = 0; i < 4; i++) body.add(glass, block(.03, .28, .38, .01), [x, .86, -.75+i*.5]);
    for (const z of [-1.07, 1.07]) body.add(glass, block(.72, .28, .03, .01), [0, .86, z]).add(ink, block(.8, .16, .1, .03), [0, .24, z]);
    for (const x of [-.32, .32]) body.add(steel, ball(.075, 10), [x, .44, 1.11]).add(ink, block(.16, .26, .5, .06), [x, .16, .66]).add(ink, block(.16, .26, .5, .06), [x, .16, -.66]);
    body.add(steel, drum(.02, .7, 6), [0, 1.42, -.42], [.9, 0, 0]);
    node.add(body.group());
    const board = sheet(1.5, .47, paper(512, 160, () => {}));
    board.position.z = .05;
    const back = new T.Mesh(block(1.58, .55, .06, .03), brass);
    back.castShadow = true;
    const sign = new T.Group(), plate = new T.Group();
    plate.add(board, back);
    plate.position.y = .33;
    plate.rotation.x = -.2;
    sign.position.set(0, 1.28, .84);
    sign.add(plate);
    node.add(sign);
    node.visible = false;
    this.stage.scene.add(node);
    return { node, sign, board, band, track: 0, to: 0, s: 0, squash: new Spring(1, 340, 14), lean: new Spring(0, 200, 11) };
  }

  controls(cabinet: T.MeshStandardMaterial, cream: T.MeshStandardMaterial, red: T.MeshStandardMaterial, ink: T.MeshStandardMaterial, brass: T.MeshStandardMaterial, steel: T.MeshStandardMaterial) {
    const { deck } = this, top = new Build();
    top.add(enamel(green, .62), block(26, .4, 10, .08), [0, -.2, 4.9]).add(brass, block(26, .12, .16, .05), [0, .04, .02]);
    top.add(cream, block(26, .012, .05, 0), [0, .004, .3]);
    this.apron = top.group();
    deck.add(this.apron);
    deck.position.set(0, .22, 3.35);
    deck.rotation.x = .5;
    for (const [i, letter] of ["A", "B"].entries()) {
      const base = new T.Group(), arm = new T.Group(), plateau = new Build(), rod = new Build();
      plateau.add(brass, block(2.1, .1, .62, .05), [0, .03, 0]).add(ink, block(1.72, .11, .16, .03), [0, .04, 0]);
      for (const k of [-1, 1]) plateau.add(steel, drum(.07, .14, 12), [k*.93, .06, 0]);
      rod.add(steel, drum(.095, 1.5, 14, .075), [0, .72, 0]).add(brass, drum(.15, .16, 16), [0, .2, 0]).add(brass, drum(.12, .14, 16), [0, 1.36, 0]);
      rod.add(i ? ink : red, ball(.36, 26), [0, 1.66, 0], [0, 0, 0], [1, 1.12, 1]);
      arm.add(rod.group());
      const tag = sheet(.62, .62, paper(160, 160, c => {
        c.fillStyle = poster.brass; c.fillRect(0, 0, 160, 160);
        c.fillStyle = poster.cream; c.beginPath(); c.arc(80, 80, 70, 0, 7); c.fill();
        words(c, letter, 76, 82, 138, poster.ink);
      }));
      tag.rotation.x = -Math.PI/2;
      tag.position.set(0, .03, .74);
      base.add(plateau.group(), arm, tag);
      deck.add(base);
      this.levers.push({ arm, angle: new Spring(0, 520, 22), held: false, down: false, from: 0 });
      this.grips[letter] = { node: base, box: [2.5, 2.1, 1.7], shift: [0, .95, .35] };
    }
    const barrel = new Build(), knob = new Build(), slot = new T.Group();
    barrel.add(brass, block(1.5, .1, 1, .05), [0, .03, 0]).add(steel, drum(.2, .9, 20), [0, .3, -.15], [Math.PI/2, 0, 0]).add(brass, drum(.27, .14, 20), [0, .3, .3], [Math.PI/2, 0, 0]);
    knob.add(steel, drum(.09, 1.2, 14), [0, .3, .3], [Math.PI/2, 0, 0]).add(red, turned([[0, 0], [.2, 0], [.34, .1], [.4, .26], [.34, .4], [0, .46]]), [0, .3, .84], [Math.PI/2, 0, 0]);
    this.plunger.add(knob.group());
    const tag = sheet(1.5, .42, plate("Release", poster.red, 560, 160));
    tag.rotation.x = -.5;
    tag.position.set(0, .82, -.7);
    for (const x of [-.55, .55]) barrel.add(brass, drum(.04, .8, 8), [x, .4, -.74]);
    slot.add(barrel.group(), this.plunger, tag);
    slot.name = "slot";
    deck.add(slot);
    this.grips.release = { node: slot, box: [1.9, 1.1, 2.4], shift: [0, .5, .3] };
    this.stage.scene.add(deck);
  }

  // The shift clock and the enamel way-out sign, both hung on the cabinet.
  fittings(cream: T.MeshStandardMaterial, brass: T.MeshStandardMaterial) {
    const face = new Build();
    face.add(brass, drum(.98, .26, 40), [0, 0, -.05], [Math.PI/2, 0, 0]).add(cream, drum(.86, .06, 40), [0, 0, .08], [Math.PI/2, 0, 0]);
    this.dial = sheet(1.7, 1.7, paper(320, 320, () => {}), { clear: true });
    this.dial.position.z = .12;
    this.hand.position.z = .17;
    this.clock.add(face.group(), this.dial, this.hand);
    this.stage.scene.add(this.clock, this.exit.node);
    this.grips.clock = { node: this.clock, box: [2, 2, .2] };
    this.grips.exit = this.exit;
  }
  timed(on: boolean) {
    const map = this.dial.material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!;
    c.clearRect(0, 0, 320, 320);
    c.fillStyle = poster.cream; c.beginPath(); c.arc(160, 160, 158, 0, 7); c.fill();
    if (on) { c.fillStyle = "#ffc02e"; c.beginPath(); c.moveTo(160, 160); c.arc(160, 160, 150, Math.PI*7/6, Math.PI*1.5); c.fill(); }
    for (let i = 0; i < 12; i++) {
      const a = i*Math.PI/6;
      c.strokeStyle = poster.ink; c.lineWidth = i%3 ? 7 : 15;
      c.beginPath(); c.moveTo(160+Math.cos(a)*(i%3 ? 126 : 112), 160+Math.sin(a)*(i%3 ? 126 : 112)); c.lineTo(160+Math.cos(a)*146, 160+Math.sin(a)*146); c.stroke();
    }
    words(c, on ? "SHIFT" : "NO", 158, on ? 214 : 98, on ? 54 : 66, poster.ink);
    if (!on) words(c, "CLOCK", 158, 224, 66, poster.ink);
    map.needsUpdate = true;
    this.hand.visible = on;
    this.stage.dirty = true;
  }
  // Fraction of the shift used, once round the dial.
  tell(used: number) { this.hand.rotation.z = -used*Math.PI*2; this.stage.dirty = true; }

  // The cabinet around the glass: posts, bulbs, marquee, and the row it stands in.
  shell(cabinet: T.MeshStandardMaterial, dark: T.MeshStandardMaterial, cream: T.MeshStandardMaterial, brass: T.MeshStandardMaterial, red: T.MeshStandardMaterial) {
    const { scene } = this.stage;
    for (const k of [-1, 1]) {
      const side = new T.Group(), parts = new Build();
      parts.add(cabinet, block(1.4, 34, .7, .1), [k*.7, 4, 3]).add(brass, block(.12, 34, .12, .04), [k*.02, 4, 3.38]).add(cream, block(.07, 34, .02, 0), [k*.34, 4, 3.36]);
      parts.add(cabinet, block(.3, 34, 15, 0), [k*.7, 4, -4.4]).add(cream, block(.02, .1, 15, 0), [k*.54, 2.34, -4.4]).add(cabinet, block(1.2, 17, 6, .2), [k*.85, -9, 4]);
      side.add(parts.group(false));
      this.walls.push(side);
      scene.add(side);
    }
    const head = new Build();
    head.add(cabinet, block(26, 1, .8, .1), [0, .56, 3]).add(brass, block(26, .1, .14, .04), [0, .06, 3.38]);
    this.beam.add(head.group(false));
    scene.add(this.beam);
    const sign = sheet(10.4, 2.5, paper(1500, 360, (c, w, h) => {
      const fade = c.createLinearGradient(0, 0, 0, h);
      fade.addColorStop(0, "#ffd873"); fade.addColorStop(1, "#ff8f3d");
      c.fillStyle = fade; c.fillRect(0, 0, w, h);
      c.strokeStyle = poster.ink; c.lineWidth = 10; c.strokeRect(22, 22, w-44, h-44);
      words(c, "SWITCHYARD", w/2, h/2, 270, poster.ink, "center", w-120);
    }), { glow: true });
    sign.position.set(0, 2.4, 4.3);
    const box = new Build();
    box.add(red, block(11.4, 3.3, 2.4, .2), [0, 2.4, 3]).add(brass, block(10.9, 2.9, .1, .1), [0, 2.4, 4.22]);
    this.marquee.add(box.group(false), sign);
    scene.add(this.marquee);
    const row = new Build();
    row.add(matte("#0b1230"), block(120, .4, 60, 0), [0, -12, 10]).add(matte("#0a0f26"), block(120, 40, .4, 0), [0, 6, -13]);
    row.add(cabinet, block(16, 10, .5, .2), [0, -6.9, 6.6]).add(brass, block(3.2, 2.4, .1, .1), [0, -7, 6.9]).add(cream, block(12, .1, .06, 0), [0, -3.4, 6.87]);
    [[-1, "#b9385a", "#ff8fae"], [1, "#3a4fa8", "#8fd0ff"]].forEach(([side, body, light]) => {
      const x = Number(side)*19, paint = enamel(body as string, .4);
      row.add(paint, block(14, 26, 12, .4), [x, 0, -1]).add(dark, block(11, 8, .2, .1), [x, 2.6, 5.05]);
      row.add(lamp(light as string, 1.6), block(12, 2.2, .3, .1), [x, 9, 5.2]).add(lamp(light as string, .5), block(10, 7, .1, .1), [x, 2.6, 5.2]);
    });
    scene.add(row.group(false));
  }

  layout(aspect: number) {
    const tall = aspect < .95, wide = Math.min(1, Math.max(0, (aspect-.95)/.7));
    const view = tall ? this.tall(aspect) : shot([0, 8.7, 16.9+(1-wide)*2.4], [0, .95, -.6], 33);
    const half = span(view, aspect, 1, 3)-(tall ? .1 : .25);
    this.walls.forEach((wall, i) => { wall.position.x = (i ? 1 : -1)*half; });
    this.beam.position.y = tall ? 13.2 : 7.4;
    this.marquee.position.y = this.beam.position.y+1;
    this.board.position.set(0, tall ? 4.9 : 3.75, tall ? -7 : -6.9);
    this.board.scale.setScalar(tall ? 1.25 : 1);
    const spread = tall ? [-3.15, -.2, 2.95] : [-2.1-wide*.2, 1.95, 4.3+wide*.6], depth = tall ? 1.7 : 1.15;
    for (const name of ["A", "B", "release"]) this.grips[name].node.scale.setScalar(tall ? 1.2 : 1);
    const [a, b, slot] = [this.grips.A.node, this.grips.B.node, this.grips.release.node];
    a.position.set(spread[0], 0, depth);
    b.position.set(spread[1], 0, depth);
    slot.position.set(spread[2], 0, depth);
    this.tally.position.set(tall ? 0 : -4.6-wide*.9, .06, tall ? 5.3 : 1.42);
    this.tally.scale.setScalar(tall ? 1.35 : .92);
    this.apron.scale.z = tall ? 1 : .52;
    const high = tall ? 9.6 : 5.35, edge = span(view, aspect, high, 2.9), size = tall ? .78 : 1;
    this.clock.position.set(edge-1.2*size, high, 2.9);
    this.exit.node.position.set(-edge+1.5*size, high+.3, 2.9);
    this.clock.scale.setScalar(size);
    this.exit.node.scale.setScalar(size);
    const tuck = (name: string, axis: "x" | "y", side: "left" | "right" | "top", line: number) => pin(view, aspect, this.grips[name], axis, side, line);
    for (const name of ["exit", "clock"]) tuck(name, "y", "top", .95);
    tuck("exit", "x", "left", tall ? -.955 : -.98);
    tuck("clock", "x", "right", tall ? .955 : .98);
    if (tall) { tuck("A", "x", "left", -.955); tuck("release", "x", "right", .955); b.position.x = (a.position.x+slot.position.x)/2-.1; }
    const matrix = new T.Matrix4(), step = (half*2-.5)/33;
    for (let i = 0; i < 34; i++) this.footlights.setMatrixAt(i, matrix.makeTranslation(-half+.25+i*step, .2, 3.45));
    this.footlights.instanceMatrix.needsUpdate = true;
    return view;
  }
  tall(aspect: number) {
    const fov = 44, d = Math.min(38, 4.95/(Math.tan(fov*Math.PI/360)*aspect));
    return shot([0, 1.5+d*.56, 1+d*.83], [0, 1.45, -.6], fov);
  }

  stampCard(punched: number, fresh = -1) {
    this.punched = punched;
    const map = this.card.material.map as T.CanvasTexture, canvas = map.image as HTMLCanvasElement, c = canvas.getContext("2d")!, { width: w, height: h } = canvas;
    c.fillStyle = "#f3dfae"; c.fillRect(0, 0, w, h);
    c.fillStyle = poster.red; c.fillRect(0, 0, w, 92);
    words(c, "SHIFT CARD", 34, 48, 74, poster.cream, "left");
    words(c, "5:10", w-34, 48, 74, poster.gold, "right");
    for (let i = 0; i < 5; i++) {
      const x = 100+i*175, y = 246;
      c.lineWidth = 7; c.strokeStyle = poster.ink; c.strokeRect(x-68, y-92, 136, 184);
      if (i < punched) {
        c.fillStyle = "#1a1410"; c.beginPath(); c.arc(x, y, 44, 0, 7); c.fill();
        c.fillStyle = "#00000030"; c.beginPath(); c.arc(x, y, 52, 0, 7); c.fill();
      } else words(c, String(i+1), x-4, y, 128, i === fresh ? poster.red : "#10142b55");
    }
    map.needsUpdate = true;
  }
  misses(n: number) {
    this.lamps.forEach((paint, i) => { paint.emissiveIntensity = i < 5-n ? 2.4 : .04; });
  }
  announce(turn: number, track: number) {
    const name = platforms[track].toUpperCase().padEnd(5);
    this.flaps.forEach((flap, i) => flap.show(i ? name[i-1] : String(turn+1), i ? paints[track] : poster.cream, i*.055));
  }
  route(mask: number, now = false) {
    this.mask = mask;
    [2, 1].forEach((bit, i) => {
      const right = !!(mask&bit), lever = this.levers[i], side = right ? -1 : 1;
      lever.down = right;
      if (!lever.held) lever.angle.to = side*.46;
      for (const { spin } of this.blades[i]) spin.to = side*.2;
      for (const { spin } of this.arrows[i]) spin.to = right ? Math.PI : 0;
      if (now) for (const s of [lever.angle, ...this.blades[i].map(v => v.spin), ...this.arrows[i].map(v => v.spin)]) s.set(s.to);
    });
  }
  // A held lever follows the hand and reports the side it is on.
  haul(i: number, dx: number, phase: "start" | "move" | "end") {
    const lever = this.levers[i];
    if (phase === "start") { lever.held = true; lever.from = lever.down ? -.46 : .46; }
    const angle = Math.max(-.52, Math.min(.52, lever.from-dx*.0062));
    if (phase === "end") { lever.held = false; lever.angle.to = lever.down ? -.46 : .46; }
    else lever.angle.x = lever.angle.to = angle;
    return angle < 0;
  }
  draw(amount: number) { this.pull.x = this.pull.to = Math.max(0, Math.min(1, amount)); }
  fire() { this.pull.to = 0; if (this.pull.x < .3) this.pull.x = .55; this.pull.v = -9; }

  dress(tram: Tram, track: number) {
    tram.track = track;
    tram.band.color.set(paints[track]);
    const map = tram.board.material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!;
    c.fillStyle = poster.ink; c.fillRect(0, 0, 512, 160);
    c.strokeStyle = paints[track]; c.lineWidth = 10; c.strokeRect(8, 8, 496, 144);
    words(c, platforms[track].toUpperCase(), 252, 82, 138, poster.cream);
    map.needsUpdate = true;
  }
  arrive(turn: number, track: number, delay = 0) {
    const tram = this.trams[turn%6];
    this.dress(tram, track);
    tram.to = 0;
    tram.node.visible = true;
    tram.s = 0;
    tram.move = { time: 0, delay, length: this.stage.reduced ? .01 : .62, from: 0, to: 3.3, curve: out, done: () => { tram.squash.v = -1.6; } };
    this.announce(turn, track);
    this.stampCard(this.punched, turn);
  }
  depart(turn: number, to: number, good: boolean, done: () => void) {
    const tram = this.trams[turn%6], quick = this.stage.reduced;
    const earlier = this.trams.find(t => t !== tram && t.node.visible && !t.move && t.s > 6 && t.to === to);
    if (good && earlier) earlier.move = { time: 0, delay: .1, length: quick ? .01 : 1, from: earlier.s, to: 12.6, curve: t => t*t, done: () => { earlier.node.visible = false; } };
    const ahead = this.trams[(turn+5)%6].move;
    tram.to = to;
    this.signal.to = 1;
    this.idle = 0;
    if (good) {
      tram.squash.v = 2.6;
      tram.move = { time: 0, delay: quick ? 0 : Math.max(.07, ahead ? ahead.length*.55-ahead.time : 0), length: quick ? .01 : 1.25, from: tram.s, to: homes[to], curve: ease, done: () => {
        this.signal.to = 0;
        this.crowds[to].hop = 1.4;
        this.glows[to].emissiveIntensity = 5;
        tram.squash.v = -2;
        this.stampCard(Math.max(this.punched, turn+1));
        done();
      } };
    } else tram.move = { time: 0, delay: 0, length: quick ? .01 : .95, from: 3.3, to: 6, curve: t => Math.sin(Math.min(1, t)*Math.PI)*(.62-.1*t), done: () => { this.signal.to = 0; tram.s = 3.3; done(); } };
    if (!good) this.alarm = .95;
  }
  // Five punched tickets' worth of paper, thrown from both ends of the wall.
  celebrate() {
    this.cheer = 5;
    this.stage.shake(.4);
    if (this.stage.reduced) return;
    const { at, mesh } = this.chads;
    this.chads.left = 4.5;
    mesh.visible = true;
    for (let i = 0; i < 120; i++) {
      const side = i%2 ? 1 : -1;
      at.set([side*(4+Math.random()*2), 2.6+Math.random(), -6+Math.random()*3, -side*(1+Math.random()*6), 5+Math.random()*6, 1+Math.random()*5], i*6);
    }
  }
  flutter(dt: number, time: number) {
    const { at, mesh } = this.chads;
    if ((this.chads.left -= dt) <= 0) { mesh.visible = false; return; }
    const spin = new T.Quaternion(), turn = new T.Euler(), place = new T.Vector3(), matrix = new T.Matrix4(), one = new T.Vector3(1, 1, 1);
    for (let i = 0; i < 120; i++) {
      const k = i*6;
      at[k+4] = Math.max(-2.2, at[k+4]-13*dt);
      for (let j = 0; j < 3; j++) { at[k+j] += at[k+3+j]*dt; if (j !== 1) at[k+3+j] *= 1-1.1*dt; }
      mesh.setMatrixAt(i, matrix.compose(place.set(at[k]+Math.sin(time*4+i)*.1, Math.max(.04, at[k+1]), at[k+2]), spin.setFromEuler(turn.set(time*(3+i%5), i, time*(2+i%4))), one));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  reset(turn: number, track: number) {
    for (const tram of this.trams) { tram.node.visible = false; tram.move = undefined; tram.squash.set(1); }
    this.cheer = 0;
    this.stampCard(0);
    this.misses(0);
    this.arrive(turn, track, .1);
  }
  frame(dt: number, time: number) {
    let busy = false;
    const { reduced } = this.stage;
    this.idle += dt;
    this.levers.forEach((lever, i) => {
      const hint = this.tempt === i && !lever.held && !reduced && this.idle > .9 ? Math.max(0, Math.sin((this.idle-.9)*3.4))**6*.2 : 0;
      lever.arm.rotation.z = lever.angle.step(lever.held ? 0 : dt)+(lever.down ? hint : -hint);
      busy ||= !lever.angle.still || hint > 0;
    });
    for (const { node, spin } of this.arrows.flat()) { node.rotation.y = spin.step(dt); busy ||= !spin.still; }
    for (const { node, spin } of this.blades.flat()) { node.rotation.y = spin.step(dt); busy ||= !spin.still; }
    const ask = this.tempt === 2 && !reduced && this.idle > .7 ? Math.max(0, Math.sin((this.idle-.7)*3.4))**6*.28 : 0;
    this.plunger.position.z = this.pull.step(dt)*.95+ask;
    busy ||= !this.pull.still || ask > 0;
    this.arm.rotation.z = this.signal.step(dt)*.8;
    busy ||= !this.signal.still;
    this.ring.emissive.set(this.signal.x > .5 ? "#2fe08a" : "#ff3b28");
    for (const flap of this.flaps) if (flap.step(dt)) busy = true;
    for (const tram of this.trams) {
      const { move, node } = tram;
      if (!node.visible) continue;
      let speed = 0;
      if (move) {
        busy = true;
        if (move.delay > 0) move.delay -= dt;
        else {
          const before = tram.s;
          move.time += dt;
          const t = Math.min(1, move.time/move.length);
          tram.s = move.from+(move.to-move.from)*move.curve(t);
          speed = dt ? (tram.s-before)/dt : 0;
          if (t === 1) { tram.move = undefined; move.done?.(); }
        }
      }
      const { x, z, turn } = along(tram.to, tram.s), swing = turn-node.rotation.y;
      tram.lean.to = reduced ? 0 : Math.max(-.12, Math.min(.12, swing*speed*.5));
      const climb = 1-ease(tram.s/2.7), bounce = reduced ? 0 : Math.abs(Math.sin(tram.s*9))*.012*Math.min(1, Math.abs(speed));
      node.position.set(x, bounce-climb*2.1, z);
      node.rotation.set(climb*.5, turn, tram.lean.step(dt));
      tram.sign.rotation.x = -1.35*Math.min(1, climb*2);
      const squash = reduced ? 1 : Math.max(.84, Math.min(1.16, tram.squash.step(dt)));
      node.scale.set(1/Math.sqrt(squash), 1/Math.sqrt(squash), squash);
      busy ||= !tram.squash.still || !tram.lean.still;
    }
    this.crowds.forEach((crowd, i) => {
      crowd.hop = Math.max(0, crowd.hop-dt);
      const lively = this.cheer > 0 ? 1 : Math.min(1, crowd.hop);
      crowd.node.position.y = reduced ? 0 : Math.abs(Math.sin(time*9+i))*.24*lively;
      const glow = this.glows[i], rest = this.cheer > 0 ? 3 : this.mask === i ? 2.6 : .3;
      glow.emissiveIntensity += (rest-glow.emissiveIntensity)*Math.min(1, dt*5);
      busy ||= lively > 0 || Math.abs(glow.emissiveIntensity-rest) > .02;
    });
    if (this.alarm > 0) { this.alarm -= dt; busy = true; }
    if (this.chads.left > 0) { this.flutter(dt, time); busy = true; }
    this.cheer = Math.max(0, this.cheer-dt);
    this.shine(time);
    return busy;
  }
  shine(time: number) {
    const color = new T.Color(), run = this.stage.reduced ? 0 : time*5.5;
    this.spots.forEach(({ path, s }, i) => {
      const on = s < lead || (s < split ? path>>1 === this.mask>>1 : path === this.mask);
      const pulse = this.stage.reduced ? 1.6 : .9+2.6*Math.max(0, Math.sin(s*1.5-run))**3;
      if (this.alarm > 0 && on) color.setRGB(3.4, .25, .1); else if (on) color.setRGB(pulse*1.15, pulse*.72, pulse*.22); else color.setRGB(.05, .045, .05);
      this.bulbs.setColorAt(i, color);
    });
    this.bulbs.instanceColor!.needsUpdate = true;
    for (let i = 0; i < 34; i++) {
      const on = this.cheer > 0 ? (i+Math.floor(time*12))%3 === 0 : this.stage.reduced || (i+Math.floor(time*2.2))%3 !== 0;
      this.footlights.setColorAt(i, on ? color.setRGB(2.6, 1.7, .6) : color.setRGB(.3, .16, .05));
    }
    this.footlights.instanceColor!.needsUpdate = true;
  }
}
