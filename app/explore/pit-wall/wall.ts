import * as T from "three";
import { Build, ball, block, drum, enamel, lamp, matte, metal, paper, poster, sheet, turned, words, type Sheet } from "../stage/build";
import { needle, wayOut } from "../stage/props";
import { Spring, ease, pin, shot, span, type Grip, type Show, type Stage } from "../stage/stage";
import { drivers, type Circuit } from "../circuit";
import { moods, sky, travel } from "./backdrop";
import { compounds, paces, tires, type Pace, type Timing, type Tire } from "./strategy";
import { Table, type Phase, type Running } from "./table";

export type Board = { place: number; lap: number; laps: number; note: string; tire: Tire; life: number; after: number; box: boolean; grid: boolean };
const modes = Object.keys(paces) as Pace[];
const grey = "#8d97ad";

type Wheel = { node: T.Group; grip: T.Group; rise: Spring; spin: Spring; held?: T.Vector3 };

// The strategist's perch: a slot-car table under a travel poster, and a counter of things to grab.
export class Wall implements Show {
  stage: Stage;
  grips: Record<string, Grip> = {};
  door = shot([0, 13.5, 27], [0, .6, -1], 34);
  table: Table;
  desk = new T.Group();
  wheels = {} as Record<Tire, Wheel>;
  board = new T.Group();
  boardFace: Sheet;
  shove = new Spring(0, 260, 17);
  lever = new T.Group();
  throwing = new Spring(0, 420, 20);
  watch = new T.Group();
  hand = needle();
  pusher: T.Object3D;
  push = new Spring(0, 260, 18);
  pylon = new T.Group();
  slats: { face: Sheet; y: Spring; text: string }[] = [];
  days: { node: T.Group; face: Sheet; tip: Spring }[] = [];
  sheetNode = new T.Group();
  exit: ReturnType<typeof wayOut>;
  horn = new T.Group();
  hornLamp = lamp("#5de4a5", 0);
  sky: Sheet;
  key: T.SpotLight;
  rim: T.SpotLight;
  flying = { node: new T.Group(), t: 2, from: new T.Vector3(), rings: lamp("#ffffff", .7) };
  sink = new Spring(0, 90, 15);
  next?: Circuit;
  water = 0;
  t = 0;
  creep = 0;
  live = false;
  moving = false;
  length = 4.6;
  close = false;
  tempt?: Tire | "board";
  idle = 0;
  told = "";
  tall = false;
  full = new T.Object3D();
  onLap?: () => void;
  onSplit?: (place: number, phase: Phase, running: Running[]) => void;

