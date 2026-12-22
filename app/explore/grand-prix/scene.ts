import { InstancedMesh, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer, type BufferGeometry, type Material } from "three";
import type { GameHost } from "../host";
import { Cinema, emulated, look as picture } from "../cinema";
import { Particles } from "../particles";
import { LAMPS, Shadows, daylight, lightRig } from "../_city/daylight";
import { Mirror } from "../_city/mirror";
import { castMaterial, paintMaterial } from "../_city/rig";
import { heavens } from "../_city/sky";
import { carAt } from "./practice";
import { clamp, drivers, type Circuit } from "../circuit";
import type { Frame, Race } from "./drive";
import { ghostMaterial, glowMaterial, mirrorRig } from "./ground";
import { makeCar } from "./models";
import { makeScenery, position } from "./scenery";

// Gullwing Bay races into the evening sun, Maple Pass at breakfast and
// Lantern Harbour just after sunset, on a road still wet from the rain.
const moods = [
  { hour: 17.05, cover: .34, haze: .4, dust: "#d8bd8a" },
  { hour: 7.7, cover: .28, haze: .5, dust: "#b98a55" },
  { hour: 19.42, cover: .3, haze: .5, dust: "#8890b8" },
];
const confetti = ["#ffd042","#ef4a3c","#29ded0","#fff4dd","#ae8cff"];
const leaves = ["#e64a2c","#ff922c","#ffbc33"];

