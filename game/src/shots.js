// Screenshot scenes (?shot=cover|menu|goal|fulltime). Each scene plays
// the real simulation forward from a fresh match with both teams driven
// by the game's own AI, so every frame is a moment a real match reaches
// — the cover stops mid-attack, the goal scene stops inside the
// celebration, and the full-time scene plays a whole match to its end.

import { STEP } from './config.js';

const dummyInput = {
  moveX: 0, moveY: 0, sprint: false,
  aimX: 1000, aimY: 360, mouseDown: false, mouseHeldFor: 0,
  passPressed: false, throughPressed: false, tacklePressed: false,
  pressHeld: false, switchPressed: false, shootHeld: false,
  shootReleased: false, pausePressed: false, confirmPressed: false,
  anyPressed: false, clicked: null,
  tick() {}, consume() {}, takeClick() { return null; }, wasPressed() { return false; },
};

// Play the demo match until `until(match)` says the frame is ready, with
// a hard cap so staging always terminates.
function playUntil(match, until, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i++) {
    match.step(STEP, dummyInput);
    if (until(match)) return true;
  }
  return false;
}

// A good cover frame: Leo himself has just struck it late in the match —
// ball rising on its golden trail, the keeper mid-dive, bodies converging
// on the box, and the scoreboard telling a story.
function isCoverMoment(match) {
  if (match.phase !== 'play' || match.minutes < 50 || match.banner) return false;
  const ball = match.ball;
  if (ball.shotBy !== 0 || ball.owner) return false;
  if (!ball.lastTouch || !ball.lastTouch.star) return false;
  const gk = match.teams[1].players[0];
  // The keeper must be visibly mid-dive and the ball well clear of
  // Leo's boot, so the golden trail reads across the frame.
  if (gk.diveTimer < 0.1) return false;
  if (ball.z < 8) return false;
  const dx = ball.x - ball.lastTouch.x;
  const dy = ball.y - ball.lastTouch.y;
  if (dx * dx + dy * dy < 45 * 45) return false;
  const dir = match.attackDir(0);
  const goalX = dir > 0 ? 1184 : 96;
  if (Math.abs(ball.x - goalX) > 175) return false;
  if (ball.y < 230 || ball.y > 520) return false;
  const attackers = match.teams[0].players.filter((p) => (dir > 0 ? p.x > 820 : p.x < 460)).length;
  const defenders = match.teams[1].players.filter((p) => (dir > 0 ? p.x > 820 : p.x < 460)).length;
  return attackers >= 2 && defenders >= 3;
}

export function stageShot(name, match) {
  if (name === 'menu') {
    match.startMatch('cup', 'pro', 0, true, 'attack');
    playUntil(match, (m) => m.minutes > 12, 40);
    return { screen: 'menu' };
  }
  if (name === 'goal') {
    // A late goal, not a routine one: the clock says the match is on
    // the line and the crowd is on its feet.
    match.startMatch('quick', 'pro', 0, true, 'attack');
    let goalAt = null;
    playUntil(match, (m) => {
      if (m.phase === 'goal' && m.lastScorer && m.lastScorer.team === 0 && m.minutes >= 72 && goalAt === null) goalAt = m.elapsed;
      return goalAt !== null && m.elapsed - goalAt > 0.85;
    }, 600);
    return { screen: 'match' };
  }
  if (name === 'fulltime') {
    // The payoff frame: the cup final won, trophy out, star duel settled.
    match.startMatch('cup', 'pro', 2, false, 'attack');
    match.demo = true; // both sides AI-driven, but the match must end
    match.attract = false;
    playUntil(match, (m) => m.phase === 'fulltime', 400);
    match.demo = false;
    const champion = match.result && match.result.winner === 0;
    return { screen: 'fulltime', champion };
  }
  // cover (default) — the 2-2-2 puts two strikers on the last line, so
  // Leo's Rocket Shot frame has bodies converging on the box.
  match.startMatch('quick', 'pro', 0, true, 'attack');
  const found = playUntil(match, isCoverMoment, 260);
  if (!found) {
    // Fall back to any Leo shot in flight late on.
    playUntil(match, (m) => {
      if (m.phase !== 'play' || m.minutes < 50 || m.banner) return false;
      const b = m.ball;
      if (b.shotBy !== 0 || b.owner || !b.lastTouch || !b.lastTouch.star) return false;
      const dir = m.attackDir(0);
      const progress = dir > 0 ? b.x : 1280 - b.x;
      return b.z >= 9 && progress >= 800;
    }, 120);
  }
  return { screen: 'match' };
}