  constructor(stage: Stage, track: Circuit, home: string) {
    this.stage = stage;
    const { scene } = stage, { desk } = this;
    const red = enamel("#b3231c", .4), cream = enamel(poster.cream, .4), ink = enamel(poster.ink, .42), brass = metal(poster.brass), steel = metal(poster.steel, .22), black = matte("#17181f"), dark = matte("#141a33");
    this.key = stage.light("#ffe0ae", 3.1, [-8, 17, 9], [0, 0, 0], .6);
    this.rim = stage.light("#7fd6ff", 1, [11, 9, -8], [0, 0, 0], .8, false);
    scene.add(new T.HemisphereLight("#9fb8ff", "#3a2430", .3));

    this.table = new Table(stage.reduced);
    this.table.load(track);
    scene.add(this.table.node);
    this.sky = sheet(1, 1, paper(1, 1, () => {}), { glow: true });
    scene.add(this.sky);
    const room = new Build();
    room.add(dark, block(80, .4, 50, 0), [0, -5.4, 0]).add(dark, block(80, 40, .4, 0), [0, 8, -14]);
    scene.add(room.group(false));

    // The counter: racing red with a chequered lip.
    const top = new Build();
    top.add(red, block(40, .5, 9, .1), [0, -.25, 4.4]).add(brass, block(40, .08, .1, .03), [0, .03, .06]);
    for (let i = 0; i < 120; i++) for (let j = 0; j < 2; j++) top.add((i+j)%2 ? cream : ink, block(.24, .02, .16, 0), [(i-59.5)*.24, .005, .24+j*.16]);
    desk.add(top.group());
    scene.add(desk);

    for (const tire of tires) this.wheels[tire] = this.wheel(tire, black, steel, brass);

    // The pit board, held out over the wall by its pole.
    const frame = new Build();
    frame.add(brass, block(2.36, 2.36, .12, .06), [0, 0, -.08]).add(ink, block(2.2, 2.2, .1, .03), [0, 0, -.03]).add(steel, drum(.06, 2.4, 10), [0, -2, -.1]).add(steel, drum(.05, 2.3, 10), [0, -.2, -.17], [0, 0, Math.PI/2]);
    this.boardFace = sheet(2.12, 2.12, paper(424, 424, c => { c.fillStyle = "#11131c"; c.fillRect(0, 0, 424, 424); words(c, "PIT", 212, 140, 190, poster.gold); words(c, "WALL", 212, 300, 190, poster.cream); }), { lit: .5 });
    this.boardFace.position.z = .03;
    this.board.add(frame.group(), this.boardFace);
    desk.add(this.board);
    this.grips.stay = { node: this.board, box: [2.4, 2.4, .3] };

    // Three notches for pace.
    const quadrant = new Build(), rod = new Build(), stand = new T.Group();
    quadrant.add(brass, block(1.5, .1, 2.1, .06), [0, .03, 0]).add(ink, block(.17, .11, 1.7, .03), [-.44, .04, 0]);
    rod.add(steel, drum(.08, .72, 14, .06), [0, .36, 0]).add(brass, drum(.13, .34, 16), [0, .1, 0], [0, 0, Math.PI/2]).add(cream, block(.5, .3, .3, .14), [0, .76, 0]);
    this.lever.add(rod.group());
    this.lever.position.set(-.44, .04, 0);
    const scale = sheet(.7, 1.7, paper(155, 425, (c, w, h) => {
      c.fillStyle = poster.brass; c.fillRect(0, 0, w, h);
      [["PUSH", poster.red], ["RACE", poster.cream], ["SAVE", "#5de4a5"]].forEach(([text, color], i) => { c.fillStyle = color; c.fillRect(6, 8+i*139, w-12, 130); words(c, text, w/2-3, 73+i*139, 66, poster.ink, "center", w-20); });
    }));
    scale.rotation.x = -Math.PI/2;
    scale.position.set(.3, .085, 0);
    stand.add(quadrant.group(), this.lever, scale);
    desk.add(stand);
    this.grips.pace = { node: stand, box: [1.6, 1.6, 2.4], shift: [0, .6, 0] };

    // The stopwatch: its face pauses, its red pusher skips.
    const body = new Build(), pusher = new T.Group();
    body.add(brass, drum(1.06, .24, 44), [0, 0, 0], [Math.PI/2, 0, 0]).add(brass, drum(.17, .3, 16), [0, 1.2, 0]).add(steel, new T.TorusGeometry(.26, .05, 8, 24), [0, 1.5, 0]);
    const dial = sheet(1.86, 1.86, paper(372, 372, (c, w) => {
      c.fillStyle = poster.cream; c.beginPath(); c.arc(w/2, w/2, w/2-2, 0, 7); c.fill();
      for (let i = 0; i < 60; i++) { const a = i*Math.PI/30, r = i%5 ? .43 : .39; c.strokeStyle = poster.ink; c.lineWidth = i%5 ? 3 : 9; c.beginPath(); c.moveTo(w/2+Math.cos(a)*w*r, w/2+Math.sin(a)*w*r); c.lineTo(w/2+Math.cos(a)*w*.47, w/2+Math.sin(a)*w*.47); c.stroke(); }
      words(c, "LAP", w/2-3, w*.72, 62, poster.ink);
    }), { clear: true });
    dial.position.z = .125;
    this.hand.position.z = .16;
    this.hand.scale.setScalar(1.08);
    pusher.add(new Build().add(brass, drum(.11, .5, 12), [0, -.1, 0]).add(enamel(poster.red, .24), block(1.36, .5, .3, .12), [0, .3, 0]).group());
    const skip = sheet(1.2, .36, paper(300, 90, (c, w, h) => { c.fillStyle = poster.red; c.fillRect(0, 0, w, h); words(c, "SKIP LAP", w/2-3, h/2, 78, poster.cream); }));
    skip.position.set(0, .3, .155);
    pusher.add(skip);
    pusher.position.set(0, -1.56, 0);
    this.watch.add(body.group(), dial, this.hand, pusher);
    this.pusher = pusher;
    desk.add(this.watch);
    this.grips.watch = { node: this.watch, box: [2.1, 2.3, .3], shift: [0, .1, 0] };
    this.grips.skip = { node: pusher, box: [1.4, .56, .3], shift: [0, .3, 0] };
    this.grips.all = { node: this.full, box: [0, 0, 0], full: true };

    // Timing sheet on its clip, the way out, and the sound horn.
    const pad = new Build();
    pad.add(enamel("#7a4a2b", .6), block(1.62, 2.06, .1, .06), [0, 0, 0]).add(steel, block(.7, .2, .14, .05), [0, 1, .06]);
    const lines = sheet(1.42, 1.76, paper(284, 352, (c, w, h) => {
      c.fillStyle = poster.cream; c.fillRect(0, 0, w, h);
      words(c, "TIMING", w/2-3, 44, 72, poster.red);
      for (let i = 0; i < 6; i++) { c.fillStyle = drivers[i].color; c.fillRect(22, 92+i*42, 16, 28); c.fillStyle = "#10142b"; c.fillRect(52, 101+i*42, 90+i%3*22, 10); c.fillRect(214, 101+i*42, 46, 10); }
    }));
    lines.position.set(0, -.08, .06);
    this.sheetNode.add(pad.group(), lines);
    this.exit = wayOut(home);
    const horn = new Build();
    horn.add(brass, turned([[.08, 0], [.1, .3], [.2, .55], [.52, .8], [.5, .82], [.17, .58], [0, .55]], 24), [0, 0, -.3], [Math.PI/2, 0, 0]).add(ink, block(.4, .5, .4, .06), [0, 0, -.45]);
    const bead = new T.Mesh(ball(.09, 12), this.hornLamp);
    bead.position.set(.4, .46, .3);
    this.horn.add(horn.group(), bead);
    scene.add(this.sheetNode, this.exit.node, this.horn);
    this.grips.timing = { node: this.sheetNode, box: [1.7, 2.2, .2] };
    this.grips.exit = this.exit;
    this.grips.sound = { node: this.horn, box: [1.1, 1.1, .8] };

    // The scoring tower. Its six slats change places with the cars.
    const tower = new Build();
    tower.add(ink, block(2.36, 3.36, .22, .06), [0, 0, -.16]).add(brass, block(2.5, .1, .3, .03), [0, 1.72, -.14]).add(brass, block(2.5, .1, .3, .03), [0, -1.72, -.14]);
    for (const x of [-.9, .9]) tower.add(ink, drum(.07, 3, 10), [x, -3, -.2]);
    this.pylon.add(tower.group());
    for (let i = 0; i < 6; i++) {
      const face = sheet(2.2, .5, paper(440, 100, c => { c.fillStyle = "#1c2440"; c.fillRect(0, 0, 440, 100); }), { lit: .38 });
      this.pylon.add(face);
      this.slats.push({ face, y: new Spring(1.38-i*.55, 170, 19), text: "" });
    }
    scene.add(this.pylon);

    for (let i = 0; i < 10; i++) {
      const node = new T.Group(), face = sheet(.86, .98, paper(172, 196, c => { c.fillStyle = poster.cream; c.fillRect(0, 0, 172, 196); }));
      const back = new T.Mesh(block(.94, 1.06, .07, .03), brass);
      back.position.set(0, .56, -.04);
      back.castShadow = true;
      face.position.set(0, .56, .002);
      node.add(back, face);
      this.days.push({ node, face, tip: new Spring(0, 200, 13) });
      scene.add(node);
    }
    this.grips.laps = { node: new T.Object3D(), box: [10, 1.3, .3], shift: [0, .6, 0] };
    scene.add(this.grips.laps.node);
    const loose = new Build();
    loose.add(black, new T.TorusGeometry(.42, .2, 12, 28)).add(this.flying.rings, new T.TorusGeometry(.42, .05, 6, 28), [0, 0, .18]);
    this.flying.node.add(loose.group());
    this.flying.node.visible = false;
    scene.add(this.flying.node);
  }

