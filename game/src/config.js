// Neon Cup Soccer — shared tuning: pitch geometry, teams, modes, difficulty.
// Every number the simulation and the renderer agree on lives here, so a
// balance change is one edit and the two never drift apart.

export const VIEW = { width: 1280, height: 720 };

// The pitch in logical pixels. Goals sit on the left and right lines.
export const PITCH = {
  left: 96,
  right: 1184,
  top: 118,
  bottom: 636,
  goalHalf: 78, // half the goal mouth height
  goalDepth: 30,
  boxWidth: 168,
  boxHalf: 168,
  sixWidth: 62,
  sixHalf: 86,
  centerR: 92,
  spotDist: 118,
};
PITCH.centerX = (PITCH.left + PITCH.right) / 2;
PITCH.centerY = (PITCH.top + PITCH.bottom) / 2;
PITCH.width = PITCH.right - PITCH.left;
PITCH.height = PITCH.bottom - PITCH.top;

export const STEP = 1 / 60;

export const PLAYER = {
  radius: 15,
  walkSpeed: 208,
  sprintSpeed: 302,
  carrierSpeed: 198,
  accel: 1500,
  staminaDrain: 26, // per second while sprinting
  staminaRegen: 13, // per second while not sprinting
  tiredSpeed: 0.72, // speed multiplier once stamina is empty
  tackleRange: 34,
  tackleCooldown: 1.15,
  controlRadius: 24, // how close a free ball must be to be collected
};

export const BALL = {
  radius: 9,
  friction: 0.74, // velocity kept per second on the grass
  passSpeedMin: 350,
  passSpeedMax: 680,
  throughSpeed: 520,
  shotSpeedMin: 430,
  shotSpeedMax: 920,
  gravity: 900, // pulls a rising shot back down
  postBounce: 0.55,
  maxHeight: 130,
};

// Formation anchors for one team attacking +x, as fractions of the half
// pitch (x) and half height (y). The whole shape slides with the ball.
export const FORMATION = [
  { role: 'GK', x: -0.93, y: 0.0 },
  { role: 'DF', x: -0.62, y: -0.42 },
  { role: 'DF', x: -0.62, y: 0.42 },
  { role: 'MF', x: -0.30, y: -0.55 },
  { role: 'MF', x: -0.22, y: 0.0 },
  { role: 'MF', x: -0.30, y: 0.55 },
  { role: 'ST', x: -0.04, y: 0.0 },
];

export const HOME_TEAM = {
  id: 'neon',
  name: 'Neon City',
  short: 'NEO',
  kit: '#2470ff',
  kitDark: '#1447b8',
  trim: '#ffffff',
  pattern: 'plain',
  gkKit: '#ffd23e',
  star: { name: 'Leo', title: 'The Captain', ability: 'rocket', label: 'Rocket Shot' },
  names: ['Milo', 'Ren', 'Theo', 'Kai', 'Juno', 'Santi', 'Leo'],
};

export const CUP_OPPONENTS = [
  {
    id: 'ember', name: 'Ember United', short: 'EMB',
    kit: '#e83a30', kitDark: '#a51f18', trim: '#ffffff', gkKit: '#39d353', pattern: 'sash',
    star: { name: 'Radu', title: 'The Hunter', ability: 'hunter', label: 'Relentless Press' },
    names: ['Vasko', 'Piotr', 'Dario', 'Emre', 'Luka', 'Niko', 'Radu'],
    blurb: 'Quarter-final · a pressing side that hunts in pairs',
  },
  {
    id: 'volt', name: 'Volt Rovers', short: 'VOL',
    kit: '#8b3dff', kitDark: '#5b21b6', trim: '#ffe45e', gkKit: '#ff8a3d', pattern: 'stripes',
    star: { name: 'Arne', title: 'The Spark', ability: 'spark', label: 'Lightning Sprint' },
    names: ['Oskar', 'Felix', 'Bruno', 'Timo', 'Hugo', 'Caspar', 'Arne'],
    blurb: 'Semi-final · fast counters down both wings',
  },
  {
    id: 'crown', name: 'Crown Athletic', short: 'CRN',
    kit: '#f5b301', kitDark: '#9a6a00', trim: '#1c2430', gkKit: '#e83a30', pattern: 'hoops',
    star: { name: 'Dante', title: 'The King', ability: 'finisher', label: 'Ice-Cold Finisher' },
    names: ['Aurelio', 'Marco', 'Silvio', 'Enzo', 'Luca', 'Fabio', 'Dante'],
    blurb: 'The final · champions who rarely waste a chance',
  },
];

export const MODES = [
  {
    id: 'quick', title: 'QUICK MATCH', detail: '90-second match vs Ember United',
    matchSeconds: 90, cupStage: 0,
  },
  {
    id: 'cup', title: 'NEON CUP', detail: '3 knockout matches · lift the trophy',
    matchSeconds: 120, cupStage: 0,
  },
  {
    id: 'shootout', title: 'PENALTY SHOOTOUT', detail: '5 rounds · you vs the keeper',
    matchSeconds: 0, cupStage: 0,
  },
];

export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', speed: 0.86, react: 0.34, shotAim: 46, press: 0.55, gkReach: 0.82 },
  { id: 'pro', label: 'PRO', speed: 1.0, react: 0.22, shotAim: 26, press: 0.85, gkReach: 1.0 },
  { id: 'legend', label: 'LEGEND', speed: 1.12, react: 0.13, shotAim: 13, press: 1.15, gkReach: 1.16 },
];

export const SAVE_KEY = 'neon-cup-soccer-v1';
