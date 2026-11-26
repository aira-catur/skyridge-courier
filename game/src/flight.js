// The mail plane and one sortie's state: position, attitude, throttle, fuel, score and the
// phase machine (title -> flying -> landed | crashed). stepFlight advances the physics one
// tick: bank turns the heading, pitch trades speed for height, low speed stalls, and the
// valley floor, the rings and the runway each have their say at the end of the tick.

import { PLANE_LIMITS, RING_COUNT, RUNWAY } from './config.js';
import { RINGS, terrainHeight } from './world.js';

export const PHASE_TITLE = 'title';
export const PHASE_FLYING = 'flying';
export const PHASE_LANDED = 'landed';
export const PHASE_CRASHED = 'crashed';

const DEG = Math.PI / 180;

export function createFlight() {
  return {
    phase: PHASE_TITLE,
    x: 0, y: 128, z: 0,
    headingDeg: 0,
    pitchDeg: 2,
    bankDeg: 0,
    throttle: 0.72,
    speed: 66,
    verticalSpeed: 0,
    fuel: PLANE_LIMITS.startFuel,
    damage: 0,
    score: 0,
    ringsPassed: 0,
    ringFlash: 0,
    elapsed: 0,
    propAngle: 0,
    message: '',
    messageT: 0,
    endReason: '',
    landingGrade: '',
  };
}