  wheel(tire: Tire, black: T.MeshStandardMaterial, steel: T.MeshStandardMaterial, brass: T.MeshStandardMaterial): Wheel {
    const node = new T.Group(), grip = new T.Group(), parts = new Build(), { color, label } = compounds[tire], band = lamp(color, .42), rack = new Build();
    band.color.set(color);
    parts.add(black, turned([[.44, -.27], [.74, -.29], [.82, -.2], [.84, 0], [.82, .2], [.74, .29], [.44, .27]], 40), [0, 0, 0], [Math.PI/2, 0, 0]);
    parts.add(band, new T.TorusGeometry(.63, .055, 8, 44), [0, 0, .27]);
    parts.add(steel, drum(.42, .3, 28), [0, 0, .02], [Math.PI/2, 0, 0]).add(brass, drum(.11, .12, 6), [0, 0, .2], [Math.PI/2, 0, 0]);
    for (let i = 0; i < 6; i++) parts.add(black, block(.1, .23, .04, .01), [Math.sin(i*Math.PI/3)*.26, Math.cos(i*Math.PI/3)*.26, .175], [0, 0, -i*Math.PI/3]);
    if (tire === "Inter" || tire === "Wet") for (let i = 0; i < 28; i++) { const a = i*Math.PI/14; parts.add(black, block(tire === "Wet" ? .09 : .05, .07, .5, 0), [Math.cos(a)*.84, Math.sin(a)*.84, 0], [0, 0, a+Math.PI/2]); }
    node.add(parts.group());
    node.position.set(0, .86, -.1);
    node.rotation.x = -.42;
    for (const x of [-.52, .52]) rack.add(steel, drum(.055, 1, 10), [x, .12, 0], [Math.PI/2, 0, 0]);
    const tag = sheet(1.56, .74, paper(390, 185, (c, w, h) => {
      c.fillStyle = color; c.fillRect(0, 0, w, h);
      c.fillStyle = poster.ink; c.fillRect(0, 108, w, 77);
      words(c, tire.toUpperCase(), w/2-4, 55, 116, poster.ink);
      words(c, label.replace(" · ", ", ").toUpperCase(), w/2-3, 147, 68, color, "center", w-14);
    }));
    tag.rotation.x = -Math.PI/2;
    tag.position.set(0, .02, 1.04);
    grip.add(rack.group(), node, tag);
    this.desk.add(grip);
    this.grips[tire] = { node: grip, box: [1.72, 1.7, 2], shift: [0, .7, .42] };
    return { node, grip, rise: new Spring(0, 240, 15), spin: new Spring(0, 60, 9) };
  }

