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
  const shifts = [0,16,26,36,47,59,71,88];
  let gear = 0, shift = -1;
  return {
    update(frame: Frame) {
      const { speed, throttle, slip, x, brake } = frame.cars[0], t = context.currentTime;
      if (speed > shifts[gear+1]) { gear++; shift = t; }
      if (speed < shifts[gear]-3) { gear--; shift = t; }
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
      cylinders.forEach(({tone}) => tone.stop());
    },
  };
}
