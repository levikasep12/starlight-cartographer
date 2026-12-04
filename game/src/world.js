// The Veyra Drift: one star, twelve chartable worlds, two docks, drifting rock.
// Every world is worth reaching for a different reason: ice refuels, alloy
// repairs, exotics and anomalies pay the most Science, and the far worlds
// pay more because the route out there costs more fuel.

import { mulberry32, range, intRange, pick } from './rng.js';

export const WORLD_W = 3600;
export const WORLD_H = 2600;

const CATALOGUE = [
  { name: 'Veyra', kind: 'ringed giant', hue: 36, resource: 'exotic', science: 18, note: 'Amber rings of powdered gold-ice. The view alone is worth the burn.' },
  { name: 'Ondine', kind: 'ocean world', hue: 205, resource: 'ice', science: 12, note: 'A world-girdling sea under thin cloud. Skim ice here to refill tanks.' },
  { name: 'Kharum', kind: 'iron desert', hue: 14, resource: 'alloy', science: 12, note: 'Rust dunes over magnetite flats. Alloy veins sit right on the surface.' },
  { name: 'Pale Moth', kind: 'ice moon', hue: 190, resource: 'ice', science: 10, note: 'A small moon that sheds glittering frost from its southern vents.' },
  { name: 'Threnos', kind: 'volcanic world', hue: 4, resource: 'exotic', science: 20, note: 'Lava lakes breathe in slow rhythm. Rich, and it bites careless hulls.' },
  { name: 'Sable Reef', kind: 'asteroid reef', hue: 265, resource: 'alloy', science: 14, note: 'A slow river of dark rock. Careful flying pays in dense alloy.' },
  { name: 'The Listening Stone', kind: 'anomaly', hue: 300, resource: 'exotic', science: 26, note: 'A monolith that hums when scanned. Nobody knows who carved it.' },
  { name: 'Cindervale', kind: 'ash world', hue: 24, resource: 'alloy', science: 11, note: 'Grey plains under a permanent ember rain. Quiet, old, metallic.' },
  { name: 'Lumen Shoals', kind: 'gas shoals', hue: 160, resource: 'ice', science: 13, note: 'Bands of luminous gas where comet tails come to rest.' },
  { name: 'Ostrov', kind: 'garden world', hue: 120, resource: 'ice', science: 16, note: 'Green continents, white weather. The first garden world on this chart.' },
  { name: 'The Widow', kind: 'derelict', hue: 220, resource: 'exotic', science: 22, note: 'A colony ship that never arrived. Her logs still answer hails.' },
  { name: 'Far Lantern', kind: 'beacon world', hue: 48, resource: 'exotic', science: 24, note: 'A lighthouse world at the chart edge. Its beacon predates the Drift.' },
];

export function buildStarSystem(seed) {
  const rng = mulberry32(seed);
  const bodies = [];
  const cx = WORLD_W / 2, cy = WORLD_H / 2;

  bodies.push({
    id: 'star', name: 'Veyra Prime', kind: 'star', x: cx, y: cy, r: 64, hue: 44,
    resource: null, science: 0, note: 'The Drift star. Keep a respectful distance.',
    detected: true, surveyed: true, dock: false,
  });

  bodies.push({
    id: 'dock', name: 'Meridian Dock', kind: 'dock', x: cx - 340, y: cy + 210, r: 20, hue: 200,
    resource: null, science: 0, note: 'Home dock. Refuel here, and bring the chart home.',
    detected: true, surveyed: true, dock: true,
  });

  const spots = [
    [0.22, 0.30], [0.70, 0.22], [0.84, 0.55], [0.58, 0.78], [0.30, 0.72],
    [0.12, 0.58], [0.90, 0.18], [0.44, 0.14], [0.76, 0.84], [0.16, 0.12],
    [0.94, 0.78], [0.06, 0.88],
  ];
  CATALOGUE.forEach((entry, i) => {
    const [fx, fy] = spots[i];
    bodies.push({
      id: 'body-' + i,
      name: entry.name, kind: entry.kind,
      x: fx * WORLD_W + range(rng, -60, 60),
      y: fy * WORLD_H + range(rng, -60, 60),
      r: entry.kind === 'ringed giant' ? 46 : intRange(rng, 20, 34),
      hue: entry.hue, resource: entry.resource, science: entry.science,
      note: entry.note, detected: false, surveyed: false, dock: false,
      ringed: entry.kind === 'ringed giant',
      seed: intRange(rng, 1, 99999),
    });
  });

  const rocks = [];
  for (let i = 0; i < 46; i++) {
    rocks.push({
      x: range(rng, 80, WORLD_W - 80), y: range(rng, 80, WORLD_H - 80),
      vx: range(rng, -9, 9), vy: range(rng, -9, 9),
      r: range(rng, 7, 18), spin: range(rng, -0.6, 0.6), a: range(rng, 0, 6.28),
      seed: intRange(rng, 1, 9999),
    });
  }

  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({ x: range(rng, 0, WORLD_W), y: range(rng, 0, WORLD_H), s: range(rng, 0.6, 2.2), tw: range(rng, 0, 6.28) });
  }

  const nebulae = [];
  for (let i = 0; i < 9; i++) {
    nebulae.push({
      x: range(rng, 200, WORLD_W - 200), y: range(rng, 200, WORLD_H - 200),
      r: range(rng, 220, 460), hue: pick(rng, [230, 265, 200, 320, 180]),
    });
  }

  return { bodies, rocks, stars, nebulae, rngState: seed };
}

export function nearestBody(bodies, x, y, maxDist) {
  let best = null, bestD = maxDist;
  for (const b of bodies) {
    const d = Math.hypot(b.x - x, b.y - y) - b.r;
    if (d < bestD) { bestD = d; best = b; }
  }
  return best;
}
