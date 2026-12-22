import * as T from "three";
import { Build, ball, block, drum, enamel, lamp, matte, metal, paper, poster, sheet, words, type Paint, type Sheet } from "../stage/build";
import { Spring, ease, out } from "../stage/stage";
import { clamp, drivers, type Circuit } from "../circuit";
import { moods } from "./backdrop";
import { compounds, pitExit, rounds, type Timing, type Tire } from "./strategy";

export type Phase = "racing" | "pit" | "service" | "exit" | "warming";
export type Running = { id: number; gap: number; pit: boolean };
const K = .0355, wide = .74;
const pitOffset = (u: number) => 16*Math.min(1, u*4, (1-u)*4);

// Map gaps to track distance. Compress only large gaps so lapped cars don't
// jump in front of the leader. Every stop reaches the same timed exit line.
function phases(field: Timing[], next: Timing[], base: number) {
  const start = Math.min(...field.map(c => c.total)), end = Math.min(...next.map(c => c.total));
  const span = Math.max(end-start, (Math.max(...next.map(c => c.exitTime))-start)/.68);
  const lag = (gap: number) => gap/(base+gap);
  return next.map((c, i) => ({
    from: -lag(field[i].total-start), to: 1-lag(c.total-end),
    entry: (field[i].total-start)/span, exit: (c.exitTime-start)/span,
    stop: c.pitLoss > 0, lane: (i%2 ? 1 : -1)*5,
  }));
}
type Spot = { x: number; y: number; z: number; turn: number; pitch: number };

type Car = { node: T.Group; bands: T.MeshStandardMaterial; hop: Spring; tire: Tire };
function makeCar(id: number): Car {
  const node = new T.Group(), hull = new Build(), rubber = new Build(), rings = new Build();
  const paint = enamel(drivers[id].color, .22), ink = enamel(poster.ink, .3), cream = enamel(poster.cream, .3), black = matte("#15161d"), bands = lamp(compounds.Hard.color, .5);
  bands.color.set("#ffffff");
  hull.add(ink, block(.66, .05, .2, .02), [0, .05, 0]).add(paint, block(.42, .1, .15, .04), [-.04, .11, 0]).add(paint, block(.3, .07, .09, .03), [.24, .09, 0], [0, 0, -.12]);
  hull.add(paint, block(.24, .08, .3, .03), [-.07, .1, 0]).add(cream, block(.5, .012, .035, 0), [.06, .165, 0]).add(ink, block(.12, .04, .1, .02), [.05, .165, 0]);
  hull.add(id ? cream : enamel(poster.gold, .2), ball(.052, 14), [.03, .2, 0]).add(paint, block(.05, .13, .06, .02), [-.08, .2, 0]);
  hull.add(paint, block(.07, .03, .36, .01), [.38, .06, 0]).add(paint, block(.1, .025, .34, .01), [-.33, .235, 0]).add(ink, block(.09, .15, .02, 0), [-.33, .17, .165]).add(ink, block(.09, .15, .02, 0), [-.33, .17, -.165]);
  for (const x of [.2, -.24]) for (const k of [-1, 1]) {
    rubber.add(black, drum(.085, .085, 18), [x, .085, k*.16], [Math.PI/2, 0, 0]);
    rings.add(bands, new T.TorusGeometry(.056, .015, 6, 18), [x, .085, k*.204]);
  }
  node.add(hull.group(), rubber.group(), rings.group(false));
  node.scale.setScalar(1.22);
  return { node, bands, hop: new Spring(0, 300, 13), tire: "Hard" };
}

// The slot-car table: one circuit, six cars, a pit crew and the weather over it.
export class Table {
  node = new T.Group();
  set?: T.Group;
  track!: Circuit;
  cars = drivers.map((_, id) => makeCar(id));
  runners: ReturnType<typeof phases> = [];
  spots: Spot[] = drivers.map(() => ({ x: 0, y: 0, z: 0, turn: 0, pitch: 0 }));
  at = new Float32Array(6);
  room = new Float32Array(6);
  t = 0;
  phase: Phase = "racing";
  halo: T.Mesh;
  flag: T.Group;
  flagText: Sheet;
  crew: T.Group[] = [];
  pit = new T.Vector3();
  rain: T.InstancedMesh;
  spray: T.InstancedMesh;
  road = new T.MeshStandardMaterial({ color: "#2c3142", roughness: .62 });
  sea = new T.MeshStandardMaterial({ roughness: .3 });
  smoke = { at: new Float32Array(90*6), next: 0 };
  still: boolean;

