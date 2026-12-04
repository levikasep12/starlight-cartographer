// The cartographer's ship: thrust, drift, brake and boost. Fuel is the
// route-planning resource, so thrust costs fuel and coasting is free.

import { clamp } from './rng.js';

export function createShip(x, y) {
  return {
    x, y, vx: 0, vy: 0, angle: -0.6,
    fuel: 100, hull: 100, energy: 100,
    science: 0, cargo: { ice: 0, alloy: 0, exotic: 0 },
    thrusting: false, boosting: false, braking: false,
    trail: [],
  };
}

const THRUST = 150;       // px/s^2
const BOOST_MULT = 1.9;
const BRAKE = 2.6;       // velocity damping per second while braking
const DRIFT_KEEP = 0.995; // coasting keeps almost all of its speed

export function stepShipPhysics(ship, input, dt) {
  ship.thrusting = false;
  ship.boosting = false;
  ship.braking = false;

  if (input.aimX !== null) {
    const want = Math.atan2(input.aimY - ship.y, input.aimX - ship.x);
    let diff = want - ship.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    ship.angle += clamp(diff, -4.2 * dt, 4.2 * dt);
  }

  if (input.thrust && ship.fuel > 0) {
    const boost = input.boost && ship.fuel > 4;
    const power = THRUST * (boost ? BOOST_MULT : 1);
    ship.vx += Math.cos(ship.angle) * power * dt;
    ship.vy += Math.sin(ship.angle) * power * dt;
    ship.fuel = clamp(ship.fuel - dt * (boost ? 3.4 : 1.5), 0, 100);
    ship.thrusting = true;
    ship.boosting = boost;
  }

  if (input.brake) {
    const keep = Math.max(0, 1 - BRAKE * dt);
    ship.vx *= keep; ship.vy *= keep;
    ship.braking = true;
  } else {
    ship.vx *= Math.pow(DRIFT_KEEP, dt * 60);
    ship.vy *= Math.pow(DRIFT_KEEP, dt * 60);
  }

  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  ship.energy = clamp(ship.energy + dt * 3.2, 0, 100);

  ship.trail.push({ x: ship.x, y: ship.y, hot: ship.thrusting });
  if (ship.trail.length > 90) ship.trail.shift();
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

// Rough fuel cost of a straight burn-and-coast trip, shown on the nav panel
// so the player can decide whether a far world is worth it yet.
export function estimateTripFuel(distancePx) {
  return Math.round(distancePx / 46);
}
