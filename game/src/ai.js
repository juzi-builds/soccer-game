// The brains: how carriers shape a move, how teammates offer angles, how
// defenders press and cover, and how keepers guard their line. Every
// function returns an intent ({moveTo, sprint, action}); match.js carries
// the intent out, so stats, sound and restarts stay in one place.

import { PITCH, PLAYER } from './config.js';
import { clamp, distance, formationPoint, nearestPlayer } from './players.js';

export function goalPoint(attackDir) {
  return { x: attackDir > 0 ? PITCH.right : PITCH.left, y: PITCH.centerY };
}

export function ownGoalPoint(attackDir) {
  return { x: attackDir > 0 ? PITCH.left : PITCH.right, y: PITCH.centerY };
}

// How open is the passing lane from `from` to `to`? The distance of the
// closest opponent to that line segment; bigger is safer.
export function laneClearance(from, to, opponents) {
  let best = Infinity;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len2 = dx * dx + dy * dy || 1;
  for (const opp of opponents) {
    const t = clamp(((opp.x - from.x) * dx + (opp.y - from.y) * dy) / len2, 0, 1);
    const px = from.x + dx * t;
    const py = from.y + dy * t;
    best = Math.min(best, Math.hypot(opp.x - px, opp.y - py));
  }
  return best;
}