  paint(track: Circuit) {
    const mood = moods[track.index], map = this.sky.material.map as T.CanvasTexture, canvas = map.image as HTMLCanvasElement;
    map.dispose();
    canvas.height = this.tall ? 1000 : 840;
    canvas.width = Math.round(canvas.height*this.sky.scale.x/this.sky.scale.y);
    travel(track.index, this.tall)(canvas.getContext("2d")!, canvas.width, canvas.height);
    map.needsUpdate = true;
    this.key.color.set(mood.key);
    this.key.intensity = mood.power;
    this.rim.color.set(mood.rim);
  }
  // The next round rises through the table once the last one has dropped.
  load(track: Circuit) {
    if (track.index === this.table.track.index) return;
    if (this.stage.reduced) { this.table.load(track); this.paint(track); this.stage.dirty = true; return; }
    this.next = track;
    this.sink.to = 1;
  }

  layout(aspect: number) {
    const tall = aspect < .95, k = Math.min(1, Math.max(0, (aspect-1.2)/.6)), near = Math.min(aspect, .58);
    const view = tall ? shot([0, 9.7/near, 11/near], [0, -.2, -1.75], 40) : shot([0, 8.9, 15.6+(1-k)*4], [0, .62, .1], 36.5);
    const edge = (y: number, z: number) => span(view, aspect, y, z);
    const place = (node: T.Object3D, x: number, y: number, z: number, s = 1) => { node.position.set(x, y, z); node.scale.setScalar(s); };
    this.table.node.rotation.y = tall ? -Math.PI/2 : Math.PI;
    this.table.node.position.set(0, 0, tall ? -3.6 : -1.1);
    this.sky.position.set(0, tall ? 3.2 : .15, tall ? -12.4 : -8.4);
    const broad = Math.min(44, Math.ceil(edge(5, this.sky.position.z)*2+2)), fresh = broad !== this.sky.scale.x || tall !== this.tall;
    this.sky.scale.set(broad, tall ? 11.3 : 10.5, 1);
    this.desk.position.set(0, .1, tall ? 4.2 : 4);
    this.desk.rotation.x = tall ? .42 : .46;
    const rim = edge(tall ? -.7 : -.3, tall ? 5.8 : 5.4), gap = tall ? rim/2 : 1.72;
    tires.forEach((tire, i) => place(this.wheels[tire].grip, (i-1.5)*gap-(tall ? 0 : .4), 0, tall ? 1.35 : 1.22, tall ? gap/1.86 : .87));
    if (tall) { place(this.board, -rim+1.62, 1.1, 5, 1.24); place(this.grips.pace.node, .32, 0, 5, 1.16); place(this.watch, rim-1.35, 1.35, 4.85, .92); }
    else { place(this.board, -rim+1.55, 1.2, 1.3, 1); place(this.grips.pace.node, 4.05, 0, 1.3, .95); place(this.watch, Math.min(rim-1.2, 6.9), 1.55, 1.3, .9); }
    this.board.rotation.x = this.watch.rotation.x = tall ? -.8 : -.62;
    const tuck = (name: string, axis: "x" | "y" | "z", side: "left" | "right" | "top" | "bottom", line: number) => pin(view, aspect, this.grips[name], axis, side, line);
    const wide = tall ? .955 : .98, low = tall ? -.965 : -.955;
    for (const name of ["stay", "watch"]) { tuck(name, "z", "bottom", name === "stay" ? low : low+(tall ? .065 : .13)); tuck(name, "x", name === "stay" ? "left" : "right", name === "stay" ? -wide : wide); }
    tuck("pace", "z", "bottom", low);
    if (!tall) for (const tire of tires) tuck(tire, "z", "bottom", low);
    this.shoveFrom = this.board.position.y;
    const back = tall ? -9.4 : -4.5, high = tall ? 6.6 : 3.55, side = edge(high, back);
    place(this.exit.node, -side+(tall ? 1.9 : 1.7), high+(tall ? 1 : .95), back, tall ? 1.4 : 1.12);
    place(this.sheetNode, side-1.2, high, back, tall ? 1.15 : 1.1);
    place(this.horn, side-(tall ? 3.4 : 2.9), high+(tall ? 1 : .75), back, tall ? 1.25 : 1);
    if (tall) place(this.pylon, -side+1.95, 2.75, back+1, 1.24); else place(this.pylon, -Math.min(side-1.5, 9.4), 1.2, -3.2, 1);
    tuck("exit", "y", "top", tall ? .965 : .95); tuck("exit", "x", "left", -wide);
    tuck("timing", "y", "top", tall ? .975 : .95); tuck("timing", "x", "right", wide);
    this.horn.position.x = this.sheetNode.position.x-(tall ? 1.85 : 1.75);
    tuck("sound", "y", "top", tall ? .965 : .95);
    this.daysAt = tall ? [side-3.3, 1, -9, 1.06] : [0, .3, -5.9, 1.12];
    this.tall = tall;
    if (fresh) this.paint(this.table.track);
    this.spread();
    return view;
  }
  shoveFrom = 0;
  daysAt: [number, number, number, number] = [0, 0, 0, 1];
  spread() {
    const n = this.days.filter(d => d.node.visible).length, [x, y, z, s] = this.daysAt, rows = this.tall ? 4 : 10;
    this.days.forEach(({ node }, i) => {
      const row = Math.floor(i/rows), wide = Math.min(rows, n-row*rows);
      node.position.set(x+(i%rows-(wide-1)/2)*1.04*s, y+(Math.ceil(n/rows)-1-row)*1.2*s, z+row*.12);
      node.scale.setScalar(s);
    });
    const { laps } = this.grips;
    laps.node.position.set(x, y, z);
    laps.box = [Math.min(rows, n)*1.04*s, 1.2*s*Math.ceil(n/rows), .3];
    laps.shift = [0, .6*s*Math.ceil(n/rows), 0];
  }
  forecast(water: number[], lap: number) {
    this.water = water[lap];
    this.days.forEach(({ node, face, tip }, i) => {
      node.visible = i < water.length;
      if (!node.visible) return;
      const map = face.material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!, now = i === lap;
      c.fillStyle = now ? poster.gold : i < lap ? "#8b8aa0" : poster.cream; c.fillRect(0, 0, 172, 196);
      words(c, "LAP "+(i+1), 84, 32, 48, i < lap ? "#10142b99" : poster.ink);
      c.globalAlpha = i < lap ? .45 : 1;
      sky(c, 86, 122, 118, water[i]);
      c.globalAlpha = 1;
      map.needsUpdate = true;
      tip.to = now ? 1 : 0;
      if (this.stage.reduced) tip.set(tip.to);
    });
    this.spread();
    this.stage.dirty = true;
  }
  write({ place, lap, laps, note, tire, life, after, box, grid }: Board) {
    const map = this.boardFace.material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!, w = 424;
    const order = box ? poster.red : grid ? "#3a4160" : poster.cream;
    c.fillStyle = "#11131c"; c.fillRect(0, 0, w, w);
    words(c, "P"+place, 18, 92, 196, poster.gold, "left");
    words(c, box ? "BOX" : "STAY", w-20, 58, box ? 98 : 82, order, "right");
    words(c, box ? "NOW" : "OUT", w-20, 134, box ? 98 : 82, order, "right");
    words(c, "LAP "+lap+"/"+laps, 18, 222, 86, poster.cream, "left");
    words(c, note, 18, 296, 60, grey, "left", w-40);
    c.fillStyle = "#2a3047"; c.fillRect(18, 348, w-36, 52);
    const label = tire.toUpperCase()+" "+Math.round(life)+"%", full = (w-36)*life/100;
    words(c, label, 30, 373, 52, poster.cream, "left");
    c.save();
    c.beginPath(); c.rect(18, 348, full, 52); c.clip();
    c.fillStyle = compounds[tire].color; c.fillRect(18, 348, full, 52);
    c.fillStyle = "#10142b80"; c.fillRect(18+(w-36)*after/100, 390, w, 10);
    words(c, label, 30, 373, 52, poster.ink, "left");
    c.restore();
    map.needsUpdate = true;
    this.stage.dirty = true;
  }
  rank(order: Running[], field: Timing[], pits: boolean) {
    order.forEach(({ id, gap, pit }, i) => {
      const slat = this.slats[id], note = pit && pits ? "PIT" : i ? "+"+gap.toFixed(1) : "LEAD", text = i+note+field[id].tire;
      slat.y.to = 1.38-i*.55;
      if (this.stage.reduced) slat.y.set(slat.y.to);
      if (slat.text === text) return;
      slat.text = text;
      const map = slat.face.material.map as T.CanvasTexture, c = (map.image as HTMLCanvasElement).getContext("2d")!;
      c.fillStyle = id ? "#1c2440" : poster.cream; c.fillRect(0, 0, 440, 100);
      c.fillStyle = drivers[id].color; c.fillRect(0, 0, 76, 100);
      words(c, String(i+1), 35, 52, 86, poster.ink);
      words(c, drivers[id].name.toUpperCase(), 90, 52, 78, id ? poster.cream : poster.ink, "left", 140);
      c.strokeStyle = compounds[field[id].tire].color; c.lineWidth = 13; c.beginPath(); c.arc(274, 50, 20, 0, 7);
      if (!id) { c.save(); c.strokeStyle = poster.ink; c.lineWidth = 21; c.stroke(); c.restore(); }
      c.stroke();
      words(c, note, 428, 52, 64, id ? "#ffd873" : "#b3231c", "right", 114);
      map.needsUpdate = true;
    });
    this.stage.dirty = true;
  }
  shift(pace: Pace, now = false) {
    this.throwing.to = (modes.indexOf(pace)-1)*-.5;
    if (now || this.stage.reduced) this.throwing.set(this.throwing.to);
  }
  sound(on: boolean) { this.hornLamp.emissiveIntensity = on ? 3 : 0; this.stage.dirty = true; }

