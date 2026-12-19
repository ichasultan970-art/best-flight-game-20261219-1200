// Langit Lentera — config.js
// Every tunable number of the game in one place: flight model,
// world size, missions, scoring. No other file hard-codes these.

export const CONFIG = {
  // Canvas is laid out for the 1280x480 screenshots the bounty wants.
  viewWidth: 1280,
  viewHeight: 480,
  focal: 520,

  // Flight model.
  minSpeed: 28,
  maxSpeed: 95,
  cruiseSpeed: 55,
  throttleStep: 26, // per second
  pitchRate: 0.55, // rad/s at full stick
  rollRate: 1.5, // rad/s at full stick
  turnRate: 0.7, // rad/s of heading per rad of bank
  climbFactor: 1.25, // vertical speed per unit of sin(pitch) * speed
  gravitySink: 2.5, // m/s lost when slow and nose-down
  stallSpeed: 34,
  fuelMax: 100,
  fuelBurn: 0.35, // per second at full throttle
  fuelBurnIdle: 0.12,
  damageGround: 100, // hitting terrain ends the flight
  damageObstacle: 34, // one balloon / spire hit
  damageGraceSeconds: 1.2, // no second hit right after one

  // World.
  worldHalf: 900, // terrain spans x in [-900, 900], z in [-200, 2400]
  terrainStep: 45,
  viewDistance: 1100,
  ringRadius: 16,
  ringScore: 100,
  nearMissScore: 25,
  landingScore: 250,
  timeBonusPerSecond: 2,

  // Camera: chase view behind and above the aircraft.
  cameraBack: 20,
  cameraUp: 9,
  cameraLookAhead: 60,
};

// Three sorties. Each names its rings and what winning takes.
export const MISSIONS = [
  {
    id: 'cincin',
    name: 'Cincin Senja',
    short: 'Terbang melewati 8 cincin emas di atas lembah.',
    goal: 'Lewati semua 8 cincin, lalu mendarat di landasan.',
    rings: 8,
    balloons: 5,
    spires: 4,
    fuel: 100,
    timeLimit: 240,
  },
  {
    id: 'slalom',
    name: 'Slalom Lentera',
    short: 'Slalom sempit di antara balon dan menara batu.',
    goal: 'Lewati semua 10 cincin tanpa menabrak apa pun.',
    rings: 10,
    balloons: 10,
    spires: 8,
    fuel: 100,
    timeLimit: 240,
  },
  {
    id: 'fajar',
    name: 'Pendaratan Fajar',
    short: 'Terbang jauh ke ujung lembah, lalu mendarat mulus.',
    goal: 'Lewati 6 cincin, lalu mendarat di landasan jauh.',
    rings: 6,
    balloons: 6,
    spires: 6,
    fuel: 100,
    timeLimit: 300,
  },
];

export const RUNWAY = {
  x: 0,
  zStart: -40,
  zEnd: 260,
  width: 26,
  heading: 0, // runway points north (+z)
};

export const FAR_RUNWAY = {
  x: 120,
  zStart: 1980,
  zEnd: 2280,
  width: 26,
  heading: 0,
};
