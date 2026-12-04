// Synthesised sound: scan pings, a discovery chime, hull thuds and a soft
// engine hum. No audio files, so the game still loads nothing external.

let ctx = null;
let humNodes = null;

function audio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freqFrom, freqTo, seconds, type, gainPeak) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const t = ac.currentTime;
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), t + seconds);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(gainPeak, t + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

export function synthScanPing() {
  tone(620, 1240, 0.5, 'sine', 0.12);
}

export function synthDiscoveryChime() {
  tone(523, 523, 0.35, 'triangle', 0.12);
  setTimeout(() => tone(784, 784, 0.45, 'triangle', 0.12), 110);
  setTimeout(() => tone(1046, 1046, 0.6, 'sine', 0.1), 230);
}

export function synthHullThud() {
  tone(120, 45, 0.3, 'square', 0.1);
}

export function setThrustHum(on) {
  const ac = audio();
  if (!ac) return;
  if (on && !humNodes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 55;
    gain.gain.value = 0.015;
    osc.connect(gain).connect(ac.destination);
    osc.start();
    humNodes = { osc, gain };
  } else if (!on && humNodes) {
    humNodes.osc.stop();
    humNodes = null;
  }
}
