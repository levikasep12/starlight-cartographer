// Starlight Cartographer: boot, input, the game loop, collisions, the
// mission clock and the win/lose checks. Exploration pays Science; fuel
// makes every route a decision; the chart is only finished at the dock.

import { buildStarSystem, nearestBody, WORLD_W, WORLD_H } from './world.js';
import { createShip, stepShipPhysics, shipSpeed, estimateTripFuel } from './ship.js';
import { fireScanPulse, stepScanPulse, beginSurvey, stepSurvey, maybeRaiseEvent, resolveEvent, SURVEY_RANGE } from './survey.js';
import { makeCamera, followShip, drawScene } from './render.js';
import { updateResourceBar, setNavTarget, appendDiscoveryLog, showEvent, showOverlay, hideOverlay } from './hud.js';
import { synthScanPing, synthDiscoveryChime, synthHullThud, setThrustHum } from './audio.js';
import { applyShotScene } from './shots.js';
import { mulberry32, clamp, dist } from './rng.js';

const SCIENCE_GOAL = 120;
const SOL_SECONDS = 45;

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');

const world = buildStarSystem(seed);
const dock = world.bodies.find((b) => b.dock);
const state = {
  world,
  ship: createShip(dock.x + 70, dock.y - 40),
  cam: makeCamera(canvas),
  course: null,
  scanPulse: null,
  survey: null,
  event: null,
  sol: 1,
  solTimer: 0,
  paused: false,
  over: false,
  rng: mulberry32(seed * 31 + 5),
  time: 0,
  shotMode: Boolean(shot),
};
state.cam.x = state.ship.x - canvas.width / 2;
state.cam.y = state.ship.y - canvas.height / 2;

const input = { thrust: false, brake: false, boost: false, aimX: null, aimY: null };
const keys = new Set();

function screenToWorld(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  return [state.cam.x + sx / state.cam.zoom, state.cam.y + sy / state.cam.zoom];
}

canvas.addEventListener('mousemove', (e) => {
  const [wx, wy] = screenToWorld(e.clientX, e.clientY);
  input.aimX = wx; input.aimY = wy;
});

canvas.addEventListener('click', (e) => {
  const [wx, wy] = screenToWorld(e.clientX, e.clientY);
  const body = nearestBody(state.world.bodies.filter((b) => b.detected), wx, wy, 90);
  if (body) plotCourse(body);
});

function plotCourse(body) {
  state.course = body;
  const d = Math.round(dist(state.ship.x, state.ship.y, body.x, body.y));
  setNavTarget(state, body, estimateTripFuel(d), d);
}

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (state.over && e.code === 'Enter') location.reload();
  if (e.code === 'Space') { e.preventDefault(); tryScan(); }
  if (e.code === 'KeyE') trySurvey();
  if (e.code === 'KeyR') tryRefuel();
  if (e.code === 'KeyP') state.paused = !state.paused;
  if (e.code === 'Digit1') answerEvent(0);
  if (e.code === 'Digit2') answerEvent(1);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

function readKeys() {
  input.thrust = keys.has('KeyW') || keys.has('ArrowUp');
  input.brake = keys.has('KeyS') || keys.has('ArrowDown');
  input.boost = keys.has('ShiftLeft') || keys.has('ShiftRight');
}

function tryScan() {
  if (state.over || state.paused) return;
  if (fireScanPulse(state)) synthScanPing();
}

function trySurvey() {
  if (state.over || state.paused) return;
  const body = nearestBody(state.world.bodies, state.ship.x, state.ship.y, SURVEY_RANGE);
  if (body && beginSurvey(state, body)) {
    appendDiscoveryLog(state, 'Survey begun', 'Holding station beside ' + body.name + ' while the scopes drink it in.');
  }
}

function tryRefuel() {
  const ship = state.ship;
  if (dist(ship.x, ship.y, dock.x, dock.y) - dock.r > 130) return;
  const cost = Math.ceil((100 - ship.fuel) / 6);
  if (ship.cargo.alloy >= 1 && cost > 0) {
    ship.cargo.alloy -= 1;
    ship.fuel = clamp(ship.fuel + 34, 0, 100);
    appendDiscoveryLog(state, 'Meridian Dock', 'Traded 1 Alloy for 34 Fuel. The dockmaster nods at the chart.');
  } else if (ship.fuel < 100) {
    ship.fuel = clamp(ship.fuel + 10, 0, 100);
    appendDiscoveryLog(state, 'Meridian Dock', 'Emergency top-up: +10 Fuel on the house, once per visit.');
  }
  checkMissionEnd();
}

function answerEvent(index) {
  const outcome = resolveEvent(state, index);
  if (outcome) {
    appendDiscoveryLog(state, 'Ship event', outcome);
    showEvent(state);
  }
}

function stepRocks(dt) {
  for (const rock of state.world.rocks) {
    rock.x += rock.vx * dt; rock.y += rock.vy * dt; rock.a += rock.spin * dt;
    if (rock.x < 30 || rock.x > WORLD_W - 30) rock.vx *= -1;
    if (rock.y < 30 || rock.y > WORLD_H - 30) rock.vy *= -1;
  }
}

