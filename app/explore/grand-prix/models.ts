import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler,
  Float32BufferAttribute, Group, IcosahedronGeometry, Matrix4, Mesh, Vector3, type ShaderMaterial,
} from "three";
import { MIRROR, MOVING, STILL, type Caster } from "../_city/daylight";

export type Point = [number, number, number];
const box = new BoxGeometry().toNonIndexed();
const cylinder = new CylinderGeometry(.5, .5, 1, 20).toNonIndexed();
const cone = new ConeGeometry(.5, 1, 7).toNonIndexed();
const ball = new IcosahedronGeometry(.5, 2);
const rock = new IcosahedronGeometry(.5);
const up = new Vector3(0, 1, 0);
const matrix = new Matrix4(), position = new Vector3(), tint = new Color();
const rotation = new Euler(0, 0, 0, "YXZ");

export const ink = "#10142b", ivory = "#fff9dd", red = "#ef3435", gold = "#ffd042";

const bytes = new Map<string, number[]>();
function dye(color: string) {
  let rgb = bytes.get(color);
  if (!rgb) {
    const hex = tint.set(color).getHex();
    bytes.set(color, rgb = [hex >> 16, hex >> 8 & 255, hex & 255]);
  }
  return rgb;
}

// Bake static shapes into one vertex-coloured draw call, without thousands of
// scene nodes. Primitives are centred at the origin and measured in metres.
// `mark` follows the city: 10 to 49 is glass, 50 and up glows after dark.
export class Batch {
  coords: number[] = [];
  colors: number[] = [];
  mark = 0;

  private ink(color: string, count: number) {
    const [r, g, b] = dye(color);
    for (let i = 0; i < count; i++) this.colors.push(r, g, b, this.mark);
  }

  triangle(color: string, a: Point, b: Point, c: Point) {
    this.coords.push(...a, ...b, ...c);
    this.ink(color, 3);
  }

  quad(color: string, a: Point, b: Point, c: Point, d: Point) {
    this.coords.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.ink(color, 6);
  }

  shape(kind: "box" | "round" | "cone" | "rock" | "ball", color: string, center: Point,
        dimensions: Point, yaw = 0, roll = 0, pitch = 0) {
    const geometry = { box, round: cylinder, cone, rock, ball }[kind];
    matrix.makeRotationFromEuler(rotation.set(pitch, yaw, roll));
    matrix.scale(position.set(...dimensions)).setPosition(...center);
    this.stamp(geometry, color);
  }

  beam(color: string, from: Point, to: Point, width: number, height = width) {
    const a = new Vector3(...from), b = new Vector3(...to);
    matrix.identity().lookAt(a, b, up).scale(position.set(width, height, a.distanceTo(b)));
    matrix.setPosition(a.lerp(b, .5));
    this.stamp(box, color);
  }

  private stamp(shape: BufferGeometry, color: string) {
    const pos = shape.getAttribute("position");
    for (let i = 0; i < pos.count; i++) {
      position.fromBufferAttribute(pos, i).applyMatrix4(matrix);
      this.coords.push(position.x, position.y, position.z);
    }
    this.ink(color, pos.count);
  }

  mesh(material: ShaderMaterial, shade?: ShaderMaterial, layer = MOVING) {
    return solid(this.coords, this.colors, material, shade, layer);
  }

  // Sectors let the camera and the sun skip everything out of sight.
  sectors(material: ShaderMaterial, shade?: ShaderMaterial, size = 130) {
    const parts = new Map<string, { coords: number[]; colors: number[] }>();
    const { coords, colors } = this;
    for (let i = 0; i < coords.length; i += 9) {
      const key = Math.floor(coords[i]/size)+","+Math.floor(coords[i+2]/size);
      let part = parts.get(key);
      if (!part) parts.set(key, part = { coords: [], colors: [] });
      for (let j = 0; j < 9; j++) part.coords.push(coords[i+j]);
      for (let j = 0, k = i/9*12; j < 12; j++) part.colors.push(colors[k+j]);
    }
    return [...parts.values()].map(p => solid(p.coords, p.colors, material, shade, STILL));
  }
}

function solid(coords: number[], colors: number[], material: ShaderMaterial, shade: ShaderMaterial | undefined, layer: number) {
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(coords, 3));
  geo.setAttribute("paint", new BufferAttribute(new Uint8Array(colors), 4, true));
  const mesh = new Mesh(geo, material) as Mesh<BufferGeometry, ShaderMaterial> & Caster;
  mesh.shade = shade;
  mesh.layers.enable(MIRROR);
  if (shade) mesh.layers.enable(layer);
  return mesh;
}

