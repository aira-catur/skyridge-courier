// Skyridge Valley: a deterministic, hand-shaped world. The terrain height is a closed-form
// function of (x, z) — no noise tables, no assets — so the renderer, the collision check and
// the screenshot scenes all agree on exactly the same ridge lines, and the same flight
// always meets the same valley.

import { RING_COUNT, RING_RADIUS, VALLEY } from './config.js';

function ridgeRoll(z) {
  // The slow swell of the ridge line along the valley: two long sine swells combined.
  return 46 * Math.sin(z * 0.0016 + 1.2) + 30 * Math.sin(z * 0.0043) + 18 * Math.sin(z * 0.011 + 4.0);
}

export function terrainHeight(x, z) {
  const ax = Math.abs(x);
  if (ax <= VALLEY.floorHalfWidth) return 0;
  const t = Math.min(1, (ax - VALLEY.floorHalfWidth) / VALLEY.wallRun);
  const climb = t * t * (3 - 2 * t); // smoothstep up the wall
  // The two walls are not twins: the east wall (x > 0) stands a little taller.
  const side = x > 0 ? 1.12 : 0.94;
  return climb * (VALLEY.ridgeBase + ridgeRoll(z)) * side + 6 * Math.sin(z * 0.02 + ax * 0.05) * t;
}

export function riverCenter(z) {
  // The river that threads the meadow, wandering gently from side to side.
  return 34 * Math.sin(z * 0.0016) + 14 * Math.sin(z * 0.0052 + 1.7);
}

export function treeAt(hash) {
  // Cheap deterministic scatter: a hash decides whether a grid point grows a pine.
  const n = Math.sin(hash * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
}

const RING_LINE = [
  // The courier course: each ring hangs over the valley, swinging wider as they go.
  { dx: 0, alt: 118 },
  { dx: -58, alt: 138 },
  { dx: 52, alt: 104 },
  { dx: 96, alt: 158 },
  { dx: -104, alt: 128 },
  { dx: -30, alt: 178 },
  { dx: 74, alt: 112 },
  { dx: 0, alt: 96 },
];

export const RINGS = RING_LINE.map((r, i) => ({
  index: i,
  x: r.dx,
  y: r.alt,
  z: 760 + i * 660,
  radius: RING_RADIUS,
}));

export function ringState(ring, passedCount) {
  if (ring.index < passedCount) return 'passed';
  if (ring.index === passedCount) return 'next';
  return 'waiting';
}

export const CLOUDS = [];
for (let i = 0; i < 26; i++) {
  const a = treeAt(i * 3 + 40);
  const b = treeAt(i * 7 + 91);
  CLOUDS.push({
    x: (a - 0.5) * 1500,
    y: 300 + b * 150,
    z: 300 + i * 300 + a * 160,
    size: 60 + b * 90,
  });
}

export { RING_COUNT };