function stepCollisions() {
  const ship = state.ship;
  for (const rock of state.world.rocks) {
    if (dist(ship.x, ship.y, rock.x, rock.y) < rock.r + 11) {
      const speed = shipSpeed(ship);
      if (speed > 40) {
        ship.hull = clamp(ship.hull - Math.round(speed / 14), 0, 100);
        synthHullThud();
        appendDiscoveryLog(state, 'Rock strike', 'Hull took a knock at speed. Brake near the reefs, cartographer.');
      }
      const push = Math.atan2(ship.y - rock.y, ship.x - rock.x);
      ship.vx = Math.cos(push) * Math.max(30, speed * 0.4);
      ship.vy = Math.sin(push) * Math.max(30, speed * 0.4);
      ship.x = rock.x + Math.cos(push) * (rock.r + 13);
      ship.y = rock.y + Math.sin(push) * (rock.r + 13);
    }
  }
  const star = state.world.bodies[0];
  if (dist(ship.x, ship.y, star.x, star.y) < star.r + 90) {
    ship.hull = clamp(ship.hull - 0.09, 0, 100);
  }
}

function onSurveyComplete(result) {
  const { body, gains } = result;
  synthDiscoveryChime();
  let text = body.note + ' +' + gains.science + ' Science';
  if (gains.cargo) text += ', +' + gains.cargo;
  if (gains.fuel) text += ', +' + gains.fuel + ' Fuel';
  if (gains.hull > 0) text += ', +' + gains.hull + ' Hull patched';
  if (gains.hull < 0) text += ', ' + gains.hull + ' Hull scorched';
  text += '.';
  appendDiscoveryLog(state, body.name + ' charted', text);
  if (state.course === body) plotCourse(body);
  const ev = maybeRaiseEvent(state, state.rng);
  if (ev) showEvent(state);
}

function checkMissionEnd() {
  if (state.over) return;
  const ship = state.ship;
  const atDock = dist(ship.x, ship.y, dock.x, dock.y) - dock.r < 130;
  if (ship.science >= SCIENCE_GOAL && atDock) {
    state.over = true;
    const charted = state.world.bodies.filter((b) => b.surveyed && !b.dock && b.kind !== 'star').length;
    showOverlay('CHART COMPLETE',
      'The Veyra Drift is charted: ' + charted + ' worlds surveyed in ' + state.sol + ' sols.\n' +
      'Science delivered: ' + ship.science + ' · Cargo: Ice ' + ship.cargo.ice +
      ', Alloy ' + ship.cargo.alloy + ', Exotic ' + ship.cargo.exotic + '.\n' +
      'Meridian Dock stamps the chart. The next cartographer sails by your lines.');
    return;
  }
  if (ship.hull <= 0) {
    state.over = true;
    showOverlay('SHIP LOST', 'The hull gave out among the reefs of the Drift.\nThe chart dies with the ship — fly gentler next time.');
    return;
  }
  if (ship.fuel <= 0 && shipSpeed(ship) < 4 && !atDock) {
    state.over = true;
    showOverlay('STRANDED', 'Tanks dry, sails still. The Drift keeps what it catches.\nCoast more, burn less, and skim ice on the way out.');
  }
}

function step(dt) {
  state.time += dt;
  if (state.shotMode) { drawScene(ctx, state, state.time); return; }
  if (state.paused || state.over) { drawScene(ctx, state, state.time); return; }

  readKeys();
  stepShipPhysics(state.ship, input, dt);
  setThrustHum(state.ship.thrusting);
  state.ship.x = clamp(state.ship.x, 20, WORLD_W - 20);
  state.ship.y = clamp(state.ship.y, 20, WORLD_H - 20);

  const found = stepScanPulse(state, dt);
  for (const b of found) {
    appendDiscoveryLog(state, 'Contact', 'Scan resolves ' + b.name + ', a ' + b.kind + '. Worth a closer look.');
    if (!state.course) plotCourse(b);
  }

  const surveyResult = stepSurvey(state, dt);
  if (surveyResult === 'lost') appendDiscoveryLog(state, 'Survey lost', 'Drifted out of scope range. Come back and hold still.');
  else if (surveyResult) onSurveyComplete(surveyResult);

  stepRocks(dt);
  stepCollisions();

  state.solTimer += dt;
  if (state.solTimer >= SOL_SECONDS) {
    state.solTimer = 0;
    state.sol += 1;
    appendDiscoveryLog(state, 'Sol ' + state.sol, 'Ship time rolls over. The Drift is patient; fuel is not.');
  }

  if (state.course) {
    const d = Math.round(dist(state.ship.x, state.ship.y, state.course.x, state.course.y));
    setNavTarget(state, state.course, estimateTripFuel(d), d);
    if (d - state.course.r < 60) state.course = null;
  }

  followShip(state.cam, state.ship, dt);
  checkMissionEnd();
  updateResourceBar(state);
  drawScene(ctx, state, state.time);
}

appendDiscoveryLog(state, 'Departure', 'Undocked from Meridian Dock. Scan with Space, survey with E, and mind the fuel gauge.');
const firstWorld = state.world.bodies.find((b) => b.name === 'Ondine');
if (firstWorld) { firstWorld.detected = true; plotCourse(firstWorld); }

if (shot) applyShotScene(state, shot, { appendDiscoveryLog, setNavTarget, showOverlay, updateResourceBar });
hideOverlayIfPlaying();
function hideOverlayIfPlaying() { if (!state.over) hideOverlay(); }

window.__game = { ready: true, state };

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
