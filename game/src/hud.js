// DOM side of the interface: resource bars, the nav target card, the
// discovery log, ship events and the end-of-mission overlay.

const el = (id) => document.getElementById(id);

export function updateResourceBar(state) {
  const s = state.ship;
  el('fuel-fill').style.width = s.fuel + '%';
  el('hull-fill').style.width = s.hull + '%';
  el('energy-fill').style.width = s.energy + '%';
  el('fuel-num').textContent = Math.round(s.fuel);
  el('hull-num').textContent = Math.round(s.hull);
  el('energy-num').textContent = Math.round(s.energy);
  el('science-num').textContent = s.science + ' / 120';
  el('cargo-num').textContent = `Ice ${s.cargo.ice} · Alloy ${s.cargo.alloy} · Exotic ${s.cargo.exotic}`;
  el('day-num').textContent = state.sol;
}

export function setNavTarget(state, body, fuelEstimate, distanceKm) {
  if (!body) {
    el('target-name').textContent = 'None plotted';
    el('target-info').textContent = 'Click a world on the chart to plot a course. Fuel estimate appears here.';
    return;
  }
  el('target-name').textContent = body.name;
  const status = body.dock ? 'Dock — refuel and finish the mission here.'
    : body.surveyed ? 'Charted. Its Science is already aboard.'
    : 'Unsurveyed — fly close and press E.';
  el('target-info').textContent =
    `${body.kind} · ${distanceKm} km · about ${fuelEstimate} fuel to reach. ` +
    `Survey pays ${body.science} Science${body.resource ? ' and ' + body.resource : ''}. ${status} ${body.note}`;
}

export function appendDiscoveryLog(state, title, text) {
  const li = document.createElement('li');
  const sol = document.createElement('span');
  sol.className = 'sol';
  sol.textContent = 'SOL ' + state.sol + ' ';
  const b = document.createElement('b');
  b.textContent = title + ' — ';
  li.appendChild(sol);
  li.appendChild(b);
  li.appendChild(document.createTextNode(text));
  const list = el('log-list');
  list.prepend(li);
  while (list.children.length > 9) list.removeChild(list.lastChild);
}

export function showEvent(state) {
  const panel = el('event-panel');
  if (!state.event) { panel.classList.add('hidden'); return; }
  panel.classList.remove('hidden');
  el('event-text').textContent = state.event.text;
  el('event-choices').textContent = state.event.choices.map((c) => c.label).join('   ');
}

export function showOverlay(title, body) {
  el('overlay-title').textContent = title;
  el('overlay-body').textContent = body;
  el('overlay').classList.remove('hidden');
}

export function hideOverlay() {
  el('overlay').classList.add('hidden');
}