  // Pick a tyre up, carry it, and let go over the table to fit it.
  carry(tire: Tire, dx: number, dy: number, phase: "start" | "move" | "end") {
    const wheel = this.wheels[tire], { camera } = this.stage, per = camera.position.distanceTo(wheel.grip.getWorldPosition(spot))*Math.tan(camera.fov*Math.PI/360)*2/this.stage.height/wheel.grip.scale.x;
    wheel.held = phase === "end" ? undefined : new T.Vector3(dx*per, -dy*per, 0).applyQuaternion(camera.quaternion).applyQuaternion(wheel.grip.getWorldQuaternion(turn).invert());
    return dy < -Math.min(90, this.stage.height*.11);
  }
  fit(tire: Tire, grid: boolean) {
    const wheel = this.wheels[tire], { flying, table } = this;
    wheel.held = undefined;
    if (this.stage.reduced) return;
    wheel.node.getWorldPosition(flying.from);
    wheel.rise.x = -1.6;
    flying.rings.color.set(compounds[tire].color);
    flying.rings.emissive.set(compounds[tire].color);
    flying.t = 0;
    flying.node.visible = true;
    table.cars[0].node.getWorldPosition(goal);
    if (!grid) table.node.localToWorld(goal.copy(table.pit));
  }
  swing() { this.shove.v = 7; }
  cheer() { this.party = 2.6; this.stage.shake(.5); }
  party = 0;

