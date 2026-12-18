// Positions along a compressed 510 trip. The illustrated block and the
// entry test use the same boundary in local route coordinates.
export const block = [[.81,.03],[1.49,-.12],[1.6,.8],[.93,.97]];

export function inZone(x: number, y: number) {
  let inside = false;
  for (let i=0, j=block.length-1; i<block.length; j=i++) {
    const [a,b] = block[i], [c,d] = block[j];
    if ((b>y)!==(d>y) && x < a + (y-b)*(c-a)/(d-b)) inside = !inside;
  }
  return inside;
}

export const slugs = ["fleetview","quicture","hackcanada","now"];
export const gates = [.83,.15,.88];
export const clamp = (n: number,min=0,max=1) => Math.min(max,Math.max(min,n));
export const ease = (n: number) => clamp(n)**2*(3-2*clamp(n));
export const mix = (a: number,b: number,n: number) => a+(b-a)*n;

export type Point = { x:number; y:number };
export type Box = Point & { w:number; h:number };
export type Action = "activate" | "lift" | "drop" | "return" | "generic" | "specific" | number;

export function start(chapter: number, reduced=false) {
  return {
    chapter, reduced, step:0, time:0, age:0, value:0, goal:0, auto:false, settled:false,
    drag:null as Point | null, release:null as Point | null,
    lift:false, travel:0, speed:0, wrong:false,
  };
}
export type Play = ReturnType<typeof start>;

function advance(s: Play) {
  s.step++;
  s.age = 0;
  s.auto = false;
  s.settled = false;
  s.wrong = false;
  s.drag = null;
}

export function cleared(s: Play) {
  return s.step === [1,3,gates.length,6][s.chapter];
}

export function act(s: Play, input: Action) {
  if (cleared(s) || s.settled) return;
  if (s.chapter===0 || (s.chapter===3 && s.step<2)) {
    if (typeof input==="number") {
      s.auto = false;
      s.goal = clamp(input);
    } else if (input==="activate") {
      s.goal = 1;
      s.auto = true;
    }
  } else if (s.chapter===1) {
    if (input==="return" && s.step===1) {
      s.step = 0;
      s.drag = null;
    } else if (s.step<2 && input==="activate") {
      s.release=s.drag;
      advance(s);
    }
  } else if (s.chapter===2) {
    if (s.reduced) {
      if (input==="activate" || input===(s.step===1 ? "drop" : "lift")) {
        s.value = gates[s.step];
        s.travel = s.step+1;
        advance(s);
      }
    } else {
      if (input==="activate") s.lift = s.step!==1;
      if (input==="lift" || input==="drop") s.lift = input==="lift";
      if (s.lift) s.auto = true;
    }
  } else if (s.step===2 && input==="activate") advance(s);
  else if (s.step===4) {
    if (input==="specific") advance(s);
    else if (input==="generic") s.wrong = true;
  }
}

// A gate waits at the nose of the sled until it is within reach. Releasing
// the control changes the flight path, never the player's chance to finish.
function glide(s: Play, dt: number) {
  if (!s.auto || s.step>=gates.length) return;
  const offset = gates[s.step] - s.value;
  const near = ease((s.travel-s.step-.4)*2);
  const steering = mix(s.lift ? .96 : .02,gates[s.step],near*clamp(1-Math.abs(offset)*1.5));
  s.speed += ((steering-s.value)*22 - s.speed*7.2)*dt;
  s.value = clamp(s.value+s.speed*dt);
  s.travel = Math.min(s.step+1,s.travel+dt*.375);
  if (s.travel===s.step+1 && Math.abs(offset)<.23) {
    advance(s);
    s.auto = true;
  }
}

export function tick(s: Play, dt: number) {
  s.age += dt;
  if (!s.reduced) s.time += dt;
  if (cleared(s)) return;
  if (s.chapter===0 || (s.chapter===3 && s.step<2)) {
    const d = s.goal-s.value;
    const limit = s.auto ? dt*(s.chapter ? .68 : .38) : 1;
    s.value += s.reduced ? d : clamp(d,-limit,limit);
    if (s.chapter===0 && inZone(s.value,.5)) {
      advance(s);
    } else if (s.chapter===3 && s.value>=.985) {
      // Show the fitted phone layout and the completed animation, even
      // after a fast swipe or an End key. Don't carry that gesture forward.
      if (!s.settled) {
        s.goal = s.value = 1;
        s.settled = true;
        s.age = 0;
      } else if (s.age>=.73) {
        advance(s);
        s.goal = s.value = 0;
      }
    }
  } else if (s.chapter===1 && s.step===2) {
    s.value = s.reduced ? 1 : clamp(s.age/1.08);
    if (s.value===1) advance(s);
  } else if (s.chapter===2) {
    if (!s.reduced) glide(s,dt);
  } else if (s.chapter===3 && (s.step===3 || s.step===5) && s.age>1.9) advance(s);
}
