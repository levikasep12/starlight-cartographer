// Deterministic screenshot scenes (?shot=cover|survey|chart|victory).
// Each one arranges the real game state into a moment a player reaches:
// mid-flight with a course plotted, a survey in progress, the wide chart,
// and the completed mission. Nothing here is drawn that the game cannot do.

export function applyShotScene(state, shot, hud) {
  const ship = state.ship;
  const byName = (name) => state.world.bodies.find((b) => b.name === name);

  function chart(name) {
    const b = byName(name);
    if (b) { b.detected = true; b.surveyed = true; }
    return b;
  }
  function detect(name) {
    const b = byName(name);
    if (b) b.detected = true;
    return b;
  }
  function placeShipNear(body, dx, dy, angle) {
    ship.x = body.x + dx; ship.y = body.y + dy;
    ship.vx = 24; ship.vy = -8; ship.angle = angle;
    ship.thrusting = true; ship.boosting = false;
    ship.trail = [];
    for (let i = 0; i < 46; i++) {
      ship.trail.push({ x: ship.x - Math.cos(angle) * i * 3.2, y: ship.y - Math.sin(angle) * i * 3.2, hot: i % 2 === 0 });
    }
    state.cam.x = ship.x - state.cam.w / 2 / state.cam.zoom;
    state.cam.y = ship.y - state.cam.h / 2 / state.cam.zoom;
  }
  function log(title, text) { hud.appendDiscoveryLog(state, title, text); }

  if (shot === 'cover') {
    const veyra = detect('Veyra');
    chart('Ondine'); chart('Pale Moth'); detect('Kharum'); detect('Lumen Shoals'); detect('Ostrov');
    ship.fuel = 68; ship.hull = 91; ship.energy = 74; ship.science = 22;
    ship.cargo = { ice: 4, alloy: 1, exotic: 0 };
    state.sol = 3;
    placeShipNear(veyra, -230, 120, -0.42);
    state.scanPulse = { x: ship.x, y: ship.y, r: 300, found: [] };
    state.course = veyra;
    hud.setNavTarget(state, veyra, 6, 259);
    log('Ondine charted', 'A world-girdling sea under thin cloud. +12 Science, +2 Ice, +26 Fuel.');
    log('Contact', 'Scan resolves Veyra, a ringed giant. Worth a closer look.');
    log('Pale Moth charted', 'Frost vents glitter on the southern limb. +10 Science, +2 Ice.');
  }

  if (shot === 'survey') {
    const threnos = detect('Threnos');
    chart('Ondine'); chart('Kharum'); chart('Sable Reef'); detect('Veyra'); detect('Cindervale');
    ship.fuel = 54; ship.hull = 83; ship.energy = 61; ship.science = 52;
    ship.cargo = { ice: 3, alloy: 4, exotic: 1 };
    state.sol = 6;
    state.cam.zoom = 1.35;
    placeShipNear(threnos, -78, 44, 0.5);
    ship.thrusting = false; ship.vx = 0; ship.vy = 0;
    ship.trail = ship.trail.map((t) => ({ x: t.x, y: t.y, hot: false }));
    state.survey = { body: threnos, t: 1.25 };
    state.course = threnos;
    hud.setNavTarget(state, threnos, 2, 89);
    log('Sable Reef charted', 'A slow river of dark rock. +14 Science, +2 Alloy, +14 Hull patched.');
    log('Ship event', 'Rode the flare and logged rare particle data. Hull scorched.');
    log('Survey begun', 'Holding station beside Threnos while the scopes drink it in.');
  }

  if (shot === 'chart') {
    ['Veyra', 'Ondine', 'Kharum', 'Pale Moth', 'Lumen Shoals', 'Ostrov', 'Sable Reef', 'Cindervale'].forEach(chart);
    detect('Threnos'); detect('The Listening Stone'); detect('The Widow'); detect('Far Lantern');
    ship.fuel = 41; ship.hull = 88; ship.energy = 92; ship.science = 97;
    ship.cargo = { ice: 6, alloy: 5, exotic: 3 };
    state.sol = 11;
    state.cam.zoom = 0.3;
    const lantern = byName('Far Lantern');
    placeShipNear(byName('Ostrov'), 160, -90, -0.2);
    // Frame the wide chart: camera midway between ship and target so the
    // whole route, the star and the charted worlds share one frame.
    state.cam.x = (ship.x + lantern.x) / 2 - state.cam.w / 2 / state.cam.zoom;
    state.cam.y = (ship.y + lantern.y) / 2 - state.cam.h / 2 / state.cam.zoom - 130;
    state.course = lantern;
    const routeKm = Math.round(Math.hypot(lantern.x - ship.x, lantern.y - ship.y));
    hud.setNavTarget(state, lantern, Math.round(routeKm / 46), routeKm);
    log('Ostrov charted', 'Green continents, white weather. +16 Science, +2 Ice, +26 Fuel.');
    log('Contact', 'Scan resolves Far Lantern, a beacon world at the chart edge.');
    log('Ship event', 'Traced to a buried relay older than the Drift charts. +10 Science.');
  }

  if (shot === 'victory') {
    ['Veyra', 'Ondine', 'Kharum', 'Pale Moth', 'Threnos', 'Sable Reef', 'The Listening Stone', 'Ostrov', 'Far Lantern'].forEach(chart);
    detect('Lumen Shoals'); detect('Cindervale'); detect('The Widow');
    ship.fuel = 23; ship.hull = 76; ship.energy = 88; ship.science = 168;
    ship.cargo = { ice: 5, alloy: 3, exotic: 5 };
    state.sol = 14;
    state.over = true;
    const dock = state.world.bodies.find((b) => b.dock);
    placeShipNear(dock, 64, -30, 2.6);
    ship.thrusting = false; ship.vx = 0; ship.vy = 0;
    state.course = dock;
    hud.setNavTarget(state, dock, 1, 71);
    log('Far Lantern charted', 'Its beacon predates the Drift. +24 Science, +1 Exotic.');
    log('The Listening Stone charted', 'A monolith that hums when scanned. +26 Science, +1 Exotic.');
    log('Meridian Dock', 'Chart delivered. The next cartographer sails by your lines.');
    hud.showOverlay('CHART COMPLETE',
      'The Veyra Drift is charted: 9 worlds surveyed in 14 sols.\n' +
      'Science delivered: 168 · Cargo: Ice 5, Alloy 3, Exotic 5.\n' +
      'Meridian Dock stamps the chart. The next cartographer sails by your lines.');
  }

  hud.updateResourceBar(state);
}