  // Run one lap from this field to the next. A held lap creeps until the call comes in.
  grid(field: Timing[], rolling: boolean) {
    this.t = 0;
    this.creep = rolling ? .02 : 0;
    this.told = "";
    field.forEach(car => this.table.wear(car.id, car.tire));
  }
  run(field: Timing[], next: Timing[], live: boolean) {
    this.table.aim(field, next);
    this.live = live;
    if (live) next.forEach(car => { if (!car.pitLoss) this.table.wear(car.id, car.tire); });
    this.after = next;
    this.stage.dirty = true;
  }
  after: Timing[] = [];
  skip() {
    this.live = false;
    if (this.close) { this.close = false; this.stage.fly(() => this.stage.home, .5); }
    this.onLap?.();
  }
  report(base: number) {
    const { table } = this, order = table.order(), phase = table.phase, beat = Math.floor(this.t*9), key = order.join("")+phase+beat;
    if (key === this.told) return;
    this.told = key;
    this.onSplit?.(1+order.indexOf(0), phase, order.map(id => ({ id, gap: (table.at[order[0]]-table.at[id])*base, pit: table.runners[id].stop && this.t >= table.runners[id].entry && this.t < table.runners[id].exit })));
  }
  near = () => {
    const { table, stage } = this, at = table.node.localToWorld(this.nearAt.at.copy(table.pit)), eye = stage.home.eye;
    this.nearAt.eye.copy(at).lerp(eye, this.tall ? .3 : .38);
    this.nearAt.eye.y -= this.tall ? 1.2 : .6;
    return this.nearAt;
  };
  nearAt = shot([0, 0, 0], [0, 0, 0], 33);
  base = 32;

