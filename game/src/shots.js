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

// A good cover frame: a Neon shot in flight late in the match — ball
// rising with its trail, the keeper diving, bodies converging on the
// box, and the scoreboard telling a story.
function isCoverMoment(match) {
  if (match.phase !== 'play' || match.minutes < 50 || match.banner) return false;
  const ball = match.ball;
  if (ball.shotBy !== 0 || ball.owner) return false;
  if (ball.z < 14) return false;
  const dir = match.attackDir(0);
  const progress = dir > 0 ? ball.x : 1280 - ball.x;
  if (progress < 800) return false;
  if (ball.y < 230 || ball.y > 520) return false;
  const attackers = match.teams[0].players.filter((p) => (dir > 0 ? p.x > 820 : p.x < 460)).length;
  const defenders = match.teams[1].players.filter((p) => (dir > 0 ? p.x > 820 : p.x < 460)).length;
  return attackers >= 2 && defenders >= 3;
}

export function stageShot(name, match) {
  if (name === 'menu') {
    match.startMatch('cup', 'pro', 0, true);
    playUntil(match, (m) => m.minutes > 12, 40);
    return { screen: 'menu' };
  }
  if (name === 'goal') {
    match.startMatch('quick', 'pro', 0, true);
    let goalAt = null;
    playUntil(match, (m) => {
      if (m.phase === 'goal' && m.lastScorer && m.lastScorer.team === 0 && goalAt === null) goalAt = m.elapsed;
      return goalAt !== null && m.elapsed - goalAt > 0.85;
    }, 600);
    return { screen: 'match' };
  }
  if (name === 'fulltime') {
    match.startMatch('quick', 'pro', 0, false);
    match.demo = true; // both sides AI-driven, but the match must end
    match.attract = false;
    playUntil(match, (m) => m.phase === 'fulltime', 400);
    match.demo = false;
    return { screen: 'fulltime' };
  }
  // cover (default)
  match.startMatch('quick', 'pro', 0, true);
  const found = playUntil(match, isCoverMoment, 260);
  if (!found) {
    // Fall back to any live attacking frame with a lead on the board.
    playUntil(match, (m) => m.phase === 'play' && m.ball.owner && m.ball.owner.team === 0, 60);
  }
  return { screen: 'match' };
}