export function createView(canvas: HTMLCanvasElement, track: Circuit, solo: boolean, line: Race["line"],host?:GameHost,ghost?:number[]) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return null;
  const renderer = host?.borrow()??new WebGLRenderer({ canvas, context: gl, alpha: false });
  const small = host?.small ?? matchMedia("(pointer:coarse)").matches, fine = !small;
  const mood = moods[track.index], wet = track.index === 2;
  const scene = new Scene();
  const camera = new PerspectiveCamera(61,1,.25,1500);
  const light = { ...lightRig(), ...mirrorRig() }, plane = { value: 0 };
  const sky = heavens(light,fine,true), u = sky.uniforms;
  const day = daylight(light,mood.hour,{ cover: mood.cover, fog: 0, rain: 0, snow: 0 });
  u.trueSun.value.copy(day.real);
  u.cover.value = mood.cover;
  u.night.value = day.nightly;
  light.haze.value = mood.haze;
  light.wind.value = .9;
  light.wet.value = wet ? .8 : 0;
  scene.add(sky.dome,sky.water);
  const cinema = new Cinema(renderer,small,light), shadows = new Shadows(renderer,light,small), mirror = new Mirror(light);
  light.direct.value = cinema.capable ? 0 : 1;
  const scenery = makeScenery(scene,track,line,light,plane,small,host);
  sky.water.position.y = scenery.water;
  const particles = new Particles(scene,light,small ? 200 : 420);

  const power = { value: 4 }, coat = { ...light, gloss: { value: .95 }, flash: { value: new Vector3() } };
  const paint = paintMaterial(coat,{ RIG: 1 },fine), glow = glowMaterial(light,power), shade = castMaterial(light);
  const spirit = ghost?.length ? makeCar("#8bf2ff",ghostMaterial(light),glow) : undefined;
  if (spirit) {
    scene.add(spirit.group);
    spirit.brakes.visible = spirit.jets.visible = false;
  }
  const cars = (solo ? drivers.slice(0,1) : drivers).map(driver => makeCar(driver.color,paint,glow,shade));
  const casters = cars.map(({ body, wheels }) => [body,...wheels]);
  for (const car of cars) scene.add(car.group);

  let width = 0, height = 0, level = host?.quality.level ?? (emulated(gl) ? 5 : 0);
  function resize() {
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    camera.aspect = width/height;
    const ratio = Math.min(devicePixelRatio, 1.85, Math.sqrt((small ? 946000 : 1700000) / (width*height)))*[1,.86,.76,.7,.66,.6][level];
    renderer.setSize(Math.round(width * ratio),Math.round(height * ratio),false);
    camera.updateProjectionMatrix();
  }
  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const heart = new Vector3(), ahead = new Vector3(), options = picture();
  let lean = 0, surge = 0, lag = 0, clock = 0, jolt = 0, debt = 0, party = 0, rough = 0;

  // Smoke, dust, spray, sparks and leaves, all paid for from one budget.
  function kick(frame: Frame, dt: number) {
    const player = frame.cars[0], hit = frame.impact > jolt+.05;
    jolt = frame.impact;
    debt = Math.min(debt+dt*(small ? 30 : 60),4);
    const turns = Math.floor(debt);
    debt -= turns;
    frame.cars.forEach((car,i) => {
      if (car.speed < 6 || Math.abs(car.s-player.s) > 60) return;
      const p = track.sample(car.s-1.5), pace = car.speed/80, off = Math.abs(car.x) > 8.7;
      for (let k=0; k<turns; k++) {
        const side = Math.random()<.5 ? -1.04 : 1.04, [x,y,z] = position(p,car.x+side,.14);
        const drift = (n: number) => ({ vx: p.dx*car.speed*n+(Math.random()-.5)*1.4, vz: p.dz*car.speed*n+(Math.random()-.5)*1.4 });
        if (off) particles.add({ x, y, z, ...drift(.35), vy: 1+Math.random()*2, life: .8, size: .3, grow: 1.5, color: mood.dust, alpha: .5 });
        else if (car.slip > .22) particles.add({ x, y, z, ...drift(.3), vy: .7, life: .9, size: .3, grow: 1.5, color: wet ? "#c9d4ea" : "#eee9e2", alpha: Math.min(.55,car.slip) });
        else if (wet && Math.random() < pace*(i ? .5 : .85)) particles.add({ x, y, z, ...drift(.42), vy: 1.5+pace*2, life: .55, size: .16, grow: 1.5, color: "#b9c8ea", alpha: .2*pace, gravity: 2 });
        else if (track.index === 1 && Math.random() < pace*.16) particles.add({ x: x+(Math.random()-.5)*5, y, z: z+(Math.random()-.5)*5, ...drift(.4), vy: 1.5+Math.random()*2.5, life: 1.5, size: .1, shape: 2, spin: 6, gravity: 2.4, color: leaves[k%3], alpha: .95 });
        else if (car.speed > 62 && Math.random() < .018) spark(car.s,car.x,.12,5,car.speed);
      }
    });
    if (hit) {
      const side = Math.abs(player.x) > 8.6 ? Math.sign(player.x)*1.1 : 0;
      spark(player.s,player.x+side,.5,small ? 14 : 26,player.speed);
    }
    if (party > 0) {
      party -= dt;
      const p = track.sample(12);
      for (let k=0; k<(small ? 2 : 5); k++) {
        const [x,y,z] = position(p,Math.random()*19-9.5,8.8);
        particles.add({ x, y, z, vx: (Math.random()-.5)*5, vy: 1+Math.random()*3, vz: (Math.random()-.5)*5, life: 2.6, size: .13, shape: 2, spin: 9, gravity: 2.6, drag: 1.1, color: confetti[k%5], alpha: 1, floor: p.y+.05 });
      }
    }
  }
  function spark(s: number, x: number, h: number, count: number, speed: number) {
    const p = track.sample(s);
    const [px,py,pz] = position(p,x,h);
    particles.burst(count,(_,rand) => ({ x: px, y: py, z: pz, vx: p.dx*speed*(.4+rand()*.4)+(rand()-.5)*7, vy: 1+rand()*4, vz: p.dz*speed*(.4+rand()*.4)+(rand()-.5)*7,
      life: .25+rand()*.4, size: .03+rand()*.03, shape: 1, glow: 1, gravity: 12, drag: .8, color: "#ffb648", alpha: 1, floor: p.y+.03 }));
  }

  function draw(frame: Frame, reduced: boolean, shot = 0, phase = 0, dt = 0, intro = 0) {
    const player = frame.cars[0];
    clock += dt;
    light.time.value = reduced ? 0 : clock;
    if (scenery.wheel && !reduced) scenery.wheel.rotation.z = clock*.06;
    if (spirit && ghost) {
      const q = carAt(ghost,frame.time);
      spirit.group.visible = !!q && Math.abs(q.s-player.s) > .85;
      if (q) {
        const p = track.sample(q.s);
        spirit.group.position.set(...position(p,q.x,.015));
        spirit.group.rotation.set(Math.atan(p.slope),Math.atan2(-p.dx,-p.dz),0,"YXZ");
      }
    }
    rough = Math.abs(player.x) > 7.9 && player.speed > 8 ? 1 : Math.max(0,rough-dt*6);
    cars.forEach(({ group, body, wheels, jets, brakes }, i) => {
      const car = frame.cars[i], gap = car.s - player.s;
      group.visible = !i || (gap > (shot || intro ? -180 : -12) && gap < 270);
      if (!group.visible) return;
      const p = track.sample(car.s);
      group.position.set(...position(p,car.x,.015));
      const yaw = Math.atan2(car.side,Math.max(25,car.speed));
      group.rotation.set(Math.atan(p.slope), Math.atan2(-p.dx,-p.dz) - yaw*.65 - car.wheel*.035 - car.slip*car.wheel*.16,0,"YXZ");
      body.rotation.z = reduced ? 0 : car.roll * .055;
      body.rotation.x = reduced ? 0 : -car.load * .042;
      // The floor skims the road at speed and hammers over the kerbs.
      body.position.y = reduced ? 0 : Math.abs(car.x)<7.9 ? .006*Math.sin(car.s*1.7+i)*Math.min(1,car.speed/50) : .034*Math.sin(car.s*2);
      for (const wheel of wheels) {
        wheel.rotation.set(-car.s / .49, wheel.position.z < 0 ? -car.wheel * .22 : 0, 0, "YXZ");
      }
      jets.visible = !i && frame.boosting;
      jets.scale.z = 1 + .12*Math.sin(clock*48);
      brakes.visible = car.brake > .08;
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
    let distance = (portrait ? -9.35 : -8.25) - pace*.48 - (reduced ? 0 : surge*.7), side = x*.96 - sway;
    let y = (portrait ? 4.15 : 3.6) - pace*.34 + (reduced ? 0 : player.load*.22);
    // Keep the apex ahead without losing the car on a narrow screen.
    let look = portrait ? 3.6 : 13-Math.min(7,Math.abs(bend)*135);
    let aim = x*(portrait ? .96 : .73) + clamp(bend*28,-.92,.92), aimY = portrait ? 2.45 : 1.22;
    if (shot === 1) {
      distance = 8.6 - phase*2.2; side = x * .74 - 2.5; y = 2.1 - phase; look = -.8; aim = x; aimY = .8;
    } else if (shot === 2) {
      distance = -9; side = 4; y = 25 - phase*11; look = 3; aim = x; aimY = .5;
    } else if (shot === 3 || shot === 4) {
      // Crane up at the barrier to keep the whole car in frame on the outside line.
      const reach = portrait ? 8.2 : 5.5;
      distance = shot === 4 ? -5+phase*13 : -4.8 + phase*9.6;
      side = Math.min(9.5,x + reach);
      y = 1.65 + Math.max(0,x + reach - side);
      look = .25; aim = x; aimY = .75;
    } else if (intro > 0 && !reduced) {
      // Walk past the nose during the countdown and settle in behind.
      const k = intro*intro*(3-2*intro), clear = Math.min(1,intro*2.2);
      distance += (6.4-distance)*k; side += (x < 0 ? -1 : 1)*(portrait ? 3 : 4.4)*clear*clear*(3-2*clear);
      y += (1.35-y)*k; look += (-.6-look)*k; aim += (x-aim)*k; aimY += (.8-aimY)*k;
    }
    const cam = track.sample(s+distance);
    const target = track.sample(s+look);
    camera.position.set(...position(cam,side,y));
    if (!reduced && !shot) {
      camera.position.y += rough*.035*Math.sin(clock*71)+pace*pace*.012*Math.sin(clock*37);
      camera.position.x += rough*.025*Math.sin(clock*53);
    }
    camera.lookAt(...position(target,aim,aimY));
    if (!reduced && !shot) camera.rotateZ(lean*.018 + frame.impact*.05*Math.sin(clock*49));
    camera.fov = (portrait ? 69 : 51) + (intro ? 0 : pace*10) + (reduced ? 0 : surge*6);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sky.dome.position.copy(camera.position);
    light.eye.value.copy(camera.position);

    const here = track.sample(s);
    heart.set(...position(here,x,1));
    ahead.set(here.dx,0,here.dz);
    scenery.lamps.map(l => ({ l, d: Math.hypot(l[0]-heart.x-ahead.x*16,l[2]-heart.z-ahead.z*16) })).sort((a,b) => a.d-b.d).slice(0,LAMPS)
      .forEach(({ l },i) => light.lamps.value[i].set(l[0],l[1],l[2],.7));
    if (!reduced && dt) kick(frame,dt);
    particles.step(reduced ? 1 : dt);

    shadows.draw(scene,heart,ahead,scenery.still,moving(),1,level < 4,0);
    if (fine && level < 3) {
      plane.value = wet ? here.y : -1e3;
      mirror.draw(renderer,scene,camera,wet ? here.y : scenery.water,canvas.width,canvas.height);
    } else mirror.rest();
    if (!cinema.capable) {
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
      return;
    }
    options.bloom = level > 4 ? 0 : wet ? .85 : .5+day.golden*.16;
    options.knee = wet ? .66 : 1;
    options.occlude = fine && level < 3 ? .95 : 0;
    options.speed = reduced || small || level > 2 || shot ? 0 : clamp((player.speed-26)/54,0,1)*.055+surge*.035;
    options.sun = wet ? undefined : u.trueSun.value;
    options.shaft.set(.1,.07,.036).multiplyScalar(small || level > 2 ? 0 : day.golden);
    cinema.render(scene,camera,canvas.width,canvas.height,options,level < (small ? 3 : 2) ? 4 : level < 4 ? 2 : 0,clock);
  }
  function* moving() { for (const [i,car] of cars.entries()) if (car.group.visible) yield* casters[i]; }

  return {
    draw,
    cheer() { party = 1.7; },
    async ready() {
      cinema.allocate(canvas.width,canvas.height,4,fine);
      renderer.setRenderTarget(cinema.capable ? cinema.main! : null);
      const compiled = renderer.compileAsync(scene,camera);
      renderer.setRenderTarget(null);
      await compiled;
    },
    level,
    quality(next: number) { level = next; resize(); },
    dispose() {
      observer.disconnect();
      const materials = new Set<Material>(), geometries = new Set<BufferGeometry>();
      scene.traverse(node => {
        if (!(node instanceof Mesh)) return;
        if (node instanceof InstancedMesh) node.dispose();
        geometries.add(node.geometry);
        for (const m of [node.material,(node as Mesh & { shade?: Material }).shade]) if (m) materials.add(m as Material);
      });
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of scenery.textures) t.dispose();
      particles.dispose();
      cinema.dispose();
      shadows.dispose();
      mirror.dispose();
      if(!host)renderer.dispose();
      else renderer.renderLists.dispose();
    },
  };
}
export type View = NonNullable<ReturnType<typeof createView>>;
