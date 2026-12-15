import {
  BackSide, Color, DataTexture, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog,
  HemisphereLight, LineSegments, Mesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter,
  PerspectiveCamera, RedFormat, Scene, SphereGeometry, WebGLRenderer,
} from "three";
import { drivers, type Circuit } from "../circuit";
import type { Frame } from "./drive";
import { makeCar } from "./models";
import { makeScenery, position } from "./scenery";

const palettes = [
  ["#ffe9bd", "#73d6ff", "#1472d7"],
  ["#ffd6a0", "#ff9775", "#7356b3"],
  ["#ff97a4", "#684399", "#15194e"],
];

function sky(index: number) {
  const sphere = new SphereGeometry(740, 32, 40);
  const [haze, horizon, zenith] = palettes[index].map(c => new Color(c));
  const colors = [], color = new Color();
  const vertices = sphere.getAttribute("position");
  for (let i=0; i<vertices.count; i++) {
    const y = Math.max(0, vertices.getY(i)/740);
    if (y < .12) color.copy(haze).lerp(horizon,y/.12);
    else color.copy(horizon).lerp(zenith,Math.min(1,(y-.12)*2.3));
    colors.push(color.r,color.g,color.b);
  }
  sphere.setAttribute("color",new Float32BufferAttribute(colors,3));
  const dome = new Mesh(sphere,new MeshBasicMaterial({
    side: BackSide, vertexColors: true, depthWrite: false, fog: false,
  }));
  dome.renderOrder = -1;
  return dome;
}

export function createView(canvas: HTMLCanvasElement, track: Circuit) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
  const scene = new Scene();
  const camera = new PerspectiveCamera(61,1,.15,900);
  const gradient = new DataTexture(new Uint8Array([26,55,165,255]),4,1,RedFormat);
  gradient.minFilter = gradient.magFilter = NearestFilter;
  gradient.needsUpdate = true;
  const paint = new MeshToonMaterial({ gradientMap: gradient, vertexColors: true, side: DoubleSide });
  const flat = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const night = track.index === 2;
  const sun = new DirectionalLight(night ? "#ffe4fb" : "#fff1d3", 2.35);
  sun.position.set(-28,52,-34);
  const dome = sky(track.index);
  scene.fog = new Fog(palettes[track.index][0],night ? 105 : 135,night ? 455 : 530);
  scene.add(dome, sun, new HemisphereLight(night ? "#ccdaff" : "#dcf5ff", "#d39cb1", 1.65));
  makeScenery(scene,track,paint,flat);
  const cars = drivers.map(driver => makeCar(driver.color, paint, flat));
  for (const car of cars) scene.add(car.group);

  let width = 0, height = 0, quality = 1;
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    camera.aspect = width/height;
    const ratio = Math.min(devicePixelRatio, 1.75, Math.sqrt(1550000 / (width*height)));
    renderer.setSize(Math.round(width * ratio * quality),Math.round(height * ratio * quality),false);
    camera.updateProjectionMatrix();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  function draw(frame: Frame, reduced: boolean, shot = 0, phase = 0) {
    const player = frame.cars[0];
    cars.forEach(({ group, body, wheels, jets, brakes, outline }, i) => {
      const car = frame.cars[i];
      group.visible = !!car && Math.abs(player.s - car.s) < 340;
      if (!group.visible) return;
      const p = track.sample(car.s);
      group.position.set(...position(p,car.x,.015));
      const steer = i ? car.side/13 : frame.steer;
      group.rotation.set(Math.atan(p.slope), Math.atan2(-p.dx,-p.dz) - .087 * steer,0,"YXZ");
      body.rotation.z = reduced ? 0 : -steer * .045;
      body.rotation.x = frame.braking && !i ? -.04 : 0;
      for (const wheel of wheels) {
        wheel.rotation.set(-car.s / .49, wheel.position.z < 0 ? -steer * .24 : 0, 0, "YXZ");
      }
      jets.visible = !i && frame.boosting;
      brakes.visible = !i && frame.braking;
      outline.visible = Math.abs(player.s-car.s) < 36;
    });

    const portrait = camera.aspect < .9;
    const pace = reduced ? 0 : player.speed/82;
    const { s, x } = player;
    let distance = portrait ? -8.9 : -7.9, side = x*.93, y = portrait ? 3.95 : 3.5;
    // A shorter sight line keeps the chassis in the narrow portrait frustum on hairpins.
    let look = portrait ? 3 : 11, aim = x*(portrait ? .94 : .64), aimY = portrait ? 2.25 : 1.12;
    if (shot === 1) {
      distance = 8.6 - phase*2.2; side = x * .74 - 2.5; y = 2.1 - phase; look = -.8; aim = x; aimY = .8;
    } else if (shot === 2) {
      distance = -9; side = 4; y = 25 - phase*11; look = 3; aim = x; aimY = .5;
    } else if (shot === 3) {
      // Crane up at the barrier to keep the whole car in frame on the outside line.
      const reach = portrait ? 8.2 : 5.5;
      distance = -4.8 + phase*9.6;
      side = Math.min(9.5,x + reach);
      y = 1.65 + Math.max(0,x + reach - side);
      look = .25; aim = x; aimY = .75;
    }
    const cam = track.sample(s+distance);
    const target = track.sample(s+look);
    camera.position.set(...position(cam,side,y));
    camera.lookAt(...position(target,aim,aimY));
    if (!reduced && !shot) {
      camera.rotateZ(frame.steer*.022 + frame.impact*.034*Math.sin(frame.time*55));
    }
    camera.fov = (portrait ? 72 : 54) + pace*8 + (!reduced && frame.boosting ? 5 : 0);
    camera.updateProjectionMatrix();
    dome.position.copy(camera.position);
    renderer.render(scene,camera);
  }

  return {
    draw,
    reduceQuality() {
      if (quality <= .7) return;
      quality = Math.max(.7, quality - .15);
      resize();
    },
    dispose() {
      observer.disconnect();
      const materials = new Set<MeshBasicMaterial | MeshToonMaterial>();
      const geometries = new Set();
      scene.traverse(node => {
        if (node instanceof LineSegments) {
          node.geometry.dispose();
          node.material.dispose();
        }
        if (!(node instanceof Mesh)) return;
        materials.add(node.material);
        if (!geometries.has(node.geometry)) node.geometry.dispose();
        geometries.add(node.geometry);
      });
      for (const material of materials) {
        material.map?.dispose();
        material.dispose();
      }
      gradient.dispose();
      renderer.dispose();
    },
  };
}
