// The ball: rolling, passing, rising shots, posts, and the moments it
// leaves the pitch. Match flow (what a restart means) lives in match.js;
// this file only moves the ball and reports what it touched.

import { BALL, PITCH } from './config.js';

export function createBall() {
  return {
    x: PITCH.centerX,
    y: PITCH.centerY,
    vx: 0,
    vy: 0,
    z: 0, // height above the grass, for rising shots
    vz: 0,
    spin: 0,
    owner: null, // player in possession, or null while it travels
    lastTouch: null, // player who last played it
    passTarget: null, // intended receiver of a pass in flight
    shotBy: null, // team index if this flight is a shot on goal
    trail: [],
  };
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function placeBall(ball, x, y) {
  ball.x = x;
  ball.y = y;
  ball.vx = 0;
  ball.vy = 0;
  ball.z = 0;
  ball.vz = 0;
  ball.owner = null;
  ball.passTarget = null;
  ball.shotBy = null;
  ball.trail.length = 0;
}

// Kick the ball toward a point. `power` 0..1 scales the speed; `lift`
// adds height so a charged shot visibly rises over the keeper's gloves.
export function kickBall(ball, from, targetX, targetY, speed, lift) {
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / dist) * speed;
  ball.vy = (dy / dist) * speed;
  ball.vz = lift || 0;
  ball.z = Math.max(ball.z, 2);
  ball.owner = null;
  ball.lastTouch = from;
  if (from) from.kickTimer = 0.22;
}

// A pass leads its receiver: aim where they will be when the ball arrives,
// with the speed growing with distance so long switches still zip.
export function passBall(ball, from, receiver, through) {
  const dist = Math.hypot(receiver.x - ball.x, receiver.y - ball.y);
  const speed = through
    ? BALL.throughSpeed
    : Math.min(BALL.passSpeedMax, Math.max(BALL.passSpeedMin, dist * 2.0));
  const travel = dist / speed;
  let tx = receiver.x + receiver.vx * travel * 0.85;
  let ty = receiver.y + receiver.vy * travel * 0.85;
  if (through) {
    const dir = from.team === 0 ? 1 : -1;
    tx += dir * 86;
    ty += receiver.vy * 0.12;
  }
  kickBall(ball, from, tx, ty, speed, 0);
  ball.passTarget = receiver;
  ball.shotBy = null;
}

// One simulation step for a free ball. Returns an event string when the
// ball crosses a line or hits a post, so match.js can react.
export function stepBall(ball, dt) {
  if (ball.owner) {
    const owner = ball.owner;
    const lead = 21;
    ball.x = owner.x + owner.faceX * lead;
    ball.y = owner.y + owner.faceY * lead;
    ball.vx = owner.vx;
    ball.vy = owner.vy;
    ball.z = 0;
    ball.vz = 0;
    ball.spin += Math.hypot(owner.vx, owner.vy) * dt * 0.05;
    ball.trail.length = 0;
    return null;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  if (ball.z > 0 || ball.vz > 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      ball.vz = Math.abs(ball.vz) > 160 ? -ball.vz * 0.32 : 0;
    }
  }
  const keep = Math.pow(BALL.friction, dt);
  ball.vx *= keep;
  ball.vy *= keep;
  if (ballSpeed(ball) < 6) {
    ball.vx = 0;
    ball.vy = 0;
  }
  ball.spin += ballSpeed(ball) * dt * 0.04;

  ball.trail.push({ x: ball.x, y: ball.y, z: ball.z });
  if (ball.trail.length > 14) ball.trail.shift();

  return checkLines(ball);
}

function insideGoalMouth(y) {
  return Math.abs(y - PITCH.centerY) < PITCH.goalHalf;
}

function checkLines(ball) {
  const r = BALL.radius;
  // Goal posts: small circles at the mouth corners that bounce the ball.
  const posts = [
    { x: PITCH.left, y: PITCH.centerY - PITCH.goalHalf },
    { x: PITCH.left, y: PITCH.centerY + PITCH.goalHalf },
    { x: PITCH.right, y: PITCH.centerY - PITCH.goalHalf },
    { x: PITCH.right, y: PITCH.centerY + PITCH.goalHalf },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.01 && dist < r + 4 && ball.z < 26) {
      const nx = dx / dist;
      const ny = dy / dist;
      const dot = ball.vx * nx + ball.vy * ny;
      ball.vx = (ball.vx - 2 * dot * nx) * BALL.postBounce;
      ball.vy = (ball.vy - 2 * dot * ny) * BALL.postBounce;
      ball.x = post.x + nx * (r + 4);
      ball.y = post.y + ny * (r + 4);
      return 'post';
    }
  }

  if (ball.x < PITCH.left - r) {
    return insideGoalMouth(ball.y) && ball.z < 58 ? 'goal-left' : 'out-left';
  }
  if (ball.x > PITCH.right + r) {
    return insideGoalMouth(ball.y) && ball.z < 58 ? 'goal-right' : 'out-right';
  }
  if (ball.y < PITCH.top - r) return 'out-top';
  if (ball.y > PITCH.bottom + r) return 'out-bottom';
  return null;
}
