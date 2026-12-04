// Scanning finds worlds; surveying them pays Science and cargo, and now
// and then the Drift answers back with a choice that changes the next move.

import { clamp, dist } from './rng.js';

export const SCAN_RANGE = 560;
export const SCAN_COST = 9;
export const SURVEY_RANGE = 120;
export const SURVEY_SECONDS = 1.8;

export function fireScanPulse(state) {
  const ship = state.ship;
  if (ship.energy < SCAN_COST || state.scanPulse) return false;
  ship.energy -= SCAN_COST;
  state.scanPulse = { x: ship.x, y: ship.y, r: 0, found: [] };
  return true;
}

export function stepScanPulse(state, dt) {
  const pulse = state.scanPulse;
  if (!pulse) return [];
  pulse.r += dt * 420;
  const found = [];
  for (const b of state.world.bodies) {
    if (!b.detected && dist(pulse.x, pulse.y, b.x, b.y) <= pulse.r) {
      b.detected = true;
      found.push(b);
    }
  }
  if (pulse.r > SCAN_RANGE) state.scanPulse = null;
  return found;
}

export function beginSurvey(state, body) {
  if (!body || body.surveyed || body.kind === 'star' || body.dock) return false;
  if (dist(state.ship.x, state.ship.y, body.x, body.y) - body.r > SURVEY_RANGE) return false;
  state.survey = { body, t: 0 };
  return true;
}

export function stepSurvey(state, dt) {
  const s = state.survey;
  if (!s) return null;
  if (dist(state.ship.x, state.ship.y, s.body.x, s.body.y) - s.body.r > SURVEY_RANGE + 30) {
    state.survey = null;
    return 'lost';
  }
  s.t += dt;
  if (s.t < SURVEY_SECONDS) return null;
  state.survey = null;
  return completeSurvey(state, s.body);
}

function completeSurvey(state, body) {
  const ship = state.ship;
  body.surveyed = true;
  ship.science += body.science;
  const gains = { science: body.science, cargo: null, fuel: 0, hull: 0 };
  if (body.resource === 'ice') { ship.cargo.ice += 2; ship.fuel = clamp(ship.fuel + 26, 0, 100); gains.cargo = '2 Ice'; gains.fuel = 26; }
  if (body.resource === 'alloy') { ship.cargo.alloy += 2; ship.hull = clamp(ship.hull + 14, 0, 100); gains.cargo = '2 Alloy'; gains.hull = 14; }
  if (body.resource === 'exotic') { ship.cargo.exotic += 1; gains.cargo = '1 Exotic'; }
  if (body.kind === 'volcanic world') { ship.hull = clamp(ship.hull - 7, 0, 100); gains.hull = -7; }
  return { body, gains };
}

const EVENTS = [
  {
    id: 'flare',
    text: 'A solar flare rolls off Veyra Prime toward the ship.',
    choices: [
      { label: '1 — Raise shields (-14 Energy)', apply: (s) => { s.ship.energy = clamp(s.ship.energy - 14, 0, 100); return 'Shields held. The flare painted the canopy gold.'; } },
      { label: '2 — Ride the flare (+8 Science, -8 Hull)', apply: (s) => { s.ship.science += 8; s.ship.hull = clamp(s.ship.hull - 8, 0, 100); return 'Rode the flare and logged rare particle data. Hull scorched.'; } },
    ],
  },
  {
    id: 'signal',
    text: 'A faint repeating signal, too regular to be natural.',
    choices: [
      { label: '1 — Trace it (-10 Fuel, +10 Science)', apply: (s) => { s.ship.fuel = clamp(s.ship.fuel - 10, 0, 100); s.ship.science += 10; return 'Traced to a buried relay older than the Drift charts.'; } },
      { label: '2 — Log and move on (+3 Science)', apply: (s) => { s.ship.science += 3; return 'Logged the bearing for the next cartographer.'; } },
    ],
  },
  {
    id: 'comet',
    text: 'A bright comet crosses the bow, shedding clean ice.',
    choices: [
      { label: '1 — Scoop the tail (+22 Fuel)', apply: (s) => { s.ship.fuel = clamp(s.ship.fuel + 22, 0, 100); s.ship.cargo.ice += 1; return 'Scoops full of comet ice. Tanks breathe easier.'; } },
      { label: '2 — Sample the nucleus (+9 Science)', apply: (s) => { s.ship.science += 9; return 'Nucleus sample secured: pristine, ancient, eloquent.'; } },
    ],
  },
];

export function maybeRaiseEvent(state, rng) {
  if (state.event) return null;
  if (rng() > 0.45) return null;
  const ev = EVENTS[Math.floor(rng() * EVENTS.length)];
  state.event = ev;
  return ev;
}

export function resolveEvent(state, index) {
  if (!state.event) return null;
  const choice = state.event.choices[index];
  if (!choice) return null;
  const outcome = choice.apply(state);
  state.event = null;
  return outcome;
}
