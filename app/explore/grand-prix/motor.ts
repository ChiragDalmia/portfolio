// The sound is synthesised locally and only starts after the player opts in.
export function motor() {
  const context = new AudioContext();
  const oscillator = context.createOscillator();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  oscillator.type = "sawtooth";
  filter.frequency.value = 520;
  gain.gain.value = 0;
  oscillator.connect(filter).connect(gain).connect(context.destination);
  oscillator.start();
  return {
    update(speed: number, boost: boolean, audible: boolean) {
      const t = context.currentTime;
      const gear = Math.min(5, Math.floor(speed/13));
      const pitch = 42 + speed*3.5 - 25*gear + (boost ? 38 : 0);
      oscillator.frequency.setTargetAtTime(pitch,t,.046);
      filter.frequency.setTargetAtTime(350 + speed*7,t,.065);
      gain.gain.setTargetAtTime(audible ? .042 : 0,t,.03);
    },
    close() { void context.close(); },
  };
}
