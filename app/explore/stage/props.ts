import * as T from "three";
import { Build, block, drum, enamel, metal, paper, poster, sheet, words } from "./build";
// The hanging enamel sign that leads out of every game.
export function wayOut(text: string) {
  const node = new T.Group(), plank = new Build(), brass = metal(poster.brass);
  plank.add(brass, block(2.5, .92, .12, .06), [0, 0, 0]);
  for (const x of [-.95, .95]) plank.add(brass, drum(.03, .9, 8), [x, .85, 0]);
  const sign = sheet(2.36, .78, paper(500, 165, (c, w, h) => {
    c.fillStyle = poster.cream; c.fillRect(0, 0, w, h);
    c.fillStyle = poster.red; c.beginPath(); c.moveTo(16, h/2); c.lineTo(74, 26); c.lineTo(74, h-26); c.fill();
    words(c, text.toUpperCase(), 92, h/2, 138, poster.ink, "left", w-112);
  }));
  sign.position.z = .07;
  node.add(plank.group(), sign);
  return { node, box: [2.5, 1, .2] as [number, number, number] };
}
export function needle() {
  const hand = new T.Group();
  hand.add(new Build().add(enamel(poster.red, .24), block(.09, .74, .05, .03), [0, .3, 0]).add(enamel(poster.ink), drum(.11, .1, 16), [0, 0, 0], [Math.PI/2, 0, 0]).group());
  return hand;
}
