// The Lantern Isles: nine hand-placed islands, a ring course that
// weaves between them, and the home runway on Lantern Cay. Everything
// is deterministic data — the same dusk every flight.

import { WORLD } from "./config.js";

// x/z in metres (north is -z), r = shoreline radius, h = peak height.
export const ISLANDS = [
  { name: "Lantern Cay", x: 0, z: 0, r: 430, h: 26, kind: "home" },
  { name: "Ember Isle", x: -980, z: -1250, r: 380, h: 210, kind: "volcano" },
  { name: "Palm Sisters", x: 860, z: -980, r: 300, h: 64, kind: "palms" },
  { name: "Turtleback", x: -1450, z: -260, r: 340, h: 88, kind: "palms" },
  { name: "Gull Rock", x: 1320, z: 240, r: 250, h: 120, kind: "rock" },
  { name: "Mistral Atoll", x: -620, z: 1180, r: 460, h: 40, kind: "atoll" },
  { name: "Cinder Twins", x: 980, z: 1320, r: 320, h: 170, kind: "volcano" },
  { name: "Quiet Harbour", x: 60, z: -2050, r: 420, h: 96, kind: "palms" },
  { name: "Far Lantern", x: -1750, z: -1750, r: 280, h: 150, kind: "rock" },
];

// The ring course: a climbing weave north, a dive home. y = centre
// altitude, r = ring radius (generous early, tighter late).
export const RINGS = [
  { x: 0, y: 90, z: -620, r: 46 },
  { x: 420, y: 150, z: -1020, r: 42 },
  { x: 860, y: 120, z: -980, r: 40 },
  { x: 300, y: 230, z: -1560, r: 38 },
  { x: -420, y: 280, z: -1780, r: 36 },
  { x: -980, y: 320, z: -1250, r: 34 },
  { x: -1250, y: 210, z: -620, r: 32 },
  { x: -520, y: 120, z: -260, r: 30 },
];

// Islands the mail tour must buzz, in order, beacon altitude each.
export const TOUR_STOPS = [
  { island: "Palm Sisters", y: 130 },
  { island: "Quiet Harbour", y: 170 },
  { island: "Ember Isle", y: 300 },
  { island: "Turtleback", y: 150 },
  { island: "Mistral Atoll", y: 110 },
];

export function islandByName(name) {
  return ISLANDS.find((isle) => isle.name === name);
}

// Smooth island height: a cosine dome, flattened near the runway so
// Lantern Cay has a flat apron to land on.
export function terrainHeight(x, z) {
  let best = 0;
  for (const isle of ISLANDS) {
    const dx = x - isle.x;
    const dz = z - isle.z;
    const d = Math.hypot(dx, dz);
    if (d >= isle.r) continue;
    const t = d / isle.r;
    let h = isle.h * (0.5 + 0.5 * Math.cos(t * Math.PI));
    if (isle.kind === "volcano") h *= 0.55 + 0.45 * (1 - t) * (1 - t);
    if (isle.kind === "atoll") h *= 0.35 + 0.65 * Math.sin(t * Math.PI);
    if (isle.kind === "home") {
      // Flatten the runway strip and its approach.
      const onStrip = Math.abs(x - WORLD.runway.x) < 90 && Math.abs(z) < 420;
      if (onStrip) h = Math.min(h, 2);
    }
    if (h > best) best = h;
  }
  return best;
}

export function overRunway(x, z) {
  const rw = WORLD.runway;
  return (
    Math.abs(x - rw.x) <= rw.width / 2 + 6 &&
    Math.abs(z - rw.z) <= rw.length / 2
  );
}

// Deterministic pseudo-random from a seed, for palms, houses, stars:
// the same scatter every load, no assets needed.
export function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Decorations per island, generated once: palms on the shore ring,
// lantern houses near the water, a lighthouse on the home cay.
export const DECOR = (() => {
  const out = [];
  ISLANDS.forEach((isle, idx) => {
    const rnd = seeded(1234 + idx * 777);
    const palms = isle.kind === "rock" ? 4 : 16;
    for (let i = 0; i < palms; i++) {
      const a = rnd() * Math.PI * 2;
      const d = isle.r * (0.55 + rnd() * 0.35);
      const x = isle.x + Math.cos(a) * d;
      const z = isle.z + Math.sin(a) * d;
      if (isle.kind === "home" && Math.abs(x) < 90 && Math.abs(z) < 420) continue;
      out.push({ kind: "palm", x, z, lean: (rnd() - 0.5) * 0.5, s: 0.8 + rnd() * 0.7 });
    }
    const houses = isle.kind === "home" ? 9 : 5;
    for (let i = 0; i < houses; i++) {
      const a = rnd() * Math.PI * 2;
      const d = isle.r * (0.45 + rnd() * 0.3);
      const x = isle.x + Math.cos(a) * d;
      const z = isle.z + Math.sin(a) * d;
      if (isle.kind === "home" && Math.abs(x) < 110 && Math.abs(z) < 460) continue;
      out.push({ kind: "house", x, z, s: 0.8 + rnd() * 0.6, warm: rnd() });
    }
  });
  out.push({ kind: "lighthouse", x: 150, z: -330, s: 1, warm: 1 });
  out.push({ kind: "lighthouse", x: 1320, z: 240, s: 0.8, warm: 0.6 });
  return out;
})();

// Stars for the upper sky, fixed so the dusk never flickers.
export const STARS = (() => {
  const rnd = seeded(98765);
  return Array.from({ length: 140 }, () => ({
    x: rnd(),
    y: rnd() * 0.42,
    r: 0.6 + rnd() * 1.5,
    tw: rnd() * Math.PI * 2,
  }));
})();
