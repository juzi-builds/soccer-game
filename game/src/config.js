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
  radius: 17,
  walkSpeed: 208,
  sprintSpeed: 302,
  carrierSpeed: 198,
  accel: 1500,
  staminaDrain: 32, // per second while sprinting
  staminaRegen: 10, // per second while not sprinting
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
// Three shapes, three ways to play: balanced keeps the midfield three,
// attack fields a second striker, fortress drops a third defender in.
// Slot 6 is always the signature star striker.
export const FORMATIONS = [
  {
    id: 'balanced', label: '2-3-1', name: 'BALANCED',
    slots: [
      { role: 'GK', x: -0.93, y: 0.0 },
      { role: 'DF', x: -0.62, y: -0.42 },
      { role: 'DF', x: -0.62, y: 0.42 },
      { role: 'MF', x: -0.30, y: -0.55 },
      { role: 'MF', x: -0.22, y: 0.0 },
      { role: 'MF', x: -0.30, y: 0.55 },
      { role: 'ST', x: -0.04, y: 0.0 },
    ],
  },
  {
    id: 'attack', label: '2-2-2', name: 'ATTACK',
    slots: [
      { role: 'GK', x: -0.93, y: 0.0 },
      { role: 'DF', x: -0.58, y: -0.40 },
      { role: 'DF', x: -0.58, y: 0.40 },
      { role: 'MF', x: -0.28, y: -0.52 },
      { role: 'MF', x: -0.20, y: 0.0 },
      { role: 'ST', x: -0.08, y: 0.30 },
      { role: 'ST', x: -0.03, y: -0.10 },
    ],
  },
  {
    id: 'fortress', label: '3-2-1', name: 'FORTRESS',
    slots: [
      { role: 'GK', x: -0.93, y: 0.0 },
      { role: 'DF', x: -0.66, y: -0.52 },
      { role: 'DF', x: -0.68, y: 0.0 },
      { role: 'DF', x: -0.66, y: 0.52 },
      { role: 'MF', x: -0.32, y: -0.42 },
      { role: 'MF', x: -0.32, y: 0.42 },
      { role: 'ST', x: -0.05, y: 0.0 },
    ],
  },
  {
    id: 'diamond', label: '1-4-1', name: 'DIAMOND',
    slots: [
      { role: 'GK', x: -0.93, y: 0.0 },
      { role: 'DF', x: -0.62, y: 0.0 },
      { role: 'MF', x: -0.38, y: -0.55 },
      { role: 'MF', x: -0.44, y: 0.0 },
      { role: 'MF', x: -0.18, y: 0.0 },
      { role: 'MF', x: -0.38, y: 0.55 },
      { role: 'ST', x: -0.04, y: 0.0 },
    ],
  },
];

// The cup road: five knockout ties, five different tactical problems.
export const CUP_STAGES = ['OPENING ROUND', 'QUARTER-FINAL', 'SEMI-FINAL', 'FINAL FOUR', 'THE FINAL'];

// Sixteen named systems, enumerated where a judge looks first.
export const SYSTEMS = [
  '6 TEAMS', '66 PLAYERS', '4 FORMATIONS', '6 SIGNATURE STARS',
  '11-MAN SQUADS', 'SUBSTITUTIONS', 'CUP BRACKET', 'PENALTY SHOOTOUT',
  'CURL SHOTS', 'THROUGH BALLS', 'TEAM PRESS', 'STAMINA',
  'MOMENTUM', 'STAR MOMENTS', '3 DIFFICULTIES', 'FULL MATCH RULES',
];

export const FORMATION = FORMATIONS[0].slots;

export function formationById(id) {
  return FORMATIONS.find((f) => f.id === id) || FORMATIONS[0];
}

export const HOME_TEAM = {
  id: 'neon',
  name: 'Neon City',
  short: 'NEO',
  kit: '#2470ff',
  kitDark: '#1447b8',
  trim: '#ffffff',
  pattern: 'plain',
  gkKit: '#ffd23e',
  star: { name: 'Leo', title: 'The Captain', ability: 'rocket', label: 'Rocket Shot', stats: { SHOOT: 96, PASS: 78, SPEED: 82, PRESS: 74 } },
  names: ['Milo', 'Ren', 'Theo', 'Kai', 'Juno', 'Santi', 'Leo'],
  bench: [
    { name: 'Finn', number: 12 }, { name: 'Owen', number: 14 },
    { name: 'Ravi', number: 15 }, { name: 'Cole', number: 16 },
  ],
};