export function resetFlight(f) {
  const fresh = createFlight();
  Object.assign(f, fresh, { phase: PHASE_FLYING });
  f.message = 'Thread the glowing rings — then land on the runway!';
  f.messageT = 4;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function stepFlight(f, input, dt) {
  f.propAngle += dt * (6 + f.throttle * 46);
  if (f.messageT > 0) f.messageT -= dt;
  if (f.ringFlash > 0) f.ringFlash -= dt * 1.6;
  if (f.phase !== PHASE_FLYING) return;

  f.elapsed += dt;

  // Controls: bank eases toward the stick, pitch toward the elevator, throttle is a lever.
  const bankTarget = input.bank * PLANE_LIMITS.maxBankDeg;
  f.bankDeg += (bankTarget - f.bankDeg) * Math.min(1, dt * 5.2);
  const pitchTarget = input.pitch * PLANE_LIMITS.maxPitchDeg;
  f.pitchDeg += (pitchTarget - f.pitchDeg) * Math.min(1, dt * 4.2);
  f.throttle = clamp(f.throttle + input.throttleDelta * dt * 0.55, 0, 1);

  // Heading follows bank; a steeper bank at low speed turns sluggishly.
  const turnAuthority = clamp(f.speed / 60, 0.45, 1.15);
  f.headingDeg += Math.sin(f.bankDeg * DEG) * 34 * turnAuthority * dt;
  f.headingDeg = ((f.headingDeg + 540) % 360) - 180;

  // Speed chases the throttle setting, and pitch bleeds or feeds it.
  const cruise = PLANE_LIMITS.minSpeed + f.throttle * (PLANE_LIMITS.maxSpeed - PLANE_LIMITS.minSpeed);
  f.speed += (cruise - f.speed) * Math.min(1, dt * 0.55);
  f.speed -= Math.sin(f.pitchDeg * DEG) * 15 * dt;
  f.speed = clamp(f.speed, 22, 112);

  // Lift: pitch climbs, bank spills lift, and below stall speed the nose drops away.
  let climb = Math.sin(f.pitchDeg * DEG) * f.speed * 0.62;
  climb *= 1 - Math.abs(Math.sin(f.bankDeg * DEG)) * 0.55;
  if (f.speed < PLANE_LIMITS.stallSpeed) {
    climb -= (PLANE_LIMITS.stallSpeed - f.speed) * 0.55;
    f.pitchDeg -= dt * 7;
  }
  f.verticalSpeed = climb;

  const headingRad = f.headingDeg * DEG;
  f.x += Math.sin(headingRad) * f.speed * dt;
  f.z += Math.cos(headingRad) * f.speed * dt;
  f.y += climb * dt;
  f.y = Math.min(f.y, 420);

  // Fuel: full throttle drinks, idle sips. Empty tanks end the sortie where you are.
  f.fuel -= PLANE_LIMITS.fuelPerSecond * (0.34 + 0.66 * f.throttle) * dt;
  if (f.fuel <= 0) {
    f.fuel = 0;
    endSortie(f, PHASE_CRASHED, 'Out of fuel — the engine coughed and quit over the valley.');
  }

  checkRings(f);
  checkGround(f);
}

function checkRings(f) {
  if (f.ringsPassed >= RING_COUNT) return;
  const ring = RINGS[f.ringsPassed];
  if (f.z < ring.z) return;
  const dx = f.x - ring.x;
  const dy = f.y - ring.y;
  const dist = Math.hypot(dx, dy);
  if (dist <= ring.radius) {
    const centred = 1 - dist / ring.radius;
    f.score += PLANE_LIMITS.ringScore + Math.round(150 * centred);
    f.fuel = Math.min(100, f.fuel + PLANE_LIMITS.ringFuelBonus);
    f.ringsPassed += 1;
    f.ringFlash = 1;
    f.message = f.ringsPassed >= RING_COUNT
      ? 'All rings threaded! Runway ahead — slow down and land.'
      : `Ring ${f.ringsPassed} of ${RING_COUNT} — clean! +${PLANE_LIMITS.ringFuelBonus} fuel`;
    f.messageT = 3;
  } else if (f.z > ring.z + 30) {
    f.ringsPassed += 1;
    f.message = 'Missed that ring — the next one is lit gold.';
    f.messageT = 3;
  }
}

function checkGround(f) {
  const onRunway = f.z >= RUNWAY.start && f.z <= RUNWAY.end && Math.abs(f.x) <= RUNWAY.halfWidth;
  const ground = onRunway ? 0 : terrainHeight(f.x, f.z);
  if (f.y > ground + 2) return;

  if (onRunway && f.ringsPassed >= RING_COUNT) {
    const sink = -f.verticalSpeed;
    if (f.speed <= RUNWAY.maxTouchSpeed && sink <= RUNWAY.maxTouchSink) {
      f.y = 0;
      const centreBonus = Math.round((1 - Math.abs(f.x) / RUNWAY.halfWidth) * 300);
      const smoothBonus = Math.max(0, Math.round(300 - sink * 30));
      f.score += 500 + centreBonus + smoothBonus;
      f.landingGrade = sink < 3.5 ? 'Greased it in!' : sink < 6.5 ? 'Firm but fair.' : 'A thumper — the mail survived.';
      endSortie(f, PHASE_LANDED, 'Down safe on the Skyridge runway.');
    } else {
      endSortie(f, PHASE_CRASHED,
        f.speed > RUNWAY.maxTouchSpeed
          ? `Too fast on touchdown (${Math.round(f.speed * 1.94)} kt) — the gear folded.`
          : 'Came down too hard — the valley floor is unforgiving.');
    }
    return;
  }
  if (onRunway) {
    // Touched the tarmac before finishing the course: a bounce and a warning, not an end.
    f.y = ground + 2;
    f.verticalSpeed = Math.abs(f.verticalSpeed) * 0.4;
    f.damage += 12;
    f.message = 'You clipped the runway early — finish the rings first!';
    f.messageT = 3;
    return;
  }
  endSortie(f, PHASE_CRASHED,
    f.y <= 2 ? 'Into the valley floor — watch the altimeter.' : 'Clipped the ridge — the walls are closer than they look.');
}

function endSortie(f, phase, reason) {
  f.phase = phase;
  f.endReason = reason;
}

export function headingLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const norm = ((deg % 360) + 360) % 360;
  return dirs[Math.round(norm / 45) % 8];
}
