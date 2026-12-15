export const drivers = [
  { name: "You", color: "#ff4338" },
  { name: "Mira", color: "#29ded0" },
  { name: "Sol", color: "#ffca33" },
  { name: "Juno", color: "#ae8cff" },
  { name: "Ren", color: "#50acff" },
  { name: "Kit", color: "#ff82af" },
];
export const points = [10, 7, 5, 3, 2, 1];

export const circuits = [
  {
    name: "Gullwing Bay",
    tip: "Leave room for the long right turn after the bridge.",
    rise: 4,
    nodes: [[0,0],[110,0],[182,12],[216,58],[209,126],[151,166],[89,145],[34,103],[-19,105],[-79,162],[-155,177],[-211,136],[-208,61],[-148,8],[-84,0]],
  },
  {
    name: "Maple Pass",
    tip: "Brake early for the hairpin at the top of the pass.",
    rise: 11,
    nodes: [[0,0],[96,0],[147,-43],[211,-38],[238,17],[192,71],[104,89],[73,141],[109,189],[80,228],[2,213],[-24,119],[-78,98],[-137,154],[-204,143],[-238,64],[-205,-5],[-139,-38],[-77,-4]],
  },
  {
    name: "Lantern Harbour",
    tip: "Save boost for the straight past the waterfront towers.",
    rise: 3,
    nodes: [[0,0],[150,0],[226,21],[247,82],[205,124],[163,127],[136,191],[183,240],[151,285],[62,267],[13,186],[-48,186],[-99,252],[-193,227],[-242,165],[-217,109],[-145,101],[-112,67],[-118,24],[-88,0]],
  },
];

// Distances and lateral offsets are in metres. Both games use the same arc-length
// samples, so a car covers equal distances in equal time, even in a hairpin.
export function buildCircuit(index: number) {
  const course = circuits[index];
  const { nodes } = course;
  const curve = [{ x: 0, z: 0, s: 0 }];
  for (let i = 0; i < nodes.length; i++) {
    const node = (n: number) => nodes[(i + n + nodes.length) % nodes.length];
    const [a, b, c, d] = [node(-1), node(0), node(1), node(2)];
    for (let j = 1; j <= 48; j++) {
      const t = j / 48;
      const spline = (k: number) => b[k] + t * .5 * (
        c[k] - a[k] + t * (2*a[k] - 5*b[k] + 4*c[k] - d[k] +
        t * (3*(b[k] - c[k]) + d[k] - a[k]))
      );
      const x = spline(0), z = spline(1), last = curve[curve.length - 1];
      curve.push({ x, z, s: last.s + Math.hypot(x - last.x, z - last.z) });
    }
  }
  const length = curve[curve.length - 1].s;
  const size = Math.ceil(length / 2), step = length / size;
  let cursor = 1;
  const line = Array.from({ length: size }, (_, i) => {
    const s = i * step;
    while (curve[cursor].s < s) cursor++;
    const p = curve[cursor - 1], q = curve[cursor], t = (s - p.s) / (q.s - p.s);
    const angle = i / size * Math.PI * 2;
    return {
      x: p.x + t * (q.x - p.x), z: p.z + t * (q.z - p.z),
      y: course.rise * (Math.sin(angle * 2) + .32 * Math.sin(angle * 3)),
    };
  });
  const at = (n: number) => line[(n + size) % size];
  const samples = line.map((p, i) => {
    const a = at(i - 3), b = at(i + 3);
    const dx = (b.x - a.x) / (6 * step), dz = (b.z - a.z) / (6 * step);
    const slope = (b.y - a.y) / (6 * step);
    const bend = (dx * (b.z + a.z - 2*p.z) - dz * (b.x + a.x - 2*p.x)) / (9 * step * step);
    return { ...p, dx, dz, slope, bend };
  });
  function sample(s: number) {
    const u = ((s / step) % size + size) % size, i = Math.floor(u);
    const a = samples[i], b = samples[(i + 1) % size], t = u - i;
    return {
      x: a.x + (b.x-a.x)*t, y: a.y + (b.y-a.y)*t, z: a.z + (b.z-a.z)*t,
      dx: a.dx + (b.dx-a.dx)*t, dz: a.dz + (b.dz-a.dz)*t,
      slope: a.slope + (b.slope-a.slope)*t, bend: a.bend + (b.bend-a.bend)*t,
    };
  }
  const xs = line.map(p => p.x), zs = line.map(p => p.z);
  const left = Math.min(...xs), top = Math.min(...zs);
  const width = Math.max(...xs) - left, height = Math.max(...zs) - top;
  const scale = Math.min(320 / width, 180 / height);
  function map(s: number) {
    const p = sample(s);
    return [180 + (p.x - left - width/2)*scale, 110 + (p.z - top - height/2)*scale];
  }
  const path = "M" + Array.from({ length: 160 }, (_, i) =>
    map(length * i / 160).map(Math.round).join(",")
  ).join("L") + "Z";
  return { ...course, index, length, samples, step, sample, map, path };
}

export type Circuit = ReturnType<typeof buildCircuit>;
export type Result = { order: number[]; time: number; bestLap: number };

export function standings(results: Result[]) {
  return drivers.map((driver, id) => {
    const ranks = results.map(r => r.order.indexOf(id));
    const total = ranks.reduce((sum, rank) => sum + points[rank], 0);
    return { ...driver, id, total, best: Math.min(...ranks, drivers.length), last: ranks.at(-1) ?? id };
  }).sort((a, b) => b.total - a.total || a.best - b.best || a.last - b.last);
}

export function clock(seconds: number) {
  const ms = Math.round(seconds * 1000);
  return `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2,"0")}.${String(ms % 1000).padStart(3,"0")}`;
}

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}