  frame(dt: number, time: number) {
    const { reduced } = this.stage, { table } = this;
    let busy = false;
    this.idle += dt;
    if (this.live && this.moving) {
      const slow = table.phase === "service" && !reduced && this.length > 3 ? .34 : 1;
      this.t = reduced ? 1 : Math.min(1, this.t+dt/this.length*slow);
      busy = true;
    } else if (!this.live && this.creep && this.t < this.creep && !reduced) { this.t = Math.min(this.creep, this.t+dt*.006); busy = true; }
    this.sink.step(dt);
    if (this.next && this.sink.x > .97) { this.table.load(this.next); this.paint(this.next); this.next = undefined; this.sink.to = 0; }
    table.node.position.y = -this.sink.x*6;
    busy ||= !this.sink.still;
    table.frame(dt, time, this.t, this.water, -table.node.rotation.y);
    this.key.intensity += (moods[table.track.index].power*(this.water > 20 ? .66 : 1)-this.key.intensity)*Math.min(1, dt*2);
    busy ||= this.water > 20 && !reduced || table.smoke.at.some((v, i) => i%6 === 4 && v > 0);
    if (this.live) {
      this.report(this.base);
      const wants = !reduced && this.length > 3 && this.t > 0 && (table.phase === "pit" || table.phase === "service");
      if (wants !== this.close) { this.close = wants; this.stage.fly(wants ? this.near : () => this.stage.home, wants ? .5 : .8); }
      if (this.t === 1) { this.live = false; this.close = false; this.onLap?.(); }
    }
    if (table.phase === "service" || table.phase === "exit") for (const car of this.after) if (car.pitLoss) table.wear(car.id, car.tire);

    for (const tire of tires) {
      const wheel = this.wheels[tire], hint = this.tempt === tire && !reduced && this.idle > .8 ? Math.max(0, Math.sin((this.idle-.8)*3.2))**4 : 0;
      wheel.rise.to = this.queued === tire ? .55 : 0;
      const y = wheel.rise.step(dt)+hint*.22;
      spot.set(0, .86+y, -.1);
      if (wheel.held) wheel.node.position.copy(spot).add(wheel.held); else wheel.node.position.lerp(spot, reduced ? 1 : Math.min(1, dt*16));
      wheel.node.rotation.z = -wheel.node.position.x/.84+hint*.35;
      busy ||= !wheel.rise.still || !!wheel.held || hint > 0 || Math.abs(wheel.node.position.x) > .01;
    }
    this.throwing.step(dt);
    this.lever.rotation.x = this.throwing.x;
    this.shove.to = this.queued === "Stay out" ? .5 : 0;
    const lift = this.shove.step(dt), nod = this.tempt === "board" && !reduced && this.idle > 1.2 ? Math.max(0, Math.sin((this.idle-1.2)*3))**6*.12 : 0;
    this.board.position.y = this.shoveFrom+lift*.45+nod;
    this.board.rotation.z = lift*-.16;
    if (this.party > 0 && !reduced) { this.party -= dt; table.confetti(time); busy = true; }
    this.push.to = this.live ? 1 : 0;
    this.pusher.position.set(0, -.8-this.push.step(dt)*.76, -.14*(1-this.push.x));
    busy ||= !this.push.still;
    this.hand.rotation.z = -this.t*Math.PI*2;
    busy ||= !this.throwing.still || !this.shove.still || nod > 0;
    for (const { face, y } of this.slats) { face.position.y = y.step(dt); face.position.z = Math.min(.12, Math.abs(y.v)*.05)+.0; busy ||= !y.still; }
    for (const { node, tip } of this.days) { const k = tip.step(dt); node.rotation.x = -.12-k*.1; node.children[0].scale.setScalar(1+k*.1); node.children[1].scale.setScalar(1+k*.1); busy ||= !tip.still; }
    this.soar(dt);
    return busy || this.flying.node.visible;
  }
  queued?: Tire | "Stay out";
  soar(dt: number) {
    const { flying } = this;
    if (!flying.node.visible) return;
    flying.t += dt/.62;
    const k = Math.min(1, flying.t), u = ease(k);
    flying.node.position.lerpVectors(flying.from, goal, u);
    flying.node.position.y += Math.sin(u*Math.PI)*3;
    flying.node.rotation.set(-k*5, 0, k*3);
    flying.node.scale.setScalar(1.5-u*1.28);
    if (k < 1) return;
    flying.node.visible = false;
    this.table.cars[0].hop.v = 7;
    this.table.node.worldToLocal(spot.copy(goal));
    for (let i = 0; i < 9; i++) this.table.puff(spot.x+Math.sin(i)*.3, .2, spot.z+Math.cos(i)*.3, .09, "#fff1cf");
  }
}
const spot = new T.Vector3(), goal = new T.Vector3(), turn = new T.Quaternion();
