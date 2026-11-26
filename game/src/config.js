// Skyridge Courier — the numbers that tune one sortie: valley length, the ring course,
// the runway, and the plane's limits. Everything else reads from here so a balance pass
// touches exactly one file.

export const VALLEY = {
  floorHalfWidth: 92,      // flat meadow either side of the river, in metres
  wallRun: 260,            // horizontal run over which the walls climb from floor to ridge
  ridgeBase: 205,          // ridge height before the rolling variation, in metres
  courseEnd: 7600,         // z where the world stops being drawn
};

export const RUNWAY = {
  start: 6350,             // first metre of tarmac
  end: 7150,               // last metre of tarmac
  halfWidth: 26,           // tarmac half width; the centreline is x = 0
  maxTouchSpeed: 34,       // m/s: faster than this on touchdown tears the gear off
  maxTouchSink: 9,         // m/s downward: harder than this is a crash, not a landing
};

export const RING_COUNT = 8;
export const RING_RADIUS = 26;

export const PLANE_LIMITS = {
  minSpeed: 34,            // m/s at idle throttle
  maxSpeed: 96,            // m/s at full throttle
  stallSpeed: 40,          // below this the nose drops and the plane sinks
  maxBankDeg: 58,
  maxPitchDeg: 24,
  startFuel: 100,
  fuelPerSecond: 0.62,     // at full throttle; idle sips a third of this
  ringFuelBonus: 5,        // each ring threads a little avgas from the valley depots
  ringScore: 250,
};

export const CONTROLS_HELP = [
  'ARROWS / WASD — steer & climb',
  'W / S or SHIFT / CTRL — throttle',
  'MOUSE — steer, wheel — throttle',
  'SPACE — start / fly again',
];
