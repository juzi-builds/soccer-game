// Players: who is on the pitch, where their formation home is, and how
// stamina shapes what they can still do late in a match.

import { formationById, PITCH, PLAYER } from './config.js';

let nextPlayerId = 1;

export function createTeam(teamDef, teamIndex, formationId) {
  const formation = formationById(formationId || teamDef.formation);
  const players = formation.slots.map((slot, i) => ({
    id: nextPlayerId++,
    team: teamIndex,
    role: slot.role,
    name: teamDef.names[i],
    number: [1, 4, 5, 8, 10, 7, 9][i],
    anchorX: slot.x,
    anchorY: slot.y,
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    faceX: teamIndex === 0 ? 1 : -1,
    faceY: 0,
    stamina: 100,
    sprinting: false,
    regenScale: 1,
    // The team's signature star (the striker) carries a unique ability.
    star: i === 6,
    ability: i === 6 ? teamDef.star.ability : null,
    sprintScale: i === 6 && teamDef.star.ability === 'spark' ? 1.1 : 1,
    drainScale: i === 6 && teamDef.star.ability === 'spark' ? 0.7 : 1,
    tackleTimer: 0,
    controlTimer: 0,
    diveTimer: 0,
    diveDirY: 0,
    kickTimer: 0,
    targetX: PITCH.centerX,
    targetY: PITCH.centerY,
    wantSprint: false,
    speedScale: 1,
  }));
  // An 11-man squad: seven on the pitch, four named substitutes waiting
  // for tired legs. A substitution swaps the identity in place, so the
  // slot, the shape and the human's controlled player never break.
  return {
    def: teamDef,
    index: teamIndex,
    players,
    goals: 0,
    formation,
    bench: (teamDef.bench || []).map((b) => ({ ...b })),
    subsUsed: 0,
    subCooldownUntil: 0, // match minute before which no further change
  };
}

// The point a player drifts back to: their formation slot, slid toward
// the ball so the whole team shape moves as one block.
export function formationPoint(player, attackDir, ball) {
  const slideX = (ball.x - PITCH.centerX) * 0.34;
  const slideY = (ball.y - PITCH.centerY) * 0.22;
  const x = PITCH.centerX + attackDir * player.anchorX * (PITCH.width / 2) + slideX;
  const y = PITCH.centerY + player.anchorY * (PITCH.height / 2) + slideY;
  return {
    x: clamp(x, PITCH.left + 18, PITCH.right - 18),
    y: clamp(y, PITCH.top + 16, PITCH.bottom - 16),
  };
}

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

// Move a player toward (tx, ty) for one step. Sprinting drains stamina;
// an empty tank means heavy legs until it refills.
export function movePlayer(player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  const tired = player.stamina <= 4;
  let speed = PLAYER.walkSpeed * player.speedScale;
  const sprinting = sprint && !tired && dist > 26;
  player.sprinting = sprinting;
  if (sprinting) {
    speed = PLAYER.sprintSpeed * player.speedScale * (player.sprintScale || 1);
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * (player.drainScale || 1) * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * (player.regenScale || 1) * dt);
  }
  if (tired) speed *= PLAYER.tiredSpeed;

  let wantX = 0;
  let wantY = 0;
  if (dist > 4) {
    const arrive = Math.min(1, dist / 40);
    wantX = (dx / dist) * speed * arrive;
    wantY = (dy / dist) * speed * arrive;
  }
  const blend = Math.min(1, (PLAYER.accel / Math.max(speed, 1)) * dt * 3.2);
  player.vx += (wantX - player.vx) * blend;
  player.vy += (wantY - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  const speedNow = Math.hypot(player.vx, player.vy);
  if (speedNow > 24) {
    player.faceX = player.vx / speedNow;
    player.faceY = player.vy / speedNow;
  }
  keepOnPitch(player);
  return sprinting;
}

// Direct velocity control for the human's player: input direction in,
// stamina-aware speed out.
export function drivePlayer(player, moveX, moveY, dt, sprint) {
  const moving = Math.hypot(moveX, moveY) > 0.05;
  const tired = player.stamina <= 4;
  let speed = PLAYER.walkSpeed;
  player.sprinting = sprint && moving && !tired;
  if (sprint && moving && !tired) {
    speed = PLAYER.sprintSpeed * (player.sprintScale || 1);
    player.stamina = Math.max(0, player.stamina - PLAYER.staminaDrain * (player.drainScale || 1) * dt);
  } else {
    player.stamina = Math.min(100, player.stamina + PLAYER.staminaRegen * (player.regenScale || 1) * dt);
  }
  if (tired) speed *= PLAYER.tiredSpeed;
  const blend = Math.min(1, dt * 10);
  player.vx += (moveX * speed - player.vx) * blend;
  player.vy += (moveY * speed - player.vy) * blend;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (moving) {
    const len = Math.hypot(moveX, moveY) || 1;
    player.faceX = moveX / len;
    player.faceY = moveY / len;
  }
  keepOnPitch(player);
}

function keepOnPitch(player) {
  const r = PLAYER.radius;
  player.x = clamp(player.x, PITCH.left - 26 + r, PITCH.right + 26 - r);
  player.y = clamp(player.y, PITCH.top + r * 0.6, PITCH.bottom - r * 0.6);
}

// Players cannot overlap: a gentle push apart keeps bodies readable and
// stops the ball carrier being swallowed by a crowd.
export function separatePlayers(allPlayers) {
  for (let i = 0; i < allPlayers.length; i++) {
    for (let j = i + 1; j < allPlayers.length; j++) {
      const a = allPlayers[i];
      const b = allPlayers[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2.05;
      if (dist > 0.01 && dist < min) {
        const push = (min - dist) / 2;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

export function nearestPlayer(players, point, filter) {
  let best = null;
  let bestDist = Infinity;
  for (const player of players) {
    if (filter && !filter(player)) continue;
    const d = distance(player, point);
    if (d < bestDist) {
      bestDist = d;
      best = player;
    }
  }
  return best;
}
