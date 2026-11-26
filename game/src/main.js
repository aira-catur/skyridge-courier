// Skyridge Courier — entry point: owns the canvas, the clock and the phase changes the
// other modules cannot make for themselves (taking off from the title, restarting after an
// ending, chiming when a ring is threaded). Everything visual is render.js, everything
// physical is flight.js; this file only wires them to the browser.

import { createFlight, resetFlight, stepFlight, PHASE_FLYING, PHASE_LANDED, PHASE_CRASHED } from './flight.js';
import { createInput } from './input.js';
import { renderFrame } from './render.js';
import { createSound } from './sound.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const input = createInput(canvas);
const sound = createSound();
const flight = createFlight();

const shotName = new URLSearchParams(location.search).get('shot');
const isShot = shotName !== null;
if (isShot) stageShot(shotName, flight);

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * dpr);
  canvas.height = Math.round(innerHeight * dpr);
}
addEventListener('resize', resize);
resize();

let last = performance.now();
let lastPhase = flight.phase;
let lastRings = flight.ringsPassed;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;

  if (!isShot) {
    if (input.takeStart() && flight.phase !== PHASE_FLYING) resetFlight(flight);
    stepFlight(flight, input.read(), dt);
    sound.setEngine(flight.throttle, flight.phase === PHASE_FLYING);
    if (flight.ringsPassed > lastRings) sound.ringChime();
    if (flight.phase !== lastPhase) {
      if (flight.phase === PHASE_CRASHED) sound.thud();
      if (flight.phase === PHASE_LANDED) sound.fanfare();
      status.textContent = flight.phase === PHASE_FLYING
        ? 'Airborne over Skyridge Valley.'
        : flight.endReason || flight.phase;
    }
    lastRings = flight.ringsPassed;
    lastPhase = flight.phase;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  renderFrame(ctx, flight, canvas.width, canvas.height);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
