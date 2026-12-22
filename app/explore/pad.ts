// One standard controller, for every screen outside the city streets.
export function controller() {
  try { return Array.from(navigator.getGamepads?.() ?? []).find(p => p?.connected && p.mapping === "standard") ?? undefined; }
  catch { return undefined; }
}

let quiet = 0;
export function rumble(strong: number, weak: number, ms: number, touch = false) {
  const now = performance.now();
  if (now < quiet) return;
  quiet = now + ms*.7;
  try {
    if (touch) { navigator.vibrate?.(Math.round(ms*Math.max(strong,weak*.5))); return; }
    void controller()?.vibrationActuator?.playEffect("dual-rumble",{ duration: ms, strongMagnitude: Math.min(1,strong), weakMagnitude: Math.min(1,weak) }).catch(() => {});
  } catch {}
}

const reachable = "button:not(:disabled),a[href],input,select,summary";
// The D-pad or stick moves focus, A presses, B goes back and Start pauses.
export function menus() {
  let raf = 0, next = 0, held = new Set<number>(controller()?.buttons.flatMap((b,i) => b.pressed ? [i] : []));
  const press = (root: HTMLElement, i: number) => {
    const racing = root.matches(".drive") && !root.querySelector(".shade");
    if (i === 9) { root.querySelector<HTMLElement>(racing ? ".pause" : ".go:not(:disabled)")?.click(); return; }
    if (i === 1) { root.querySelector<HTMLElement>(racing ? ".drive-actions .quiet" : ".shade .go,.back")?.click(); return; }
    if (racing) return;
    const key = root.querySelector<HTMLElement>(`[data-pad="${i}"]:not(:disabled)`);
    if (key) { key.click(); return; }
    const nodes = Array.from(root.querySelectorAll<HTMLElement>(reachable)).filter(n => n.getClientRects().length);
    const at = nodes.indexOf(document.activeElement as HTMLElement);
    if (i === 0) (nodes[at] ?? root.querySelector<HTMLElement>(".go") ?? nodes[0])?.click();
    const step = i === 12 || i === 14 ? -1 : i === 13 || i === 15 ? 1 : 0;
    if (!step || !nodes.length) return;
    const pull = new CustomEvent("pad", { cancelable: true, detail: i < 14 ? [0, step] : [step, 0] });
    if (at >= 0 && !nodes[at].dispatchEvent(pull)) return;
    const node = at < 0 ? root.querySelector<HTMLElement>(".go") ?? nodes[0] : nodes[(at+step+nodes.length)%nodes.length];
    node.focus({ focusVisible: true } as FocusOptions);
  };
  const poll = (now: number) => {
    raf = requestAnimationFrame(poll);
    const pad = controller(), root = document.querySelector<HTMLElement>(".theatre dialog[open]") ?? document.querySelector<HTMLElement>(".game,.theatre");
    if (!pad || !root) return;
    const down = new Set<number>();
    pad.buttons.forEach((b,i) => { if (b.pressed) down.add(i); });
    const [x=0,y=0] = pad.axes;
    if (Math.max(Math.abs(x),Math.abs(y)) > .6) down.add(Math.abs(y) > Math.abs(x) ? y < 0 ? 12 : 13 : x < 0 ? 14 : 15);
    for (const i of down) {
      const fresh = !held.has(i);
      if (!fresh && (i < 12 || i > 15 || now < next)) continue;
      next = now+(fresh ? 380 : 130);
      press(root,i);
    }
    held = down;
  };
  const start = () => { raf ||= requestAnimationFrame(poll); };
  addEventListener("gamepadconnected",start);
  if (controller()) start();
  return () => { cancelAnimationFrame(raf); removeEventListener("gamepadconnected",start); };
}
