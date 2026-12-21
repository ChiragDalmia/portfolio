import type { Frame } from "./drive";

// A firing pulse, its upper harmonics and filtered tire noise. Gear changes
// have hysteresis, so hovering at a shift point doesn't chatter.
export function motor(context: AudioContext) {
  const output = context.createGain(), intake = context.createBiquadFilter();
  output.gain.value = 0;
  intake.frequency.value = 420;
  intake.connect(output).connect(context.destination);
  const cylinders = [1, 2.01, 3.98].map((ratio,i) => {
    const tone = context.createOscillator(), gain = context.createGain();
    tone.type = i === 1 ? "triangle" : "sawtooth";
    gain.gain.value = [.095,.055,.022][i];
    tone.connect(gain).connect(intake);
    tone.start();
    return { tone, ratio };
  });

  const noise = context.createBufferSource(), tires = context.createGain(), band = context.createBiquadFilter();
  const buffer = context.createBuffer(1,context.sampleRate,context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i=0; i<data.length; i++) data[i] = Math.random()*2-1;
  band.type = "bandpass";
  band.Q.value = 1.3;
  tires.gain.value = 0;
  noise.buffer = buffer;
  noise.loop = true;
  noise.connect(band).connect(tires).connect(output);
  noise.start();
  // The nearest rival sings from its own side of the car, bent by doppler.
  const other = context.createOscillator(), growl = context.createBiquadFilter(), near = context.createGain(), pan = context.createStereoPanner();
  other.type = "sawtooth";
  growl.frequency.value = 520;
  near.gain.value = 0;
  other.connect(growl).connect(near).connect(pan).connect(output);
  other.start();
  const wind = context.createGain(), air = context.createBiquadFilter();
  air.type = "lowpass";
  wind.gain.value = 0;
  noise.connect(air).connect(wind).connect(output);
  function burst(pitch: number, level: number, length: number, type: OscillatorType = "sine") {
    const tone = context.createOscillator(), gain = context.createGain(), t = context.currentTime;
    tone.type = type;
    tone.frequency.setValueAtTime(pitch,t);
    tone.frequency.exponentialRampToValueAtTime(pitch*.4,t+length);
    gain.gain.setValueAtTime(level,t);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    tone.connect(gain).connect(output);
    tone.start(t);
    tone.stop(t+length);
  }
  const shifts = [0,16,26,36,47,59,71,88];
  let gear = 0, shift = -1, hit = 0, boost = false;
  return {
    update(frame: Frame) {
      const { speed, throttle, slip, x, brake } = frame.cars[0], t = context.currentTime;
      if (speed > shifts[gear+1]) { gear++; shift = t; burst(190,.1,.07,"square"); }
      if (speed < shifts[gear]-3) { gear--; shift = t; burst(120,.12,.09,"square"); }
      if (frame.impact > hit+.05) burst(130,.9,.28);
      if (frame.boosting && !boost) burst(900,.16,.4);
      hit = frame.impact;
      boost = frame.boosting;
      const rival = frame.cars.slice(1).reduce<typeof frame.cars[number] | undefined>((a,c) => !a || Math.abs(c.s-frame.cars[0].s) < Math.abs(a.s-frame.cars[0].s) ? c : a,undefined);
      if (rival) {
        const gap = rival.s-frame.cars[0].s, closing = speed-rival.speed;
        other.frequency.setTargetAtTime((96+rival.speed*2.3)*(1+Math.sign(gap)*Math.max(-.12,Math.min(.12,closing/90))),t,.05);
        near.gain.setTargetAtTime(.13*Math.min(1,rival.speed/8)/(1+gap*gap/90),t,.05);
        pan.pan.setTargetAtTime(Math.max(-1,Math.min(1,(rival.x-x)/(2.5+Math.abs(gap)*.25))),t,.05);
      }
      air.frequency.setTargetAtTime(240+speed*13,t,.1);
      wind.gain.setTargetAtTime((speed/80)**2*.2,t,.1);
      const rev = (speed-shifts[gear])/(shifts[gear+1]-shifts[gear]);
      const hz = 62 + Math.min(1, gear)*56 + rev*74 + throttle*16 + (frame.boosting ? 18 : 0);
      for (const { tone, ratio } of cylinders) tone.frequency.setTargetAtTime(hz*ratio,t,.038);
      intake.frequency.setTargetAtTime(300 + throttle*730 + speed*7,t,.055);
      const rough = Math.abs(x)>7.4;
      band.frequency.setTargetAtTime(rough ? 380 : 660 + slip*1600,t,.045);
      tires.gain.setTargetAtTime(Math.min(1,speed/18)*(.012 + speed*.00038 + .24*slip + .04*brake + (rough ? .17 : 0)),t,.035);
      output.gain.setTargetAtTime(t-shift < .07 ? .22 : .48 + throttle*.36,t,.024);
    },
    mute() { output.gain.setTargetAtTime(0,context.currentTime,.016); },
    dispose() {
      output.disconnect();
      noise.stop();
      other.stop();
      cylinders.forEach(({tone}) => tone.stop());
    },
  };
}
