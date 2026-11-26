// The screenshot scenes behind ?shot=cover|canyon|final|landed. Each scene places the real
// flight state somewhere honest on the actual course — the same rings, the same runway,
// attitudes the physics itself produces — so the frame is a moment a player really flies,
// and the same scene always stages the same frame.

import { RUNWAY } from './config.js';
import { PHASE_FLYING, PHASE_LANDED } from './flight.js';
import { RINGS } from './world.js';

export function stageShot(name, f) {
  if (name === 'canyon') {
    // Mid-course, banked hard left toward ring 5 where the valley pinches: two rings down,
    // the gold one ahead-left, walls close on both sides.
    const ring = RINGS[4];
    f.phase = PHASE_FLYING;
    f.x = ring.x + 96;
    f.y = ring.y + 26;
    f.z = ring.z - 330;
    f.headingDeg = -16;
    f.bankDeg = -34;
    f.pitchDeg = 4;
    f.speed = 82;
    f.throttle = 0.86;
    f.ringsPassed = 4;
    f.score = 1430;
    f.fuel = 57;
    f.elapsed = 41;
    f.message = 'Ring 5 — bank left, mind the wall!';
    f.messageT = 999;
    return;
  }

  if (name === 'final') {
    // Short final: every ring threaded, gear of speed washing off, the Skyridge runway
    // filling the windscreen and its edge lights lit.
    f.phase = PHASE_FLYING;
    f.x = 9;
    f.y = 30;
    f.z = RUNWAY.start - 300;
    f.headingDeg = 2;
    f.bankDeg = -4;
    f.pitchDeg = -5;
    f.speed = 47;
    f.verticalSpeed = -4.2;
    f.throttle = 0.3;
    f.ringsPassed = 8;
    f.score = 2870;
    f.fuel = 31;
    f.elapsed = 96;
    f.message = 'FINAL — runway ahead, ease her down';
    f.messageT = 999;
    return;
  }

  if (name === 'landed') {
    // Down and rolling out on the centreline, panel still lit, score on the board.
    f.phase = PHASE_LANDED;
    f.x = 3;
    f.y = 6;
    f.z = RUNWAY.start + 330;
    f.headingDeg = 0;
    f.bankDeg = 0;
    f.pitchDeg = 0;
    f.speed = 24;
    f.throttle = 0.08;
    f.ringsPassed = 8;
    f.score = 3710;
    f.fuel = 27;
    f.elapsed = 104;
    f.landingGrade = 'Greased it in!';
    f.message = '';
    f.messageT = 0;
    return;
  }

  // Cover: the opening of the course flown well — ring 3 dead ahead in gold, the last ring
  // still cyan beyond it, river below, ridge lines on both shoulders.
  const ring = RINGS[2];
  f.phase = PHASE_FLYING;
  f.x = ring.x - 13;
  f.y = ring.y + 5;
  f.z = ring.z - 262;
  f.headingDeg = 4;
  f.bankDeg = -13;
  f.pitchDeg = 3;
  f.speed = 78;
  f.throttle = 0.8;
  f.ringsPassed = 2;
  f.score = 760;
  f.fuel = 74;
  f.elapsed = 24;
  f.message = 'RING 3 — line her up!';
  f.messageT = 999;
}