  constructor(still: boolean) {
    this.still = still;
    const cream = enamel(poster.cream, .4), red = enamel(poster.red, .25), ink = enamel(poster.ink, .4), brass = metal(poster.brass);
    const rim = new Build();
    rim.add(red, block(14.1, .5, .34, .1), [0, -.12, 4.42]).add(red, block(14.1, .5, .34, .1), [0, -.12, -4.42]).add(red, block(.34, .5, 9.1, .1), [6.95, -.12, 0]).add(red, block(.34, .5, 9.1, .1), [-6.95, -.12, 0]);
    rim.add(cream, block(14.12, .06, .06, .01), [0, -.02, 4.6]).add(brass, block(13.7, .04, .05, .01), [0, .12, 4.27]).add(brass, block(13.7, .04, .05, .01), [0, .12, -4.27]).add(brass, block(.05, .04, 8.6, .01), [6.78, .12, 0]).add(brass, block(.05, .04, 8.6, .01), [-6.78, .12, 0]);
    for (const x of [-6, 6]) for (const z of [-3.6, 3.6]) rim.add(ink, drum(.2, 5, 12, .28), [x, -2.8, z]);
    this.node.add(rim.group());
    for (const car of this.cars) this.node.add(car.node);
    this.halo = new T.Mesh(new T.TorusGeometry(.5, .025, 6, 40), new T.MeshBasicMaterial({ color: "#fff1cf" }));
    this.halo.rotation.x = Math.PI/2;
    this.node.add(this.halo);
    this.flag = new T.Group();
    this.flag.add(new Build().add(brass, drum(.022, 1.15, 8), [-.34, .57, 0]).add(brass, ball(.05, 10), [-.34, 1.17, 0]).group());
    this.flagText = sheet(.72, .46, paper(200, 128, () => {}));
    this.flagText.material.side = T.DoubleSide;
    this.flagText.position.set(.03, .9, 0);
    this.flag.add(this.flagText);
    this.flag.visible = false;
    this.node.add(this.flag);
    const skins = ["#8d5a3c", "#c98b62", "#5f3a28", "#e0ab82"];
    for (let i = 0; i < 4; i++) {
      const man = new Build().add(red, drum(.07, .2, 12, .045), [0, .1, 0]).add(enamel(skins[i], .7), ball(.056, 12), [0, .25, 0]).add(cream, drum(.06, .035, 12), [0, .3, 0]);
      const node = man.group();
      this.crew.push(node);
      this.node.add(node);
    }
    const drop = new T.MeshBasicMaterial({ color: "#a9d3f5" });
    this.rain = new T.InstancedMesh(new T.BoxGeometry(.018, .42, .018), drop, 240);
    this.spray = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }), 90);
    for (const mesh of [this.rain, this.spray]) { mesh.frustumCulled = false; mesh.count = 0; this.node.add(mesh); }
    matrix.makeScale(0, 0, 0);
    for (let i = 0; i < 90; i++) { this.spray.setColorAt(i, tint.set("#ffffff")); this.spray.setMatrixAt(i, matrix); }
  }

  spot(fraction: number, lane: number, spot: Spot = { x: 0, y: 0, z: 0, turn: 0, pitch: 0 }) {
    const { track } = this, s = track.length*fraction, p = track.sample(s), [x, y] = track.map(s);
    spot.x = (x-lane*p.dz-180)*K;
    spot.z = (y+lane*p.dx-110)*K;
    spot.y = .16+(p.y+track.rise*1.3)*.055*(this.ramp(fraction));
    spot.turn = -Math.atan2(p.dz, p.dx);
    spot.pitch = p.slope*.5;
    return spot;
  }
  // The start straight and pit lane stay level.
  ramp(fraction: number) { const f = fraction-Math.floor(fraction); return ease(Math.min((f-.09)/.12, (1-f-.05)/.12)); }

  strip(from: number, to: number, side: number, width: number, lift: number, lane?: (u: number) => number) {
    const n = Math.ceil((to-from)*300), xyz: number[] = [], a = this.spot(0, 0), k = width/2/K;
    const row = (i: number) => {
      const u = i/n, f = from+(to-from)*u, l = (lane?.(u) ?? 0)+side/K, p = this.spot(f, l-k, a), left = [p.x, p.y+lift, p.z], q = this.spot(f, l+k, a);
      return [left, [q.x, q.y+lift, q.z]];
    };
    return { n, row, xyz, side: [] as number[], quad(i: number, skirt = false) {
      const [[a, b], [c, d]] = [row(i), row(i+1)];
      this.xyz.push(...a, ...b, ...d, ...a, ...d, ...c);
      if (!skirt) return;
      const down = (p: number[]) => [p[0], -.02, p[2]];
      this.side.push(...down(a), ...a, ...c, ...down(a), ...c, ...down(c), ...b, ...down(b), ...down(d), ...b, ...down(d), ...d);
    } };
  }
  shape(xyz: number[]) {
    const shape = new T.BufferGeometry();
    shape.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
    shape.computeVertexNormals();
    return shape;
  }

  load(track: Circuit) {
    if (this.set) {
      this.node.remove(this.set);
      this.set.traverse(node => { if (node instanceof T.Mesh) { node.geometry.dispose(); node.material.map?.dispose(); if (node.material !== this.road && node.material !== this.sea) node.material.dispose(); } });
    }
    this.track = track;
    this.runners = drivers.map((_, i) => ({ from: -.004-i*.017, to: 1, entry: 0, exit: 0, stop: false, lane: (i%2 ? 1 : -1)*5 }));
    const { index } = track, mood = moods[index], set = new Build();
    const cream = enamel(poster.cream, .45), red = enamel(poster.red, .3), ink = enamel(poster.ink, .5), bank = matte(index === 2 ? "#5b4a8f" : "#e7cf98"), land = matte(mood.land), brass = metal(poster.brass);
    this.sea.color.set(mood.sea);
    set.add(this.sea, block(13.7, .3, 8.7, 0), [0, -.17, 0]);

    // The island follows the circuit, one contour inside another.
    const loop = (grow: number) => Array.from({ length: 120 }, (_, i) => { const p = this.spot(i/120, grow); return new T.Vector2(p.x, p.z); });
    const outside = Math.abs(T.ShapeUtils.area(loop(12))) > Math.abs(T.ShapeUtils.area(loop(-12))) ? 1 : -1;
    const lift = (grow: number, paint: Paint, y: number) => {
      const ring = loop(outside*grow).map(p => new T.Vector2(clamp(p.x, -6.75, 6.75), clamp(p.y, -4.2, 4.2)));
      const shape = new T.ExtrudeGeometry(new T.Shape(ring), { depth: .1, bevelEnabled: false });
      shape.rotateX(Math.PI/2);
      set.add(paint, shape, [0, y, 0]);
    };
    lift(21, bank, .03);
    lift(17, land, .08);

    const road = this.strip(0, 1, 0, wide, .005), flat: number[][] = [[], []];
    for (let i = 0; i < road.n; i++) road.quad(i, true);
    set.add(this.road, this.shape(road.xyz)).add(bank, this.shape(road.side));
    for (const side of [-1, 1]) {
      const kerb = this.strip(0, 1, side*(wide/2+.035), .09, .022);
      for (let i = 0; i < kerb.n; i++) { kerb.xyz = flat[i>>1&1]; kerb.quad(i); }
      const slot = this.strip(0, 1, side*5*K, .022, .009);
      for (let i = 0; i < slot.n; i++) slot.quad(i);
      set.add(brass, this.shape(slot.xyz));
    }
    set.add(red, this.shape(flat[0])).add(cream, this.shape(flat[1]));
    const lane = this.strip(0, pitExit, 0, .42, .001, pitOffset);
    for (let i = 0; i < lane.n; i++) lane.quad(i, true);
    set.add(enamel("#59627a", .6), this.shape(lane.xyz)).add(bank, this.shape(lane.side));
    const grid = this.strip(0, 1, 0, wide, .012), checks: number[] = [];
    for (let i = 0; i < 2; i++) for (let j = 0; j < 8; j++) if ((i+j)%2) {
      const f = .0035*(i-1), w = wide/8/K, cell = [this.spot(f, (j-4)*w), this.spot(f, (j-3)*w), this.spot(f+.0035, (j-3)*w), this.spot(f+.0035, (j-4)*w)].map(p => [p.x, p.y+.012, p.z]);
      checks.push(...cell[0], ...cell[1], ...cell[2], ...cell[0], ...cell[2], ...cell[3]);
    }
    if (grid.n) set.add(cream, this.shape(checks));

    // Garage, gantry and grandstand beside the pit box.
    const box = this.spot(pitExit/2, 16), away = this.spot(pitExit/2, 30), stand = this.spot(pitExit/2, -22);
    this.pit.set(box.x, box.y, box.z);
    const spin: [number, number, number] = [0, box.turn, 0];
    set.add(red, block(2.3, .5, .46, .04), [away.x, .33, away.z], spin).add(cream, block(2.42, .08, .6, .02), [away.x, .62, away.z], spin);
    for (let i = 0; i < 6; i++) { const p = this.spot(pitExit/2+(i-2.5)*.0125, 23); set.add(ink, block(.27, .32, .1, .01), [p.x, .26, p.z], spin); }
    for (const [i, side] of [-1, 1].entries()) for (let k = 0; k < 3; k++) if (i) set.add(k%2 ? cream : red, block(2, .14, .16, .02), [stand.x+(stand.x-box.x)*.05*k*side, .16+k*.12, stand.z+(stand.z-box.z)*.05*k*side], spin);
    const posts = [-13, 13].map(l => this.spot(-.004, l));
    for (const p of posts) set.add(ink, drum(.035, 1.05, 8), [p.x, .52, p.z]);
    const [p, q] = posts;
    set.add(red, block(Math.hypot(p.x-q.x, p.z-q.z)+.16, .24, .1, .03), [(p.x+q.x)/2, 1.06, (p.z+q.z)/2], [0, -Math.atan2(q.z-p.z, q.x-p.x), 0]);
    this.crew.forEach((man, i) => { const s = this.spot(pitExit/2+(i%2 ? .011 : -.011), i < 2 ? 10.5 : 21.5); man.position.set(s.x, .17, s.z); });
    const exit = this.spot(pitExit+.012, 14);
    this.flag.position.set(exit.x, .1, exit.z);

    // Trees, or lit towers in the harbour, wherever the road is not.
    let seed = index+76;
    const random = () => (seed = seed*16807%2147483647)/2147483647, trees = mood.tree.map(c => index === 2 ? enamel("#241f52", .5) : matte(c)), glows = mood.tree.map(c => lamp(c, 1.5)), trunk = matte("#4b2c24");
    const line = Array.from({ length: 200 }, (_, i) => this.spot(i/200, 0)), clear: [number, number, number][] = [[box.x, box.z, 1], [away.x, away.z, 1.35], [stand.x, stand.z, 1.2]];
    const inside = loop(0);
    for (let i = 0, made = 0; i < 1500 && made < (index === 2 ? 46 : 64); i++) {
      const x = (random()-.5)*13, z = (random()-.5)*8, near = Math.min(...line.map(p => Math.hypot(p.x-x, p.z-z)));
      if (near < .52 || near > .86 && !within(inside, x, z) || clear.some(([a, b, r]) => Math.hypot(a-x, b-z) < r)) continue;
      clear.push([x, z, .34]);
      made++;
      const s = .7+random()*.6;
      if (index === 2) {
        const high = .35+random()*.85;
        set.add(trees[i%3], block(.3, high, .3, .02), [x, high/2, z]);
        for (let k = 0; k < high/.17-1; k++) set.add(glows[(i+k)%3], block(.31, .05, .17, 0), [x, .14+k*.17, z]).add(glows[(i+k+1)%3], block(.17, .05, .31, 0), [x, .14+k*.17, z]);
      } else if (index === 1) set.add(trunk, drum(.03, .2, 6), [x, .17, z]).add(trees[i%3], new T.IcosahedronGeometry(.2*s, 1), [x, .24+.17*s, z]);
      else set.add(trunk, drum(.03, .2, 6), [x, .15, z]).add(trees[i%5 ? i%2 : 2], new T.ConeGeometry(.19*s, .5*s, 9), [x, .2+.25*s, z]);
    }
    if (!index) for (const [x, z] of [[-6.1, 3.5], [5.9, 3.7], [6.2, -3.6], [-6.2, -3.5]]) set.add(cream, block(.5, .1, .2, .05), [x, .03, z]).add(red, new T.ConeGeometry(.17, .5, 3), [x+.03, .38, z], [0, .4, 0], [1, 1, .2]);
    if (index === 1) for (const [x, z, s] of [[-6, 3.2, 1], [6, -3.4, 1.2], [5.7, 3.5, .8], [-6.1, -3.3, 1.1]]) set.add(matte("#5a2946"), new T.ConeGeometry(.8*s, 1.2*s, 5), [x, .5*s, z]).add(cream, new T.ConeGeometry(.3*s, .45*s, 5), [x, .9*s, z]);
    this.node.add(this.set = set.group());
    for (const car of this.cars) car.hop.set(0);
  }

  wear(id: number, tire: Tire) {
    const car = this.cars[id];
    if (car.tire === tire) return;
    car.tire = tire;
    car.bands.emissive.set(compounds[tire].color);
    car.bands.color.set(compounds[tire].color);
  }
  aim(field: Timing[], next: Timing[]) { this.runners = phases(field, next, rounds[this.track.index].base); }
  promise(place?: number) {
    this.flag.visible = !!place;
    if (!place) return;
    const map = this.flagText.material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!;
    c.fillStyle = poster.gold; c.fillRect(0, 0, 200, 128);
    words(c, "P"+place, 96, 66, 124, poster.ink);
    map.needsUpdate = true;
  }
  puff(x: number, y: number, z: number, size: number, color: string) {
    const { at } = this.smoke, i = this.smoke.next = (this.smoke.next+1)%90;
    at.set([x, y, z, 0, size, .5+(i%7)*.09], i*6);
    this.spray.setColorAt(i, tint.set(color));
    if (this.spray.instanceColor) this.spray.instanceColor.needsUpdate = true;
  }
  frame(dt: number, time: number, t: number, water: number, facing: number) {
    this.t = t;
    this.phase = "racing";
    const line = this.order();
    let ahead = Infinity, side = 0;
    for (const i of line) {
      const { lane } = this.runners[i];
      this.room[i] = Math.min(0, ahead-(lane === side ? .031 : .017)-this.at[i]);
      ahead = this.at[i]+this.room[i];
      side = lane;
    }
    this.runners.forEach((a, i) => {
      const pit = a.stop && t >= a.entry && t < a.exit, car = this.cars[i];
      let s = a.from, lane = a.lane;
      if (t > 0 && t < a.entry) s = a.from*(1-t/a.entry);
      else if (t > 0 && t < a.exit) {
        const u = (t-a.entry)/(a.exit-a.entry), run = pit ? clamp(u*1.5, 0, .5)+clamp((u-2/3)*1.5, 0, .5) : u;
        s = run*pitExit;
        if (pit) {
          lane = pitOffset(run);
          car.hop.to = run === .5 ? 1 : 0;
          if (!i) this.phase = run === .5 ? "service" : "pit";
        }
      } else if (t > 0) {
        s = pitExit+(a.to-pitExit)*(t-a.exit)/(1-a.exit);
        car.hop.to = 0;
        if (!i && a.stop && t < a.exit+.38) this.phase = t < a.exit+.18 ? "exit" : "warming";
      }
      const moved = Math.abs(s-this.at[i]);
      this.at[i] = s;
      const spot = this.spot(s+(pit ? 0 : this.room[i]), lane, this.spots[i]), turn = turnTo(car.node.rotation.y, spot.turn, this.still ? 1 : Math.min(1, dt*22));
      const lift = Math.max(0, car.hop.step(dt))*.17;
      const glide = this.still ? 1 : Math.min(1, dt*26), { position } = car.node;
      position.set(position.x+(spot.x-position.x)*glide, spot.y+lift+.012, position.z+(spot.z-position.z)*glide);
      car.node.rotation.set(0, turn, spot.pitch, "YZX");
      if (!this.still && moved > .0006 && !pit && (i+Math.floor(time*30))%3 === 0)
        this.puff(spot.x-Math.cos(turn)*.38, spot.y+.05, spot.z+Math.sin(turn)*.38, water > 20 ? .1 : .035, water > 20 ? "#cfe6f7" : drivers[i].color);
    });
    const you = this.cars[0].node;
    this.halo.position.set(you.position.x, this.spots[0].y+.03, you.position.z);
    this.halo.scale.setScalar(this.still ? 1 : 1+.05*Math.sin(time*5));
    const phase = this.phase as Phase, busy = phase === "service" || phase === "pit";
    this.crew.forEach((man, i) => { man.scale.y = this.still ? 1 : 1+(busy ? .2 : .03)*Math.sin(time*(busy ? 17 : 3)+i*1.7); });
    this.flag.rotation.y = facing+(this.still ? 0 : Math.sin(time*2.4)*.12);
    if (phase === "service" && !this.still && Math.floor(time*24)%2) this.puff(this.pit.x+Math.sin(time*31)*.3, .25, this.pit.z+Math.cos(time*23)*.2, .06, "#ffd873");
    this.weather(dt, time, water);
  }
  weather(dt: number, time: number, water: number) {
    const { rain, spray, smoke: { at } } = this;
    this.road.roughness += ((water > 20 ? .16 : .62)-this.road.roughness)*Math.min(1, dt*2);
    const drops = water > 20 ? Math.round(water*2.4) : 0;
    rain.count = drops;
    for (let i = 0; i < drops; i++) {
      const fall = this.still ? (i*.37)%1 : (time*(1.5+i%5*.12)+i*.37)%1;
      rain.setMatrixAt(i, matrix.makeTranslation(((i*4.713)%13.4)-6.7, 4.6-fall*4.6, ((i*2.931)%8.6)-4.3));
    }
    if (drops) rain.instanceMatrix.needsUpdate = true;
    let count = 0;
    for (let k = 0; k < at.length; k += 6) {
      const life = at[k+5];
      if (!at[k+4]) continue;
      at[k+3] += dt;
      const u = at[k+3]/life;
      if (u >= 1) { at[k+4] = 0; matrix.makeScale(0, 0, 0); } else {
        const size = at[k+4]*(.4+out(u)*1.1)*(1-u*u);
        matrix.makeScale(size, size, size).setPosition(at[k], at[k+1]+u*.2, at[k+2]);
      }
      spray.setMatrixAt(k/6, matrix);
      count = k/6+1;
    }
    spray.count = Math.max(spray.count, count);
    spray.instanceMatrix.needsUpdate = true;
  }
  confetti(time: number) {
    const s = this.spots[0], a = time*37;
    this.puff(s.x+Math.sin(a)*1.6, .4+Math.abs(Math.sin(a*1.7))*1.7, s.z+Math.cos(a*1.3)*1.2, .12, [poster.gold, poster.red, poster.cream, "#5de0f0", "#5de4a5"][Math.floor(a)%5]);
  }
  order() { return Array.from(this.at.keys()).sort((a, b) => this.at[b]-this.at[a]); }
}
const matrix = new T.Matrix4(), tint = new T.Color();
function turnTo(from: number, to: number, k: number) {
  const off = Math.atan2(Math.sin(to-from), Math.cos(to-from));
  return from+off*k;
}
function within(ring: T.Vector2[], x: number, z: number) {
  let odd = false;
  for (let i = 0, j = ring.length-1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j];
    if (a.y > z !== b.y > z && x < (b.x-a.x)*(z-a.y)/(b.y-a.y)+a.x) odd = !odd;
  }
  return odd;
}
