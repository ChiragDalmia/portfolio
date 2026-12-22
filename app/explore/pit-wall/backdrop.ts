import { poster, type, words, type Brush } from "../stage/build";
import { circuits } from "../circuit";

export const moods = [
  { sea: "#1d8c93", land: "#4f9a5b", tree: ["#1f6f55", "#2f8f63", "#e8a53a"], key: "#ffe0ae", rim: "#7fd6ff", power: 3.1, name: "#fff1cf" },
  { sea: "#6d3350", land: "#b9683a", tree: ["#e2512c", "#f3a42f", "#c23a2c"], key: "#ffcf96", rim: "#ff9db4", power: 3, name: "#ffe1a6" },
  { sea: "#1d2a66", land: "#33467f", tree: ["#5de0f0", "#ff7fa8", "#ffc53d"], key: "#c9d4ff", rim: "#ff8fd0", power: 2.3, name: "#ffd873" },
];

function hills(c: Brush, w: number, h: number, base: number, tall: number, color: string, step: number, seed: number) {
  c.fillStyle = color;
  c.beginPath(); c.moveTo(0, h);
  for (let i = 0; i <= step; i++) c.lineTo(w*i/step, h*(base-tall*Math.abs(Math.sin(i*seed+seed*3))));
  c.lineTo(w, h); c.fill();
}
// Each round is a travel poster for the place, lettered across the sky.
export function travel(index: number, tall: boolean) {
  return (c: Brush, w: number, h: number) => {
    const skies = [["#0e5a72", "#1f8a94", "#7fc4b0", "#ffd98a", "#ff9d57"], ["#5c1f3f", "#933348", "#d2523f", "#f58a3c", "#ffc861"], ["#0b1033", "#141b52", "#2a2872", "#5a3489", "#a8468a"]][index];
    skies.forEach((color, i) => { c.fillStyle = color; c.fillRect(0, h*i*(tall ? .17 : .15), w, h); });
    const x = w*[.77, .24, .76][index], y = h*(tall ? [.76, .72, .24] : [.6, .55, .26])[index], r = h*[.25, .3, .13][index];
    c.fillStyle = index === 2 ? "#ffe9b5" : "#fff1cf";
    c.globalAlpha = .13;
    for (let i = 0; i < 24; i++) { const a = i*Math.PI/12; c.beginPath(); c.moveTo(x, y); c.arc(x, y, w, a, a+.13); c.fill(); }
    c.globalAlpha = 1;
    c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
    if (index === 0) {
      c.fillStyle = "#17737f"; c.fillRect(0, h*.7, w, h);
      c.fillStyle = "#fff1cf88";
      for (let i = 0; i < 40; i++) c.fillRect(x-r*1.5+Math.sin(i*7.1)*r*1.4, h*(.72+i*.007), 60+i%5*34, 4);
      for (const [sx, s] of [[.1, 1.1], [.53, .7], [.93, .85]]) {
        const X = sx*w, Y = h*.79, k = s*h*.34;
        c.fillStyle = "#fff1cf"; c.beginPath(); c.moveTo(X-k*.06, Y-k); c.quadraticCurveTo(X-k*.6, Y-k*.4, X-k*.5, Y); c.lineTo(X-k*.06, Y); c.fill();
        c.fillStyle = "#e8402f"; c.beginPath(); c.moveTo(X, Y-k*.95); c.quadraticCurveTo(X+k*.4, Y-k*.4, X+k*.44, Y); c.lineTo(X, Y); c.fill();
        c.fillStyle = poster.ink; c.beginPath(); c.moveTo(X-k*.6, Y+k*.05); c.lineTo(X+k*.55, Y+k*.05); c.lineTo(X+k*.36, Y+k*.2); c.lineTo(X-k*.44, Y+k*.2); c.fill();
      }
    } else if (index === 1) {
      hills(c, w, h, .74, .34, "#7a2744", 9, 1.9);
      hills(c, w, h, .84, .3, "#4d1a3a", 13, 2.7);
      hills(c, w, h, .95, .2, "#2f1230", 22, 1.31);
    } else {
      for (let i = 0; i < 80; i++) { c.fillStyle = "#fff1cfaa"; c.fillRect((i*263.7)%w, (i*97.3)%(h*.5), 3, 3); }
      let seed = 27;
      const random = () => (seed = seed*16807%2147483647)/2147483647;
      for (let i = 0; i < w; ) {
        const wide = 40+random()*80, high = h*(.16+random()*.34);
        c.fillStyle = "#0b0f2c"; c.fillRect(i, h-high-h*.12, wide, high+h);
        for (let a = h-high-h*.1; a < h; a += 18) for (let b = 8; b < wide-8; b += 15) if (random() > .6) { c.fillStyle = random() > .5 ? "#ffc53d" : "#5de0f0"; c.fillRect(i+b, a, 7, 9); }
        i += wide+6;
      }
      for (let k = 0; k < 2; k++) for (let i = 0; i <= 26; i++) {
        const X = w*i/26, Y = h*(.42+k*.12+.09*Math.sin(i/26*Math.PI*(3+k)));
        c.fillStyle = ["#ffc53d", "#ff6f61", "#5de0f0"][(i+k)%3];
        c.beginPath(); c.ellipse(X, Y+14, 13, 17, 0, 0, 7); c.fill();
        c.fillStyle = poster.ink; c.fillRect(X-6, Y-6, 12, 5);
      }
    }
    const name = circuits[index].name.toUpperCase(), X = w*(tall ? .5 : [.42, .6, .43][index]), Y = h*(tall ? .42 : .2);
    c.font = type(100);
    const size = Math.min(h*.27, w*(tall ? .78 : .53)/c.measureText(name).width*100);
    words(c, name, X+8, Y+9, size, "#10142b59");
    words(c, name, X, Y, size, moods[index].name);
  };
}
export function sky(c: Brush, x: number, y: number, s: number, water: number) {
  c.save();
  c.translate(x, y); c.scale(s, s);
  if (water <= 20) {
    c.fillStyle = "#f29a1f"; c.beginPath(); c.arc(water ? -.16 : 0, water ? -.12 : 0, .27, 0, 7); c.fill();
    c.strokeStyle = "#f29a1f"; c.lineWidth = .08; c.lineCap = "round";
    for (let i = 0; i < 8; i++) { const a = i*Math.PI/4, o = water ? -.16 : 0, p = water ? -.12 : 0; c.beginPath(); c.moveTo(o+Math.cos(a)*.36, p+Math.sin(a)*.36); c.lineTo(o+Math.cos(a)*.46, p+Math.sin(a)*.46); c.stroke(); }
  }
  if (water) {
    c.fillStyle = water > 65 ? "#2b3f78" : water > 20 ? "#5d7fb8" : "#c3d3e6";
    const Y = water > 20 ? -.12 : .12;
    c.beginPath(); c.arc(-.18, Y+.06, .17, 0, 7); c.arc(.04, Y-.06, .23, 0, 7); c.arc(.27, Y+.07, .16, 0, 7); c.roundRect(-.34, Y+.05, .76, .18, .09); c.fill();
  }
  if (water > 20) {
    c.strokeStyle = "#1f7fd0"; c.lineWidth = .075; c.lineCap = "round";
    for (let i = 0; i < (water > 65 ? 4 : 2); i++) { const X = water > 65 ? -.27+i*.19 : -.1+i*.24; c.beginPath(); c.moveTo(X, .22); c.lineTo(X-.08, .42); c.stroke(); }
  }
  c.restore();
}