// Score every teammate as a pass option: forward progress and an open
// lane beat a safe sideways ball, and a marked receiver is a last resort.
export function choosePass(match, carrier, aim) {
  const team = match.teams[carrier.team];
  const opponents = match.teams[1 - carrier.team].players;
  const dir = match.attackDir(carrier.team);
  let best = null;
  let bestScore = -Infinity;
  for (const mate of team.players) {
    if (mate === carrier || mate.role === 'GK') continue;
    const dist = distance(carrier, mate);
    if (dist < 46) continue;
    const progress = (mate.x - carrier.x) * dir;
    const openness = distance(mate, nearestPlayer(opponents, mate));
    const lane = laneClearance(carrier, mate, opponents);
    let score = progress * 0.9 + openness * 0.55 + lane * 1.15 - dist * 0.22;
    if (aim) {
      const toMate = Math.atan2(mate.y - carrier.y, mate.x - carrier.x);
      const toAim = Math.atan2(aim.y - carrier.y, aim.x - carrier.x);
      let diff = Math.abs(toMate - toAim);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      score -= diff * 190;
      score -= distance(mate, aim) * 0.35;
    }
    if (mate.role === 'ST') score += 26;
    // Harbor Tide funnel play through Mara: she is always the out-ball.
    if (mate.star && mate.ability === 'compass') score += 20;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

// A shot is on when the carrier is close enough and the angle is not
// hopeless; returns the aim point inside the far side of the goal.
export function shotAim(match, carrier, rng) {
  const dir = match.attackDir(carrier.team);
  const goal = goalPoint(dir);
  const dist = distance(carrier, goal);
  const angle = Math.abs(carrier.y - PITCH.centerY);
  if (dist > 330 || angle > PITCH.goalHalf + 130) return null;
  const side = carrier.y < PITCH.centerY ? 1 : -1;
  // Dante picks the corner like he is placing the ball there by hand;
  // Kaito the Sniper places his just as coldly, from much further out.
  const spread = carrier.star && carrier.ability === 'finisher' ? rng.range(0.55, 0.8)
    : carrier.star && carrier.ability === 'sniper' ? rng.range(0.6, 0.78)
      : rng.range(0.28, 0.66);
  const aimY = PITCH.centerY + side * PITCH.goalHalf * spread;
  return { x: goal.x + dir * 14, y: aimY, dist };
}

// The carrier's brain: dribble at space, pass when the press arrives or a
// lane opens, shoot when the goal is truly on. Rewarding the shaped move
// over the hopeful hoof is the whole point.
export function carrierIntent(match, carrier, rng) {
  const dir = match.attackDir(carrier.team);
  const goal = goalPoint(dir);
  const opponents = match.teams[1 - carrier.team].players;
  const nearestOpp = nearestPlayer(opponents, carrier, (p) => p.role !== 'GK');
  const pressure = nearestOpp ? distance(carrier, nearestOpp) : 999;
  const diff = match.difficulty;

  const shot = shotAim(match, carrier, rng);
  const settledShot = !(carrier.controlTimer > 0.1) || shot?.dist < 170;
  // Leo backs his Rocket Shot from distances others would not try;
  // Kaito the Sniper shoots from distances Leo would not try.
  const rocketRange = carrier.star && carrier.ability === 'sniper' ? 308
    : carrier.star && carrier.ability === 'rocket' ? 248 : 215;
  const pressRange = carrier.star && carrier.ability === 'sniper' ? 335
    : carrier.star && carrier.ability === 'rocket' ? 278 : 250;
  if (shot && settledShot && (shot.dist < rocketRange || (pressure < 62 && shot.dist < pressRange))) {
    return { action: { kind: 'shoot', aim: shot }, moveTo: goal, sprint: false };
  }

  const pass = choosePass(match, carrier, null);
  const lane = pass ? laneClearance(carrier, pass, opponents) : 0;
  const underPress = pressure < 112;
  // First touch: a receiver gets a beat to look up before the ball moves
  // on, unless the press is already on top of them.
  const settled = !(carrier.controlTimer > 0.15) || pressure < 58;
  // Mara sees passes through lanes other players would not attempt.
  const laneBar = carrier.star && carrier.ability === 'compass' ? 52 : 78;
  if (pass && settled && ((underPress && lane > 34) || lane > laneBar || (pressure < 48 && lane > 22))) {
    const through = pass.role === 'ST' && lane > 60 && rng.chance(0.4);
    return { action: { kind: through ? 'through' : 'pass', receiver: pass }, moveTo: goal, sprint: false };
  }

  // Dribble: head for goal, veering away from the nearest defender and
  // toward the open half of the pitch.
  let tx = goal.x;
  let ty = clamp(carrier.y * 0.72 + PITCH.centerY * 0.28, PITCH.top + 50, PITCH.bottom - 50);
  if (nearestOpp && pressure < 150) {
    ty += carrier.y < nearestOpp.y ? -112 : 112;
    tx = carrier.x + dir * 160;
  }
  ty = clamp(ty, PITCH.top + 34, PITCH.bottom - 34);
  // Arne the Spark turns every open lane into a footrace.
  const sprintGate = carrier.star && carrier.ability === 'spark' ? 70 : 120;
  const sprint = pressure > sprintGate && carrier.stamina > 30;
  return { action: null, moveTo: { x: tx, y: ty }, sprint, pressured: underPress, difficulty: diff };
}

// A teammate without the ball: hold the shape, but when our carrier is
// near, step into a passing angle; the striker runs beyond the last line.
export function supportIntent(match, player) {
  const dir = match.attackDir(player.team);
  const ball = match.ball;
  const home = formationPoint(player, dir, ball);
  const ourBall = ball.owner && ball.owner.team === player.team;

  if (ourBall) {
    const carrier = ball.owner;
    if (player.role === 'ST') {
      const runX = clamp(carrier.x + dir * 230, PITCH.left + 60, PITCH.right - 60);
      const runY = clamp(PITCH.centerY + (carrier.y < PITCH.centerY ? 84 : -84), PITCH.top + 46, PITCH.bottom - 46);
      return { moveTo: { x: runX, y: runY }, sprint: distance(player, { x: runX, y: runY }) > 130 };
    }
    if (player.role === 'MF') {
      const angleY = player.anchorY < 0 ? -118 : player.anchorY > 0 ? 118 : 0;
      return {
        moveTo: {
          x: clamp(carrier.x + dir * 96, PITCH.left + 40, PITCH.right - 40),
          y: clamp(carrier.y + angleY, PITCH.top + 36, PITCH.bottom - 36),
        },
        sprint: false,
      };
    }
    return { moveTo: { x: home.x + dir * 40, y: home.y }, sprint: false };
  }

  // Defending: stay goal-side of home, tighter when the ball is close.
  const goal = ownGoalPoint(dir);
  const squeeze = clamp(1 - distance(player, ball) / 520, 0.15, 0.6);
  return {
    moveTo: {
      x: home.x + (goal.x - home.x) * squeeze * 0.35,
      y: home.y + (ball.y - home.y) * squeeze * 0.3,
    },
    sprint: false,
  };
}

// Defenders: the nearest hunts the ball (aiming at where it will be), the
// second screens the pass to the most dangerous opponent, the rest mark
// goal-side. `pressBoost` is the human's team-press command.
export function defenderIntent(match, player, rank, pressBoost) {
  const ball = match.ball;
  const dir = match.attackDir(player.team);
  const carrier = ball.owner;
  const diff = match.difficulty;
  const pressReach = (player.team === 0 ? pressBoost : diff.press);

  if (rank === 0 && carrier) {
    const lead = clamp(distance(player, carrier) / PLAYER.sprintSpeed, 0.1, 0.7);
    return {
      moveTo: { x: carrier.x + carrier.vx * lead * 0.6, y: carrier.y + carrier.vy * lead * 0.6 },
      // Radu the Hunter never jogs at the ball.
      sprint: pressReach > 0.7 || distance(player, carrier) > 90 || (player.star && player.ability === 'hunter'),
      hunt: true,
    };
  }
  if (rank === 1 && carrier) {
    const danger = choosePass(match, carrier, null);
    if (danger) {
      return {
        moveTo: {
          x: (carrier.x + danger.x) / 2,
          y: (carrier.y + danger.y) / 2,
        },
        sprint: false,
      };
    }
  }
  const home = formationPoint(player, dir, ball);
  const goal = ownGoalPoint(dir);
  // Mark the opponent nearest this defender's home slot, so the back
  // line spreads across runners instead of collapsing on one man.
  const mark = nearestPlayer(match.teams[1 - player.team].players, home, (p) => p.role !== 'GK');
  if (mark && distance(player, mark) < 210) {
    return {
      moveTo: { x: (mark.x + goal.x) / 2 + (mark.x - goal.x) * 0.18, y: mark.y },
      sprint: false,
    };
  }
  return { moveTo: home, sprint: false };
}

// The keeper lives on the ball-to-goal line, a step off the line, and
// shuffles with the play. Diving at shots is handled in match.js.
export function keeperIntent(match, keeper) {
  const dir = match.attackDir(keeper.team);
  const goal = ownGoalPoint(dir);
  const ball = match.ball;
  const lineX = goal.x + dir * 26;
  const ballDist = Math.abs(ball.x - goal.x);
  const advance = clamp(46 - ballDist * 0.06, 10, 40);
  const t = clamp(ballDist / PITCH.width, 0.08, 0.5);
  const y = PITCH.centerY + (ball.y - PITCH.centerY) * (1 - t * 1.15);
  return {
    moveTo: { x: lineX + dir * advance * 0.4, y: clamp(y, PITCH.centerY - PITCH.goalHalf - 24, PITCH.centerY + PITCH.goalHalf + 24) },
    sprint: false,
  };
}

// Chasing a loose ball: run to where it will be when you arrive,
// allowing for the grass slowing it down.
export function chaseIntent(match, player) {
  const ball = match.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  const dist = distance(player, ball);
  const lead = clamp(dist / Math.max(speed, 60), 0.05, 0.8);
  return {
    moveTo: { x: ball.x + ball.vx * lead * 0.72, y: ball.y + ball.vy * lead * 0.72 },
    sprint: dist > 110,
  };
}
