import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export type XYZ = [number, number, number];
export type Paint = T.MeshStandardMaterial | T.MeshBasicMaterial;
export const poster = { ink: "#10142b", cream: "#fff1cf", gold: "#ffc53d", red: "#e8402f", brass: "#d9a441", steel: "#c9d3df" };

export const enamel = (color: string, roughness = .34) => new T.MeshStandardMaterial({ color, roughness });
export const metal = (color: string, roughness = .26) => new T.MeshStandardMaterial({ color, roughness, metalness: 1 });
export const matte = (color: string) => new T.MeshStandardMaterial({ color, roughness: .92 });
export const lamp = (color: string, power = 0) => new T.MeshStandardMaterial({ color: "#3a3126", emissive: color, emissiveIntensity: power, roughness: .4 });

export const block = (w: number, h: number, d: number, r = .05) =>
  r ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w/2.01, h/2.01, d/2.01)) : new T.BoxGeometry(w, h, d);
export const drum = (r: number, h: number, sides = 24, top = r) => new T.CylinderGeometry(top, r, h, sides);
export const ball = (r: number, detail = 20) => new T.SphereGeometry(r, detail, Math.ceil(detail*.6));
export const turned = (profile: [number, number][], sides = 28) => new T.LatheGeometry(profile.map(([x, y]) => new T.Vector2(x, y)), sides);
const matrix = new T.Matrix4(), turn = new T.Quaternion(), euler = new T.Euler(), place = new T.Vector3(), size = new T.Vector3();
// Still pieces are baked into one mesh per material, so a set stays under a few dozen draws.
export class Build {
  parts = new Map<Paint, T.BufferGeometry[]>();
  add(paint: Paint, shape: T.BufferGeometry, at: XYZ = [0, 0, 0], spin: XYZ = [0, 0, 0], scale: XYZ = [1, 1, 1]) {
    const piece = shape.index ? shape.toNonIndexed() : shape.clone();
    shape.dispose();
    for (const name of Object.keys(piece.attributes)) if (name !== "position" && name !== "normal") piece.deleteAttribute(name);
    piece.applyMatrix4(matrix.compose(place.set(...at), turn.setFromEuler(euler.set(...spin)), size.set(...scale)));
    const list = this.parts.get(paint);
    if (list) list.push(piece); else this.parts.set(paint, [piece]);
    return this;
  }
  group(cast = true) {
    const group = new T.Group();
    for (const [paint, list] of this.parts) {
      const mesh = new T.Mesh(mergeGeometries(list), paint);
      for (const piece of list) piece.dispose();
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    this.parts.clear();
    return group;
  }
}

export type Brush = CanvasRenderingContext2D;
export function paper(w: number, h: number, draw: (c: Brush, w: number, h: number) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d", { willReadFrequently: soft })!, w, h);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
export type Sheet = T.Mesh<T.PlaneGeometry, T.MeshStandardMaterial | T.MeshBasicMaterial>;
export function sheet(w: number, h: number, map: T.CanvasTexture, { glow = false, clear = false, lit = .2 } = {}): Sheet {
  const paint = glow ? new T.MeshBasicMaterial({ map, transparent: clear, alphaTest: clear ? .4 : 0 }) :
    new T.MeshStandardMaterial({ map, roughness: .88, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: lit, transparent: clear, alphaTest: clear ? .4 : 0 });
  const mesh = new T.Mesh(new T.PlaneGeometry(w, h), paint);
  mesh.receiveShadow = !glow;
  return mesh;
}
let face = "", soft = false;
// The city's display face, once it has loaded. Without WebGL the painter reads every sheet back.
export const type = (size: number) => `italic 800 ${size}px ${face || "Impact, sans-serif"}`;
export async function prepare(root: Element, flat: boolean) {
  soft = flat;
  face = getComputedStyle(root).getPropertyValue("--display").trim();
  if (face) await document.fonts.load(`italic 800 40px ${face}`).catch(() => {});
}
export function words(c: Brush, text: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = "center", max?: number) {
  c.font = type(size);
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillStyle = color;
  c.fillText(text, x, y+size*.03, max);
}
