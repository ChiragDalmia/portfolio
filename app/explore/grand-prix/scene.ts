import {
  BackSide, Color, DataTexture, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog,
  HemisphereLight, LineSegments, Mesh, MeshBasicMaterial, MeshToonMaterial, NearestFilter,
  PerspectiveCamera, RedFormat, Scene, SphereGeometry, WebGLRenderer,
} from "three";
import type {GameHost} from "../host";
import { carAt } from "./practice";
import { clamp, drivers, type Circuit } from "../circuit";
import type { Frame, Race } from "./drive";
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

export function createView(canvas: HTMLCanvasElement, track: Circuit, solo: boolean, line: Race["line"],host?:GameHost,ghost?:number[]) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const renderer = host?.borrow()??new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: false });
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
  makeScenery(scene,track,paint,flat,line,host);
  const shade=ghost?.length?makeCar("#8bf2ff",new MeshBasicMaterial({color:"#72edff",transparent:true,opacity:.38,depthWrite:false}),new MeshBasicMaterial({transparent:true,opacity:.16,depthWrite:false})):undefined;
  if(shade){
    scene.add(shade.group);shade.outline.visible=false;
    shade.brakes.visible=false;shade.jets.visible=false;
  }
  const cars = (solo ? drivers.slice(0,1) : drivers).map(driver => makeCar(driver.color, paint, flat));
  for (const car of cars) scene.add(car.group);

  let width = 0, height = 0, quality = host?[1,.86,.76,.7,.66,.6][host.quality.level]:1;
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    camera.aspect = width/height;
    const ratio = Math.min(devicePixelRatio, 1.85, Math.sqrt((host?.small||!host&&matchMedia("(pointer:coarse)").matches?946000:1700000) / (width*height)));
    renderer.setSize(Math.round(width * ratio * quality),Math.round(height * ratio * quality),false);
    camera.updateProjectionMatrix();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  let lean = 0, surge = 0, lag = 0;
  function draw(frame: Frame, reduced: boolean, shot = 0, phase = 0, dt = 0) {
    const player = frame.cars[0];
    if(shade&&ghost){
      const q=carAt(ghost,frame.time);
      shade.group.visible=!!q&&Math.abs(q.s-player.s)>.85;
      if(q){
        const p=track.sample(q.s);
        shade.group.position.set(...position(p,q.x,.015));
        shade.group.rotation.set(Math.atan(p.slope),Math.atan2(-p.dx,-p.dz),0,"YXZ");
      }
    }
    cars.forEach(({ group, body, wheels, jets, brakes, outline }, i) => {
      const car = frame.cars[i];
      const gap = car.s - player.s;
      group.visible = !i || (gap > (shot ? -180 : -5) && gap < 270);
      if (!group.visible) return;
      const p = track.sample(car.s);
      group.position.set(...position(p,car.x,.015));
      const yaw = Math.atan2(car.side,Math.max(25,car.speed));
      group.rotation.set(Math.atan(p.slope), Math.atan2(-p.dx,-p.dz) - yaw*.65 - car.wheel*.035,0,"YXZ");
      body.rotation.z = reduced ? 0 : car.roll * .055;
      body.rotation.x = reduced ? 0 : -car.load * .042;
      body.position.y = reduced || Math.abs(car.x)<7.5 ? 0 : .032*Math.sin(car.s*2);
      for (const wheel of wheels) {
        wheel.rotation.set(-car.s / .49, wheel.position.z < 0 ? -car.wheel * .22 : 0, 0, "YXZ");
      }
      jets.visible = !i && frame.boosting;
      jets.scale.z = 1 + .055*Math.sin(frame.time*48);
      brakes.visible = car.brake > .08;
      outline.visible = Math.abs(gap) < 36;
    });

    const portrait = camera.aspect < .9;
    const pace = reduced ? .45 : player.speed/82;
    const { s, x } = player;
    const spring = 1-Math.exp(-dt*8);
    lean += (player.roll - lean) * spring;
    surge += (Number(frame.boosting) - surge) * spring;
    lag += (player.side - lag) * spring;
    const bend = line(s+12).bend;
    const sway = reduced ? 0 : clamp(lag*.065,-.52,.52);
    let distance = (portrait ? -9.35 : -8.25) - pace*.48, side = x*.96 - sway;
    let y = (portrait ? 4.15 : 3.6) - pace*.34 + (reduced ? 0 : player.load*.22);
    // Keep the apex ahead without losing the car on a narrow screen.
    let look = portrait ? 3.6 : 13-Math.min(7,Math.abs(bend)*135);
    let aim = x*(portrait ? .96 : .73) + clamp(bend*28,-.92,.92), aimY = portrait ? 2.45 : 1.22;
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
      camera.rotateZ(lean*.018 + frame.impact*.027*Math.sin(frame.time*49));
    }
    camera.fov = (portrait ? 69 : 51) + pace*10 + (reduced ? 0 : surge*4);
    camera.updateProjectionMatrix();
    dome.position.copy(camera.position);
    renderer.render(scene,camera);
  }

  return {
    draw,
    quality(level:number) {
      quality=[1,.86,.76,.7,.66,.6][level];resize();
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
      if(!host)renderer.dispose();
      else renderer.renderLists.dispose();
    },
  };
}
