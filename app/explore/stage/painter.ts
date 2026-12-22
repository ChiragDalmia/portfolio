import * as T from "three";

type Pixels = { data: Uint32Array; w: number; h: number; version: number };
const view = new T.Matrix4(), all = new T.Matrix4(), one = new T.Matrix4(), copyAt = new T.Matrix4(), turn = new T.Matrix3();
const n = new T.Vector3(), key = new T.Vector3(-.45, .72, .53).normalize(), tint = new T.Color();
const solid = new WeakMap<T.BufferGeometry, T.BufferGeometry>(), pictures = new WeakMap<T.Texture, Pixels>();

function pixels(map: T.Texture) {
  let made = pictures.get(map);
  if (made?.version === map.version) return made;
  const c = map.image as HTMLCanvasElement, { data } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
  pictures.set(map, made = { data: new Uint32Array(data.buffer), w: c.width, h: c.height, version: map.version });
  return made;
}
function triangles(shape: T.BufferGeometry) {
  if (!shape.index) return shape;
  let made = solid.get(shape);
  if (!made) solid.set(shape, made = shape.toNonIndexed());
  return made;
}

// The same set drawn on a 2D canvas, with its own depth buffer, when there is no WebGL.
export class Painter {
  ctx: CanvasRenderingContext2D;
  canvas: HTMLCanvasElement;
  image!: ImageData;
  ink!: Uint32Array;
  near!: Float32Array;
  corners = new Float32Array(18);
  seen = new Map<T.Mesh, string>();
  baked = new Set<T.Mesh>();
  wait = 0;
  scenery?: { ink: Uint32Array; near: Float32Array; view: T.Matrix4 };
  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; this.ctx = canvas.getContext("2d", { alpha: false })!; }
  paint(scene: T.Scene, camera: T.PerspectiveCamera) {
    const { ctx, canvas: { width: w, height: h } } = this;
    if (this.image?.width !== w || this.image.height !== h) {
      this.image = ctx.createImageData(w, h);
      this.ink = new Uint32Array(this.image.data.buffer);
      this.near = new Float32Array(w*h);
      this.scenery = undefined;
    }
    scene.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const meshes: T.Mesh[] = [], idle = new Set<T.Mesh>();
    scene.traverseVisible(node => {
      if (!(node instanceof T.Mesh)) return;
      const paint = node.material as T.MeshStandardMaterial, look = [node.geometry.id, paint.map?.version, paint.color.getHex(), paint.emissive?.getHex(), paint.emissiveIntensity, node instanceof T.InstancedMesh && node.instanceMatrix.version, ...node.matrixWorld.elements].join();
      meshes.push(node);
      if (this.seen.get(node) === look) idle.add(node);
      this.seen.set(node, look);
    });
    // Whatever stands still is drawn once and kept behind the moving parts.
    const { baked } = this, more = idle.size > baked.size*2 || idle.size > baked.size && ++this.wait > 20;
    if (more || !this.scenery?.view.equals(view) || [...baked].some(node => !idle.has(node))) {
      this.wait = 0;
      this.ink.fill(0xff241009);
      this.near.fill(0);
      this.baked = idle;
      for (const node of idle) this.mesh(node, camera, w, h);
      this.scenery = { ink: this.ink.slice(), near: this.near.slice(), view: view.clone() };
    } else {
      this.ink.set(this.scenery.ink);
      this.near.set(this.scenery.near);
    }
    for (const node of meshes) if (!this.baked.has(node)) this.mesh(node, camera, w, h);
    ctx.putImageData(this.image, 0, 0);
  }
  mesh(node: T.Mesh, camera: T.PerspectiveCamera, w: number, h: number) {
    const p = this.corners;
    const paint = node.material as T.MeshStandardMaterial, many = node instanceof T.InstancedMesh, shape = triangles(node.geometry);
    const xyz = shape.getAttribute("position").array, normals = shape.getAttribute("normal").array, uvs = shape.getAttribute("uv")?.array;
    const glow = Math.min(1, paint.emissiveIntensity ?? 0), map = paint.map ? pixels(paint.map) : undefined, basic = paint instanceof T.MeshBasicMaterial;
    for (let copy = 0; copy < (many ? node.count : 1); copy++) {
      one.copy(node.matrixWorld);
      tint.copy(paint.color);
      if (many) { node.getMatrixAt(copy, copyAt); one.multiply(copyAt); if (node.instanceColor) node.getColorAt(copy, tint); }
      else if (!basic && paint.emissive.getHex()) tint.lerp(paint.emissive, glow);
      turn.getNormalMatrix(one);
      const e = all.multiplyMatrices(view, one).elements, lit = basic || paint.emissive.getHex() > 0 && glow > .3;
      const { r, g, b } = tint.convertLinearToSRGB();
      for (let i = 0; i < xyz.length; i += 9) {
        let behind = false;
        for (let k = 0; k < 3; k++) {
          const at = i+k*3, x = xyz[at], y = xyz[at+1], z = xyz[at+2], d = e[3]*x+e[7]*y+e[11]*z+e[15];
          if (d < camera.near) { behind = true; break; }
          p[k*6] = ((e[0]*x+e[4]*y+e[8]*z+e[12])/d+1)*w/2;
          p[k*6+1] = (1-(e[1]*x+e[5]*y+e[9]*z+e[13])/d)*h/2;
          p[k*6+2] = 1/d;
          if (lit) p[k*6+3] = 1;
          else { n.set(normals[at], normals[at+1], normals[at+2]).applyMatrix3(turn).normalize(); p[k*6+3] = .46+.6*Math.max(0, n.dot(key))+.1*Math.max(0, n.y); }
          if (map && uvs) { p[k*6+4] = uvs[(i/3+k)*2]*map.w/d; p[k*6+5] = (1-uvs[(i/3+k)*2+1])*map.h/d; }
        }
        if (!behind) this.fill(p, w, h, r*255, g*255, b*255, map);
      }
    }
  }
  fill(p: Float32Array, w: number, h: number, r: number, g: number, b: number, map?: Pixels) {
    const [x0, y0, z0, s0, u0, v0, x1, y1, z1, s1, u1, v1, x2, y2, z2, s2, u2, v2] = p, { ink, near } = this;
    const area = (x1-x0)*(y2-y0)-(y1-y0)*(x2-x0);
    if (area > -.02) return;
    const top = Math.max(0, Math.ceil(Math.min(y0, y1, y2)-.5)), bottom = Math.min(h-1, Math.floor(Math.max(y0, y1, y2)-.5));
    const left = Math.max(0, Math.ceil(Math.min(x0, x1, x2)-.5)), right = Math.min(w-1, Math.floor(Math.max(x0, x1, x2)-.5));
    const ax = (y1-y2)/area, bx = (y2-y0)/area;
    for (let y = top; y <= bottom; y++) {
      const Y = y+.5;
      let a = ((x1-left-.5)*(y2-Y)-(y1-Y)*(x2-left-.5))/area, c = ((x2-left-.5)*(y0-Y)-(y2-Y)*(x0-left-.5))/area;
      for (let x = left, at = y*w+left; x <= right; x++, at++, a += ax, c += bx) {
        const f = 1-a-c;
        if (a < 0 || c < 0 || f < 0) continue;
        const z = a*z0+c*z1+f*z2;
        if (z <= near[at]) continue;
        const s = a*s0+c*s1+f*s2;
        let R = r, G = g, B = b;
        if (map) {
          const tx = Math.min(map.w-1, (a*u0+c*u1+f*u2)/z|0), ty = Math.min(map.h-1, (a*v0+c*v1+f*v2)/z|0), ink = map.data[ty*map.w+tx];
          if (ink>>>24 < 100) continue;
          R = ink&255; G = ink>>8&255; B = ink>>16&255;
        }
        near[at] = z;
        R *= s; G *= s; B *= s;
        ink[at] = 0xff000000|(B > 255 ? 255 : B)<<16|(G > 255 ? 255 : G)<<8|(R > 255 ? 255 : R);
      }
    }
  }
}