export function makeCar(color: string, paint: ShaderMaterial, glow: ShaderMaterial, shade?: ShaderMaterial) {
  const group = new Group(), hull = new Batch(), wheel = new Batch();
  const steel = "#64738c", rubber = "#1e2439";
  hull.shape("box", ink, [0,.24,.14], [1.91,.18,3.46]);
  hull.shape("box", color, [0,.55,.2], [1.02,.55,3.45]);
  hull.shape("ball", color, [0,.67,-.53], [1.08,.7,2.88]);
  // Tapered nose, racing stripe and front wing.
  hull.shape("box", color, [0,.51,-1.58], [.58,.38,1.74], 0, 0, -.16);
  hull.shape("box", ivory, [0,.713,-1.58], [.22,.025,1.73], 0, 0, -.16);
  hull.shape("box", ink, [0,.17,-2.2], [2.5,.16,.58]);
  hull.shape("box", color, [0,.29,-2.2], [2.52,.1,.44], 0, 0, -.2);
  hull.shape("box", ink, [0,.95,.1], [.84,.18,1.02]);
  hull.shape("ball", gold, [0,1.16,-.02], [.69,.67,.71]);
  hull.shape("round", ink, [0,1.19,-.1], [.73,.23,.7]);
  hull.shape("round", "#64d6f7", [0,1.245,-.125], [.72,.038,.68]);
  hull.shape("box", color, [0,1.14,.65], [.55,.78,.5]);
  hull.shape("round", color, [0,1.5,.65], [.55,.6,.53], 0, 0, Math.PI/2);
  hull.shape("box", ink, [0,1.5,.338], [.34,.24,.05]);
  hull.shape("ball", ivory, [0,1.52,.69], [.17,.52,1.06]);
  hull.shape("box", gold, [0,1.84,.63], [.41,.08,.15]);
  hull.shape("box", ink, [0,.52,1.96], [1.3,.54,.21]);
  hull.shape("box", "#ff1740", [0,.46,2.082], [.28,.19,.04]);
  for (let i=-3; i<=3; i++) hull.shape("box",ink,[i*.139,.28,2.12],[.038,.2,.27]);
  hull.shape("box", ink, [0,1.34,1.95], [2.12,.28,.37]);
  hull.shape("box", color, [0,1.535,1.95], [2.16,.125,.52]);
  hull.shape("box", ivory, [0,1.54,1.95], [.58,.13,.53]);
  // The stripes and the number are part of the wing, so they stay sharp
  // from track level and in a moving replay without shipping a decal atlas.
  for (const x of [-.7,.7]) {
    hull.shape("box",color,[x,1.345,2.147],[.57,.067,.015]);
    hull.shape("box",ivory,[x,1.284,2.147],[.57,.018,.015]);
  }
  if (color === "#ff4338") {
    for (const y of [1.25,1.34,1.43]) hull.shape("box",ivory,[-.09,y,2.15],[.15,.03,.013]);
    for (const [x,y] of [[-.03,1.39],[-.15,1.29]]) hull.shape("box",ivory,[x,y,2.15],[.03,.11,.013]);
    hull.shape("box",ivory,[.095,1.43,2.15],[.15,.03,.013]);
    hull.shape("box",ivory,[.113,1.342,2.15],[.038,.22,.013],0,-.42);
  }
  for (const k of [-1, 1]) {
    hull.shape("box", color, [k*.65,.56,.27], [.63,.51,1.64], k*-.08);
    hull.shape("box", ivory, [k*.953,.64,.27], [.049,.11,1.66], k*-.08);
    hull.shape("box", ink, [k*.7,.59,-.56], [.39,.32,.04], k*-.08);
    hull.shape("box", color, [k*1.22,.28,-2.2], [.07,.36,.72]);
    hull.shape("box", color, [k*1.04,1.32,1.95], [.105,.68,.62]);
    hull.shape("box", ink, [k*.31,.98,1.89], [.095,.83,.24]);
    hull.shape("box", steel, [k*.34,.58,2.1], [.2,.2,.19]);
    hull.shape("box", ink, [k*.34,.58,2.2], [.13,.13,.02]);
    hull.beam(ink, [k*.43,.97,.38], [k*.34,1.1,-.58], .075);
    hull.beam(ink, [k*.34,1.1,-.58], [0,1.08,-.69], .075);
    hull.beam(ink, [k*.35,.69,-.67], [k*.78,1,-.64], .05);
    hull.shape("box", color, [k*.81,1.01,-.64], [.28,.14,.17]);
    for (const z of [-1.48,1.42]) {
      hull.beam(ink, [0,.38,z-.34], [k*1.05,.48,z], .1);
      hull.beam(ink, [0,.62,z+.34], [k*1.05,.48,z], .09);
    }
    wheel.shape("round", ink, [k*.26,0,0], [.89,.07,.89], 0, Math.PI/2);
    wheel.shape("round", gold, [k*.30,0,0], [.72,.014,.72], 0, Math.PI/2);
    wheel.shape("round", rubber, [k*.31,0,0], [.65,.018,.65], 0, Math.PI/2);
    wheel.shape("round", steel, [k*.32,0,0], [.38,.034,.38], 0, Math.PI/2);
    wheel.shape("box", ink, [k*.34,0,0], [.03,.08,.38]);
  }
  hull.beam(ink, [0,1.08,-.69], [0,.78,-.82], .064);
  wheel.shape("round", rubber, [0,0,0], [.97,.5,.97], 0, Math.PI/2);
  for (const x of [-.175,.175]) wheel.shape("round", "#080c1e", [x,0,0], [.979,.032,.979], 0, Math.PI/2);
  const tire = wheel.mesh(paint, shade);
  const wheels = [-1, 1].flatMap(side => [-1.48, 1.42].map(z => {
    const w = tire.clone() as typeof tire;
    w.shade = shade;
    w.position.set(side*1.04, .49, z);
    return w;
  }));
  const body = hull.mesh(paint, shade);
  const light = new Batch();
  for (const k of [-1,1]) {
    light.shape("box","#ff123b",[k*.66,1.34,2.16],[.66,.11,.02]);
    light.shape("box","#fff6a3",[k*.66,1.34,2.173],[.58,.04,.02]);
  }
  light.shape("box","#ffcc98",[0,.46,2.11],[.24,.16,.02]);
  const brakes = light.mesh(glow);
  group.add(brakes, body, ...wheels);
  const plume = new Batch();
  for (const side of [-1,1]) {
    plume.shape("cone", "#38cdf9", [side*.34,.58,2.95], [.26,1.65,.26], 0, 0, Math.PI/2);
    plume.shape("cone", ivory, [side*.34,.58,2.59], [.27,.9,.27], 0, 0, Math.PI/2);
  }
  const jets = plume.mesh(glow);
  group.add(jets);
  return { group, wheels, body, jets, brakes };
}