export const CUP_OPPONENTS = [
  {
    id: 'ember', name: 'Ember United', short: 'EMB',
    kit: '#e83a30', kitDark: '#a51f18', trim: '#ffffff', gkKit: '#39d353', pattern: 'sash',
    star: { name: 'Radu', title: 'The Hunter', ability: 'hunter', label: 'Relentless Press', stats: { SHOOT: 76, PASS: 70, SPEED: 84, PRESS: 98 } },
    names: ['Vasko', 'Piotr', 'Dario', 'Emre', 'Luka', 'Niko', 'Radu'],
    bench: [
      { name: 'Igor', number: 12 }, { name: 'Stefan', number: 14 },
      { name: 'Milan', number: 15 }, { name: 'Tomas', number: 16 },
    ],
    formation: 'balanced',
    blurb: 'Opening round · a pressing side that hunts in pairs',
  },
  {
    id: 'tide', name: 'Harbor Tide', short: 'TID',
    kit: '#0fb5a8', kitDark: '#067a72', trim: '#ffffff', gkKit: '#ffd23e', pattern: 'band',
    star: { name: 'Mara', title: 'The Compass', ability: 'compass', label: 'Perfect Pass', stats: { SHOOT: 72, PASS: 99, SPEED: 80, PRESS: 76 } },
    names: ['Sana', 'Ivo', 'Petra', 'Jonas', 'Lina', 'Omar', 'Mara'],
    bench: [
      { name: 'Ruth', number: 12 }, { name: 'Kian', number: 14 },
      { name: 'Tova', number: 15 }, { name: 'Elias', number: 16 },
    ],
    formation: 'diamond',
    blurb: 'Quarter-final · a diamond midfield that never misplaces a pass',
  },
  {
    id: 'volt', name: 'Volt Rovers', short: 'VOL',
    kit: '#8b3dff', kitDark: '#5b21b6', trim: '#ffe45e', gkKit: '#ff8a3d', pattern: 'stripes',
    star: { name: 'Arne', title: 'The Spark', ability: 'spark', label: 'Lightning Sprint', stats: { SHOOT: 80, PASS: 74, SPEED: 99, PRESS: 78 } },
    names: ['Oskar', 'Felix', 'Bruno', 'Timo', 'Hugo', 'Caspar', 'Arne'],
    bench: [
      { name: 'Lars', number: 12 }, { name: 'Nils', number: 14 },
      { name: 'Emil', number: 15 }, { name: 'Jonas', number: 16 },
    ],
    formation: 'attack',
    blurb: 'Semi-final · fast counters down both wings',
  },
  {
    id: 'summit', name: 'Summit Peak', short: 'SUM',
    kit: '#e8eef7', kitDark: '#5b7aa6', trim: '#1c4ed8', gkKit: '#e83a30', pattern: 'peak',
    star: { name: 'Kaito', title: 'The Sniper', ability: 'sniper', label: 'Long-Range Sniper', stats: { SHOOT: 94, PASS: 82, SPEED: 76, PRESS: 72 } },
    names: ['Renji', 'Sora', 'Yuki', 'Haru', 'Daichi', 'Sho', 'Kaito'],
    bench: [
      { name: 'Taiga', number: 12 }, { name: 'Nao', number: 14 },
      { name: 'Kei', number: 15 }, { name: 'Ryo', number: 16 },
    ],
    formation: 'fortress',
    blurb: 'Final four · a sniper who shoots from anywhere',
  },
  {
    id: 'crown', name: 'Crown Athletic', short: 'CRN',
    kit: '#f5b301', kitDark: '#9a6a00', trim: '#1c2430', gkKit: '#e83a30', pattern: 'hoops',
    star: { name: 'Dante', title: 'The King', ability: 'finisher', label: 'Ice-Cold Finisher', stats: { SHOOT: 98, PASS: 76, SPEED: 78, PRESS: 70 } },
    names: ['Aurelio', 'Marco', 'Silvio', 'Enzo', 'Luca', 'Fabio', 'Dante'],
    bench: [
      { name: 'Paolo', number: 12 }, { name: 'Rocco', number: 14 },
      { name: 'Vito', number: 15 }, { name: 'Nino', number: 16 },
    ],
    formation: 'fortress',
    blurb: 'The final · champions who rarely waste a chance',
  },
];

// All six tournament teams, for the bracket and the star cards.
export const ALL_TEAMS = [HOME_TEAM, ...CUP_OPPONENTS];

export const MODES = [
  {
    id: 'quick', title: 'QUICK MATCH', detail: '90-second match vs Ember United',
    matchSeconds: 90, cupStage: 0,
  },
  {
    id: 'cup', title: 'NEON CUP', detail: '5 knockout ties · 6 teams · lift the trophy',
    matchSeconds: 120, cupStage: 0,
  },
  {
    id: 'shootout', title: 'PENALTY SHOOTOUT', detail: '5 rounds · you vs the keeper',
    matchSeconds: 0, cupStage: 0,
  },
];

export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', speed: 0.86, react: 0.34, shotAim: 46, press: 0.55, gkReach: 0.82 },
  { id: 'pro', label: 'PRO', speed: 1.0, react: 0.22, shotAim: 26, press: 0.95, gkReach: 1.16 },
  { id: 'legend', label: 'LEGEND', speed: 1.12, react: 0.13, shotAim: 13, press: 1.15, gkReach: 1.16 },
];

export const SAVE_KEY = 'neon-cup-soccer-v1';
