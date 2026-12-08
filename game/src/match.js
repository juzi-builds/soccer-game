// The match itself: clock and halves, possession and tackles, restarts,
// goals and full time, the cup, and the penalty shootout. Rendering and
// menus read this state; ai.js proposes intents and this file carries
// them out so every stat, whistle and banner happens exactly once.

import { BALL, CUP_OPPONENTS, DIFFICULTIES, HOME_TEAM, MODES, PITCH, PLAYER } from './config.js';
import { ballSpeed, createBall, kickBall, passBall, placeBall, stepBall } from './ball.js';
import { clamp, createTeam, distance, drivePlayer, formationPoint, movePlayer, nearestPlayer, separatePlayers } from './players.js';
import { carrierIntent, chaseIntent, choosePass, defenderIntent, goalPoint, keeperIntent, supportIntent } from './ai.js';

const CONFETTI_COLORS = ['#ffd23e', '#2470ff', '#ffffff', '#39d353', '#ff8a3d', '#e83a30'];

export function createMatch(rng, audio) {
  const match = {
    rng,
    audio,
    teams: [createTeam(HOME_TEAM, 0), createTeam(CUP_OPPONENTS[0], 1)],
    ball: createBall(),
    mode: MODES[0],
    difficulty: DIFFICULTIES[1],
    cupStage: 0,
    demo: false,
    phase: 'kickoff',
    phaseTimer: 0,
    half: 1,
    minutes: 0,
    controlled: null,
    charge: 0,
    charging: false,
    pressActive: false,
    banner: null,
    commentary: 'Welcome to Neon City Stadium!',
    commentaryTimer: 0,
    confetti: [],
    crowdLevel: 0.15,
    momentum: [50, 50], // 0..100 per team; pass chains and goals feed it
    passChain: [0, 0], // consecutive completed passes, resets on turnover
    formationId: 'balanced',
    starFlash: null, // { text, timer } — a star's signature moment, named big
    starFlashCooldown: 0,
    subTimer: 0,
    lastScorer: null,
    result: null,
    shootout: null,
    stats: [freshStats(), freshStats()],
    thinkTimers: new Map(),
    intents: new Map(),
    gkHoldTimer: 0,
    kickoffTeam: 0,
    pendingReceiver: null,
  };

  function freshStats() {
    return { shots: 0, onTarget: 0, passes: 0, passAtt: 0, tackles: 0, fouls: 0, possession: 0, saves: 0, starGoals: 0, subs: 0 };
  }

  match.attackDir = (team) => {
    const first = team === 0 ? 1 : -1;
    return match.half === 1 ? first : -first;
  };

  match.clockText = () => {
    const total = Math.floor(match.minutes * 60);
    const mm = String(Math.floor(total / 60)).padStart(2, '0');
    const ss = String(total % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  };

  match.allPlayers = () => [...match.teams[0].players, ...match.teams[1].players];

  function say(text) {
    match.commentary = text;
    match.commentaryTimer = 4.5;
  }
  match.say = say;

  function setBanner(title, sub, seconds) {
    match.banner = { title, sub: sub || '', timer: seconds };
  }

  // A signature star's moment, named in letters a thumbnail can read.
  function flashStar(player) {
    if (!player.star || match.starFlashCooldown > 0) return;
    const def = match.teams[player.team].def;
    match.starFlash = { text: `★ ${def.star.name} — ${def.star.label.toUpperCase()}!`, timer: 1.4 };
    match.starFlashCooldown = 5;
  }

  function burstConfetti(x, y, count) {
    for (let i = 0; i < count; i++) {
      match.confetti.push({
        x, y,
        vx: rng.range(-190, 190),
        vy: rng.range(-260, -40),
        life: rng.range(1.1, 2.4),
        color: rng.pick(CONFETTI_COLORS),
        size: rng.range(3, 7),
        rot: rng.range(0, Math.PI),
      });
    }
  }

  function placeFormation(kickoffTeam) {
    for (const team of match.teams) {
      const dir = match.attackDir(team.index);
      for (const player of team.players) {
        const point = formationPoint(player, dir, { x: PITCH.centerX, y: PITCH.centerY });
        player.x = point.x;
        player.y = point.y;
        player.vx = 0;
        player.vy = 0;
        player.faceX = dir;
        player.faceY = 0;
        player.tackleTimer = 0;
      }
    }
    const striker = match.teams[kickoffTeam].players[6];
    striker.x = PITCH.centerX - match.attackDir(kickoffTeam) * 16;
    striker.y = PITCH.centerY;
    placeBall(match.ball, PITCH.centerX, PITCH.centerY);
    match.ball.owner = striker;
    match.ball.lastTouch = striker;
    match.controlled = kickoffTeam === 0 ? striker : nearestOutfield(0);
    match.pendingReceiver = null;
    match.charge = 0;
    match.charging = false;
  }

  function nearestOutfield(teamIndex) {
    return nearestPlayer(match.teams[teamIndex].players, match.ball, (p) => p.role !== 'GK');
  }

  match.startMatch = (modeId, difficultyId, cupStage, demo, formationId) => {
    match.mode = MODES.find((m) => m.id === modeId) || MODES[0];
    match.difficulty = DIFFICULTIES.find((d) => d.id === difficultyId) || DIFFICULTIES[1];
    match.cupStage = cupStage || 0;
    match.demo = !!demo;
    match.attract = !!demo;
    match.formationId = formationId || match.formationId || 'balanced';
    match.starFlash = null;
    match.starFlashCooldown = 0;
    match.subTimer = 0;
    const opponent = match.mode.id === 'cup' ? CUP_OPPONENTS[match.cupStage] : CUP_OPPONENTS[0];
    // Your shape is your choice; each cup opponent brings its own.
    match.teams = [createTeam(HOME_TEAM, 0, match.formationId), createTeam(opponent, 1)];
    match.momentum = [50, 50];
    match.passChain = [0, 0];
    for (const player of match.teams[1].players) player.speedScale = match.difficulty.speed;
    match.stats = [freshStats(), freshStats()];
    match.half = 1;
    match.minutes = 0;
    match.result = null;
    match.shootout = null;
    match.kickoffTeam = 0;
    match.confetti.length = 0;
    match.thinkTimers.clear();
    match.intents.clear();
    if (match.mode.id === 'shootout') {
      startShootout(false);
      return;
    }
    placeFormation(0);
    match.phase = 'kickoff';
    match.phaseTimer = 1.3;
    setBanner(match.demo ? 'NEON CUP' : 'KICK OFF', `${match.teams[0].def.name} vs ${match.teams[1].def.name}`, 1.3);
    say(match.demo ? 'The teams are out under the lights!' : 'And we are under way at Neon City Stadium!');
    if (!match.demo) audio.whistle(1);
  };

  // ---------- kicking actions (shared by human and AI) ----------

  function doPass(carrier, receiver, through) {
    if (!receiver) return;
    passBall(match.ball, carrier, receiver, through);
    match.stats[carrier.team].passAtt += 1;
    match.pendingReceiver = receiver;
    audio.pass();
    if (carrier.star && carrier.ability === 'compass') {
      flashStar(carrier);
      say(`Perfect Pass — ${carrier.name} finds ${receiver.name} in stride!`);
    } else if (through) say(`${carrier.name} threads it through for ${receiver.name}!`);
    else if (rng.chance(0.3)) say(`${carrier.name} slides it to ${receiver.name}.`);
  }

  function doShoot(carrier, aimX, aimY, power) {
    // Signature stars shoot their own way: Leo's Rocket Shot flies
    // harder and bends more; Dante's finishing is ice-cold.
    const rocket = carrier.star && carrier.ability === 'rocket';
    const powerEff = rocket ? Math.min(1.15, power * 1.12) : power;
    const speed = BALL.shotSpeedMin + (BALL.shotSpeedMax - BALL.shotSpeedMin) * powerEff;
    const lift = powerEff * powerEff * 320;
    // Curl: aim at a corner and the ball bends back toward the middle,
    // the classic far-post finish. Stronger shots bend more.
    const dir = match.attackDir(carrier.team);
    const off = clamp((aimY - PITCH.centerY) / PITCH.goalHalf, -1, 1);
    const curl = -off * 0.85 * dir * (0.5 + powerEff * 0.7) * (rocket ? 1.5 : 1);
    kickBall(match.ball, carrier, aimX, aimY, speed, lift, curl);
    match.ball.shotBy = carrier.team;
    match.ball.starShot = carrier.star ? carrier.ability : null;
    match.ball.passTarget = null;
    match.pendingReceiver = null;
    const stats = match.stats[carrier.team];
    stats.shots += 1;
    // On target: the shot's line crosses the goal mouth at a legal height.
    const goalX = dir > 0 ? PITCH.right : PITCH.left;
    const t = (goalX - match.ball.x) / (match.ball.vx || 1);
    if (t > 0) {
      const crossY = match.ball.y + match.ball.vy * t;
      if (Math.abs(crossY - PITCH.centerY) < PITCH.goalHalf + 6) stats.onTarget += 1;
    }
    audio.kick(power);
    match.crowdLevel = Math.min(1, match.crowdLevel + 0.35);
    if (carrier.star && (rocket || carrier.ability === 'finisher' || carrier.ability === 'sniper')) flashStar(carrier);
    if (rocket && rng.chance(0.75)) say(`${carrier.name} unleashes the Rocket Shot!`);
    else if (carrier.star && carrier.ability === 'sniper') say(`${carrier.name} — the Sniper lets fly from distance!`);
    else if (carrier.star && carrier.ability === 'finisher') say(`${carrier.name}, ice-cold as ever!`);
    else say(power > 0.75 ? `${carrier.name} lets fly!` : `${carrier.name} shoots!`);
  }

  function attemptTackle(tackler, carrier) {
    if (tackler.tackleTimer > 0) return;
    // A receiver's first touch is protected: the ball cannot be stolen
    // in the same instant it arrives.
    if (carrier.controlTimer > 0) {
      tackler.tackleTimer = 0.3;
      return;
    }
    tackler.tackleTimer = PLAYER.tackleCooldown * (tackler.star && tackler.ability === 'hunter' ? 0.7 : 1);
    const dist = distance(tackler, carrier);
    if (dist > PLAYER.tackleRange + 14) return;
    // Tackling from behind is desperate: it wins less and fouls more.
    const behind = (tackler.x - carrier.x) * carrier.faceX + (tackler.y - carrier.y) * carrier.faceY < -6;
    const skill = tackler.team === 1 ? match.difficulty.press : 1;
    // Radu the Hunter wins duels other men lose.
    const hunterBonus = tackler.star && tackler.ability === 'hunter' ? 0.08 : 0;
    const winChance = clamp((behind ? 0.24 : 0.44) * skill + hunterBonus, 0.08, 0.85);
    audio.tackle();
    if (rng.chance(winChance)) {
      match.ball.owner = tackler;
      match.ball.lastTouch = tackler;
      match.ball.passTarget = null;
      match.pendingReceiver = null;
      match.stats[tackler.team].tackles += 1;
      match.passChain[carrier.team] = 0;
      match.momentum[tackler.team] = Math.min(100, match.momentum[tackler.team] + 5);
      if (tackler.star && tackler.ability === 'hunter') flashStar(tackler);
      say(`${tackler.name} wins it back for ${match.teams[tackler.team].def.name}!`);
      if (tackler.team === 0 && !match.demo) match.controlled = tackler;
      return;
    }
    tackler.speedScale = tackler.team === 1 ? match.difficulty.speed * 0.45 : 0.45;
    setTimeoutSafe(() => {
      tackler.speedScale = tackler.team === 1 ? match.difficulty.speed : 1;
    }, 0.55);
    if (behind && rng.chance(0.2)) {
      match.stats[tackler.team].fouls += 1;
      audio.whistle(1);
      restartFreeKick(carrier.team, carrier.x, carrier.y, `${tackler.name} catches ${carrier.name} from behind — free kick!`);
    } else {
      say(`${carrier.name} rides the challenge!`);
    }
  }

  // The simulation has no wall-clock timers; schedule by phase time.
  const scheduled = [];
  function setTimeoutSafe(fn, seconds) {
    scheduled.push({ fn, at: match.minutes * 60 + seconds, real: match.elapsed + seconds });
  }
  match.elapsed = 0;

  // ---------- restarts ----------

  function resetShape(except) {
    for (const team of match.teams) {
      const dir = match.attackDir(team.index);
      for (const player of team.players) {
        if (player === except) continue;
        const point = formationPoint(player, dir, match.ball);
        player.x = point.x;
        player.y = point.y;
        player.vx = 0;
        player.vy = 0;
      }
    }
  }

  function beginRestart(kind, teamIndex, x, y, message, takerOverride) {
    placeBall(match.ball, x, y);
    resetShape(null);
    const taker = takerOverride || nearestOutfield(teamIndex);
    taker.x = x - match.attackDir(teamIndex) * 14;
    taker.y = y;
    taker.faceX = match.attackDir(teamIndex);
    match.ball.owner = taker;
    match.ball.lastTouch = taker;
    match.controlled = teamIndex === 0 ? taker : nearestOutfield(0);
    match.pendingReceiver = null;
    match.phase = 'restart';
    match.phaseTimer = 1.15;
    setBanner(kind, match.teams[teamIndex].def.name, 1.15);
    say(message);
  }

  function restartFreeKick(teamIndex, x, y, message) {
    beginRestart('FREE KICK', teamIndex, clamp(x, PITCH.left + 30, PITCH.right - 30), clamp(y, PITCH.top + 24, PITCH.bottom - 24), message);
    // Opponents retreat from the ball.
    for (const player of match.teams[1 - teamIndex].players) {
      const d = distance(player, match.ball);
      if (d < 70 && player.role !== 'GK') {
        player.x += (player.x - match.ball.x) * 0.8;
        player.y += (player.y - match.ball.y) * 0.8;
      }
    }
  }

  function handleOut(event) {
    const ball = match.ball;
    const lastTeam = ball.lastTouch ? ball.lastTouch.team : 0;
    if (event === 'out-top' || event === 'out-bottom') {
      const team = 1 - lastTeam;
      const y = event === 'out-top' ? PITCH.top + 8 : PITCH.bottom - 8;
      beginRestart('THROW-IN', team, clamp(ball.x, PITCH.left + 24, PITCH.right - 24), y,
        `Out of play — ${match.teams[team].def.name} throw.`);
      return;
    }
    const leftSide = event === 'out-left';
    const defendingTeam = match.attackDir(0) > 0 ? (leftSide ? 0 : 1) : (leftSide ? 1 : 0);
    if (lastTeam === defendingTeam) {
      // Defender put it behind: corner to the attackers.
      const team = 1 - defendingTeam;
      const cx = leftSide ? PITCH.left + 10 : PITCH.right - 10;
      const cy = ball.y < PITCH.centerY ? PITCH.top + 10 : PITCH.bottom - 10;
      beginRestart('CORNER', team, cx, cy, `Corner to ${match.teams[team].def.name} — bodies in the box!`);
    } else {
      const gk = match.teams[defendingTeam].players[0];
      const gx = leftSide ? PITCH.left + PITCH.sixWidth : PITCH.right - PITCH.sixWidth;
      beginRestart('GOAL KICK', defendingTeam, gx, PITCH.centerY, `${gk.name} restarts play for ${match.teams[defendingTeam].def.name}.`, gk);
    }
  }

  function handleGoal(scoringTeam) {
    const ball = match.ball;
    match.teams[scoringTeam].goals += 1;
    const scorer = ball.lastTouch && ball.lastTouch.team === scoringTeam ? ball.lastTouch : match.teams[scoringTeam].players[6];
    match.lastScorer = scorer;
    if (scorer.star) match.stats[scoringTeam].starGoals += 1;
    match.phase = 'goal';
    match.phaseTimer = 2.7;
    setBanner('GOAL!', `${scorer.name} scores for ${match.teams[scoringTeam].def.name}`, 2.7);
    say(`GOAL! ${scorer.name} finds the net — the crowd erupts!`);
    burstConfetti(ball.x, ball.y, 90);
    burstConfetti(PITCH.centerX, PITCH.top + 30, 50);
    match.crowdLevel = 1;
    match.momentum[scoringTeam] = Math.min(100, match.momentum[scoringTeam] + 25);
    match.momentum[1 - scoringTeam] = Math.max(0, match.momentum[1 - scoringTeam] - 10);
    match.passChain = [0, 0];
    audio.goal();
    for (const player of match.teams[scoringTeam].players) player.kickTimer = 1.4;
  }

  function endMatch() {
    match.phase = 'fulltime';
    audio.whistle(3);
    const home = match.teams[0].goals;
    const away = match.teams[1].goals;
    if (match.mode.id === 'cup' && home === away && !match.demo) {
      say('Level at full time — penalties will decide the cup tie!');
      setBanner('FULL TIME', 'Level — to a penalty shootout', 2.2);
      match.phaseTimer = 2.2;
      match.pendingShootout = true;
      return;
    }
    const winner = home > away ? 0 : home < away ? 1 : -1;
    match.result = { winner, home, away };
    setBanner('FULL TIME', winner === 0 ? `${match.teams[0].def.name} win it!` : winner === 1 ? `${match.teams[1].def.name} take it` : 'Honours even', 3);
    say(winner === 0 ? 'Full time — Neon City celebrate a famous win!' : winner === 1 ? 'Full time — the visitors take the points.' : 'Full time — nothing to split them.');
    if (winner === 0) {
      burstConfetti(PITCH.centerX, PITCH.centerY, 130);
      audio.goal();
    }
  }

  // ---------- shootout ----------

  function startShootout(decider) {
    match.phase = 'shootout';
    match.shootout = {
      decider: !!decider,
      round: 1,
      playerScore: 0,
      aiScore: 0,
      playerKicks: [],
      aiKicks: [],
      turn: 'player-shoot',
      state: 'aim',
      timer: 0,
      aimX: PITCH.right - 8,
      aimY: PITCH.centerY - 52,
      diveChoice: 0, // -1 top, 0 stay, 1 bottom (player as keeper)
      ballFlight: null,
      message: decider ? 'Penalties decide the cup tie!' : 'Five rounds. Beat the keeper!',
      winner: null,
    };
    placeShootoutPlayers();
    setBanner('PENALTY SHOOTOUT', match.teams[0].def.name + ' to kick first', 1.6);
    say(match.shootout.message);
  }
  match.startShootout = startShootout;

  function placeShootoutPlayers() {
    const spotX = PITCH.right - PITCH.spotDist;
    for (const team of match.teams) {
      team.players.forEach((player, i) => {
        // Both squads watch from the halfway line, spread out in two rows.
        player.x = PITCH.centerX - 150 + team.index * 58;
        player.y = PITCH.top + 84 + i * 46;
        player.vx = 0;
        player.vy = 0;
        player.faceX = 1;
        player.faceY = 0;
      });
    }
    const shooter = match.shootout.turn === 'player-shoot' ? match.teams[0].players[6] : match.teams[1].players[6];
    const keeper = match.shootout.turn === 'player-shoot' ? match.teams[1].players[0] : match.teams[0].players[0];
    shooter.x = spotX - 44;
    shooter.y = PITCH.centerY + 16;
    shooter.faceX = 1;
    shooter.faceY = 0;
    keeper.x = PITCH.right - 12;
    keeper.y = PITCH.centerY;
    keeper.faceX = -1;
    keeper.faceY = 0;
    placeBall(match.ball, spotX, PITCH.centerY);
    match.ball.owner = null;
  }

  function shootoutDecided() {
    const s = match.shootout;
    const playerLeft = 5 - s.playerKicks.length;
    const aiLeft = 5 - s.aiKicks.length;
    if (s.round <= 5) {
      if (s.playerScore > s.aiScore + aiLeft) return 0;
      if (s.aiScore > s.playerScore + playerLeft) return 1;
      if (s.playerKicks.length === 5 && s.aiKicks.length === 5 && s.playerScore !== s.aiScore) {
        return s.playerScore > s.aiScore ? 0 : 1;
      }
      return null;
    }
    if (s.playerKicks.length === s.aiKicks.length && s.playerScore !== s.aiScore) {
      return s.playerScore > s.aiScore ? 0 : 1;
    }
    return null;
  }

  function stepShootout(dt, input) {
    const s = match.shootout;
    const ball = match.ball;
    s.timer += dt;
    const spotX = PITCH.right - PITCH.spotDist;
    const keeper = s.turn === 'player-shoot' ? match.teams[1].players[0] : match.teams[0].players[0];
    const shooter = s.turn === 'player-shoot' ? match.teams[0].players[6] : match.teams[1].players[6];

    if (s.state === 'aim') {
      if (s.turn === 'player-shoot') {
        s.aimX = clamp(input.aimX, PITCH.right - 60, PITCH.right + 24);
        s.aimY = clamp(input.aimY, PITCH.centerY - PITCH.goalHalf - 26, PITCH.centerY + PITCH.goalHalf + 26);
        if (input.passPressed || input.shootReleased || input.confirmPressed) {
          const read = match.difficulty.id === 'legend' ? 0.5 : match.difficulty.id === 'pro' ? 0.34 : 0.2;
          const aimSide = s.aimY < PITCH.centerY - 14 ? -1 : s.aimY > PITCH.centerY + 14 ? 1 : 0;
          const dive = rng.chance(read) ? aimSide : rng.int(-1, 1);
          s.ballFlight = { tx: s.aimX, ty: s.aimY, dive, t: 0 };
          s.state = 'flight';
          s.timer = 0;
          audio.kick(0.8);
        }
      } else {
        // AI shooter runs up; the player picks a dive side in time.
        if (input.wasPressed && input.wasPressed('KeyA')) s.diveChoice = -1;
        if (input.wasPressed && input.wasPressed('KeyD')) s.diveChoice = 1;
        if (input.wasPressed && input.wasPressed('ArrowUp')) s.diveChoice = -1;
        if (input.wasPressed && input.wasPressed('ArrowDown')) s.diveChoice = 1;
        const click = input.takeClick ? input.takeClick() : null;
        if (click) s.diveChoice = click.y < PITCH.centerY ? -1 : 1;
        shooter.x = spotX - 44 + Math.min(30, s.timer * 26);
        if (s.timer > 1.35) {
          const corner = rng.pick([-1, 1]);
          const aimErr = rng.spread(match.difficulty.shotAim * 0.7);
          s.ballFlight = {
            tx: PITCH.right + 6,
            ty: PITCH.centerY + corner * (PITCH.goalHalf - 16) + aimErr,
            dive: s.diveChoice,
            t: 0,
          };
          s.state = 'flight';
          s.timer = 0;
          audio.kick(0.8);
        }
      }
    } else if (s.state === 'flight') {
      const flight = s.ballFlight;
      flight.t += dt * 3.1;
      const t = Math.min(1, flight.t);
      ball.x = spotX + (flight.tx - spotX) * t;
      ball.y = PITCH.centerY + (flight.ty - PITCH.centerY) * t;
      ball.z = Math.sin(t * Math.PI) * 26;
      ball.spin += dt * 9;
      keeper.y = PITCH.centerY + flight.dive * 62 * Math.min(1, t * 1.6);
      keeper.diveTimer = 0.4;
      keeper.diveDirY = flight.dive;
      if (t >= 1) {
        const inMouth = Math.abs(flight.ty - PITCH.centerY) < PITCH.goalHalf;
        const saved = inMouth && Math.abs(ball.y - keeper.y) < 40;
        const scored = inMouth && !saved;
        if (s.turn === 'player-shoot') {
          s.playerKicks.push(scored);
          if (scored) s.playerScore += 1;
          s.message = scored ? `${shooter.name} buries it!` : saved ? `${keeper.name} reads it — saved!` : 'Wide of the post!';
        } else {
          s.aiKicks.push(scored);
          if (scored) s.aiScore += 1;
          s.message = scored ? `${shooter.name} scores for ${match.teams[1].def.name}.` : saved ? `${keeper.name} saves it! The crowd roars!` : 'He puts it wide!';
        }
        if (scored) {
          audio.goal();
          burstConfetti(PITCH.right - 20, ball.y, 40);
        } else if (saved) audio.save();
        say(s.message);
        s.state = 'result';
        s.timer = 0;
      }
    } else if (s.state === 'result') {
      if (s.timer > 1.5) {
        const winner = shootoutDecided();
        if (winner !== null) {
          s.winner = winner;
          s.state = 'done';
          match.result = { winner, home: s.playerScore, away: s.aiScore, shootout: true };
          setBanner(winner === 0 ? 'SHOOTOUT WON!' : 'SHOOTOUT LOST', `${match.teams[0].def.short} ${s.playerScore}–${s.aiScore} ${match.teams[1].def.short} on penalties`, 3);
          if (winner === 0) {
            burstConfetti(PITCH.centerX, PITCH.centerY, 140);
            audio.goal();
          }
          audio.whistle(2);
          return;
        }
        if (s.turn === 'player-shoot') {
          s.turn = 'player-keep';
        } else {
          s.turn = 'player-shoot';
          s.round += 1;
        }
        s.diveChoice = 0;
        s.state = 'aim';
        s.timer = 0;
        s.message = s.turn === 'player-shoot' ? `Round ${s.round}: ${match.teams[0].players[6].name} steps up…` : `Round ${s.round}: ${match.teams[1].players[6].name} to shoot — pick your dive!`;
        say(s.message);
        placeShootoutPlayers();
      }
    }
    updateConfetti(dt);
  }

  // ---------- per-team stepping ----------

  function humanTeamStep(dt, input) {
    const team = match.teams[0];
    const ball = match.ball;
    if (match.demo) {
      aiTeamStep(dt, 0);
      return;
    }
    // Who am I? The carrier when we have it, else the nearest outfielder
    // (Q cycles to the next nearest).
    if (ball.owner && ball.owner.team === 0 && ball.owner.role !== 'GK') {
      match.controlled = ball.owner;
    } else if (!match.controlled || match.controlled.team !== 0 || match.controlled.role === 'GK') {
      match.controlled = nearestOutfield(0);
    }
    if (input.switchPressed && !(ball.owner && ball.owner.team === 0)) {
      const sorted = team.players
        .filter((p) => p.role !== 'GK')
        .sort((a, b) => distance(a, ball) - distance(b, ball));
      const idx = sorted.indexOf(match.controlled);
      match.controlled = sorted[(idx + 1) % Math.min(3, sorted.length)];
    }
    const me = match.controlled;
    match.pressActive = input.pressHeld && !(ball.owner && ball.owner.team === 0);

    drivePlayer(me, input.moveX, input.moveY, dt, input.sprint);
    if (ball.owner === me) {
      me.speedScale = 1;
      if (input.shootHeld) {
        match.charging = true;
        match.charge = Math.min(1, match.charge + dt / 0.8);
        const dx = input.aimX - me.x;
        const dy = input.aimY - me.y;
        const len = Math.hypot(dx, dy) || 1;
        me.faceX = dx / len;
        me.faceY = dy / len;
      }
      if (input.shootReleased && match.charging) {
        const power = 0.25 + match.charge * 0.75;
        const err = match.charge > 0.86 ? rng.spread(30) : rng.spread(6);
        doShoot(me, input.aimX, input.aimY + err, power);
        match.charging = false;
        match.charge = 0;
      } else if (input.passPressed) {
        doPass(me, choosePass(match, me, { x: input.aimX, y: input.aimY }), false);
        match.charging = false;
        match.charge = 0;
      } else if (input.throughPressed) {
        doPass(me, choosePass(match, me, { x: input.aimX, y: input.aimY }), true);
        match.charging = false;
        match.charge = 0;
      }
    } else {
      match.charging = false;
      match.charge = 0;
      if (ball.owner && ball.owner.team === 1 && input.tacklePressed) {
        attemptTackle(me, ball.owner);
      }
    }

    // Teammates: keeper guards, the rest support or defend.
    const defending = ball.owner && ball.owner.team === 1;
    const aiMates = team.players.filter((p) => p !== me);
    const ranked = aiMates
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a, ball) - distance(b, ball));
    for (const player of aiMates) {
      if (player.role === 'GK') {
        keeperStep(dt, player);
        continue;
      }
      if (ball.passTarget === player) {
        const intent = chaseIntent(match, player);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
      } else if (defending) {
        const rank = ranked.indexOf(player);
        const intent = defenderIntent(match, player, rank, match.pressActive ? 1.4 : 0.75);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
        if (rank === 0 && match.pressActive && ball.owner && distance(player, ball.owner) < 30) {
          attemptTackle(player, ball.owner);
        }
      } else if (!ball.owner && ranked.indexOf(player) === 0 && distance(player, ball) < distance(me, ball)) {
        const intent = chaseIntent(match, player);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
      } else {
        const intent = supportIntent(match, player);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
      }
    }
  }

  function keeperStep(dt, keeper) {
    const ball = match.ball;
    // Shot-stopping: a shot heading at our goal inside reach gets a dive.
    if (ball.shotBy !== null && ball.shotBy !== keeper.team && !ball.owner) {
      const goal = { x: keeper.team === 0 ? (match.attackDir(0) > 0 ? PITCH.left : PITCH.right) : (match.attackDir(1) > 0 ? PITCH.left : PITCH.right), y: PITCH.centerY };
      const heading = (goal.x - ball.x) * ball.vx > 0;
      const distGoal = Math.abs(goal.x - ball.x);
      if (heading && distGoal < 175) {
        const t = distGoal / Math.max(Math.abs(ball.vx), 1);
        const crossY = ball.y + ball.vy * t;
        // Dante's finishing wrong-foots keepers: their reach shrinks;
        // Kaito's placed long shots stretch them almost as far.
        const reach = (keeper.team === 1 ? match.difficulty.gkReach : 1.02) * 42 * (ball.starShot === 'finisher' ? 0.78 : ball.starShot === 'sniper' ? 0.88 : 1);
        keeper.diveTimer = 0.35;
        keeper.diveDirY = crossY < keeper.y ? -1 : 1;
        movePlayer(keeper, goal.x - match.attackDir(keeper.team) * -14, crossY, dt, false);
        if (Math.abs(ball.x - keeper.x) < 26 && Math.abs(crossY - keeper.y) < reach && ball.z < 60) {
          // Parry it away from goal, out to the side.
          const away = match.attackDir(keeper.team);
          ball.vx = away * rng.range(240, 360);
          ball.vy = (ball.y < PITCH.centerY ? -1 : 1) * rng.range(120, 260);
          ball.vz = 90;
          ball.shotBy = null;
          ball.lastTouch = keeper;
          match.stats[keeper.team].saves += 1;
          audio.save();
          say(`What a save by ${keeper.name}!`);
          match.crowdLevel = Math.min(1, match.crowdLevel + 0.3);
          return;
        }
      }
    }
    // Holding the ball: distribute to an open teammate.
    if (ball.owner === keeper) {
      match.gkHoldTimer += dt;
      if (match.gkHoldTimer > 0.8) {
        match.gkHoldTimer = 0;
        const receiver = choosePass(match, keeper, null) || match.teams[keeper.team].players[4];
        doPass(keeper, receiver, false);
        say(`${keeper.name} rolls it out to ${receiver.name}.`);
      }
      return;
    }
    const intent = keeperIntent(match, keeper);
    movePlayer(keeper, intent.moveTo.x, intent.moveTo.y, dt, false);
  }

  function aiTeamStep(dt, teamIndex) {
    const team = match.teams[teamIndex];
    const ball = match.ball;
    const carrier = ball.owner && ball.owner.team === teamIndex ? ball.owner : null;
    const defending = ball.owner && ball.owner.team !== teamIndex;
    const ranked = team.players
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => distance(a, ball) - distance(b, ball));

    for (const player of team.players) {
      if (player.role === 'GK') {
        keeperStep(dt, player);
        continue;
      }
      if (player === carrier) {
        let timer = match.thinkTimers.get(player.id) || 0;
        timer -= dt;
        if (timer <= 0) {
          const intent = carrierIntent(match, player, rng);
          match.intents.set(player.id, intent);
          timer = match.difficulty.react * rng.range(0.7, 1.3);
          if (intent.action) {
            if (intent.action.kind === 'shoot') {
              const aim = intent.action.aim;
              // Kaito the Sniper barely misses his spot, even from range.
              const err = rng.spread(match.difficulty.shotAim * (player.star && player.ability === 'sniper' ? 0.35 : 1));
              doShoot(player, aim.x, aim.y + err, clamp(0.35 + aim.dist / 520, 0.35, 0.9));
            } else {
              doPass(player, intent.action.receiver, intent.action.kind === 'through');
            }
          }
        }
        match.thinkTimers.set(player.id, timer);
        const intent = match.intents.get(player.id) || { moveTo: goalPoint(match.attackDir(teamIndex)), sprint: false };
        if (ball.owner === player) {
          const keepScale = player.speedScale;
          player.speedScale = keepScale * (PLAYER.carrierSpeed / PLAYER.walkSpeed);
          movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
          player.speedScale = keepScale;
        }
        continue;
      }
      if (ball.passTarget === player) {
        const intent = chaseIntent(match, player);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
      } else if (defending) {
        const rank = ranked.indexOf(player);
        const intent = defenderIntent(match, player, rank, match.difficulty.press);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
        if (rank === 0 && ball.owner && distance(player, ball.owner) < 30) {
          attemptTackle(player, ball.owner);
        }
      } else if (!ball.owner) {
        const rank = ranked.indexOf(player);
        if (rank === 0 || ball.passTarget === player) {
          const intent = chaseIntent(match, player);
          movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
        } else {
          const intent = supportIntent(match, player);
          movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
        }
      } else {
        const intent = supportIntent(match, player);
        movePlayer(player, intent.moveTo.x, intent.moveTo.y, dt, intent.sprint);
      }
    }
  }

  // ---------- substitutions ----------

  // Fresh legs: a side whose outfielder is running on empty swaps him
  // for a named substitute (three per team). The slot and the shape stay;
  // the name, number and stamina change, and the crowd hears about it.
  function maybeSubstitutions(dt) {
    match.subTimer -= dt;
    if (match.subTimer > 0 || match.phase !== 'play') return;
    match.subTimer = 2;
    // Second-half coaching: the hardest-working legs fade first, and a
    // starter below half a tank after the break makes way for fresh
    // ones before he becomes a liability.
    if (match.minutes < 55) return;
    for (const team of match.teams) {
      if (team.subsUsed >= 3 || team.bench.length === 0) continue;
      if (match.minutes < team.subCooldownUntil) continue;
      const tired = team.players
        .filter((p) => p.role !== 'GK' && !p.star && match.ball.owner !== p && p.stamina < 60)
        .sort((a, b) => a.stamina - b.stamina)[0];
      if (!tired) continue;
      const sub = team.bench.shift();
      const offName = tired.name;
      tired.name = sub.name;
      tired.number = sub.number;
      tired.stamina = 100;
      tired.tackleTimer = 0;
      team.subsUsed += 1;
      team.subCooldownUntil = match.minutes + 10;
      match.stats[team.index].subs += 1;
      say(`Substitution: ${sub.name} on for ${offName} — fresh legs for ${team.def.name}!`);
      match.crowdLevel = Math.min(1, match.crowdLevel + 0.15);
    }
  }

  // ---------- ball collection ----------

  function collectBall(dt) {
    const ball = match.ball;
    if (ball.owner) return;
    const speed = ballSpeed(ball);
    for (const player of match.allPlayers()) {
      const dist = distance(player, ball);
      if (player.role === 'GK') {
        if (dist < 26 && speed < 300 && ball.z < 30) {
          if (ball.shotBy !== null && ball.shotBy !== player.team) match.stats[player.team].saves += 1;
          ball.owner = player;
          ball.lastTouch = player;
          ball.passTarget = null;
          ball.shotBy = null;
          match.gkHoldTimer = 0;
          return;
        }
        continue;
      }
      const isTarget = ball.passTarget === player;
      // A pass runs to its receiver: other teammates let it travel
      // unless it has nearly stopped at their feet.
      if (ball.passTarget && !isTarget && player.team === ball.passTarget.team && speed > 130) continue;
      const reach = PLAYER.controlRadius + (isTarget ? 16 : 0);
      if (dist < reach && ball.z < 30) {
        if (speed > 430 && !isTarget) {
          // A driven ball ricochets off a body: a block.
          ball.vx = -ball.vx * 0.45 + rng.spread(90);
          ball.vy = -ball.vy * 0.45 + rng.spread(90);
          ball.shotBy = null;
          ball.passTarget = null;
          ball.lastTouch = player;
          say(`Blocked by ${player.name}!`);
          return;
        }
        if (ball.passTarget && ball.lastTouch && ball.lastTouch.team === player.team) {
          match.stats[player.team].passes += 1;
          match.passChain[player.team] += 1;
          match.momentum[player.team] = Math.min(100, match.momentum[player.team] + 4 + (match.passChain[player.team] >= 3 ? 3 : 0));
          if (match.passChain[player.team] === 4) say(`${match.teams[player.team].def.name} are flowing — the crowd senses it!`);
        } else if (ball.lastTouch && ball.lastTouch.team !== player.team) {
          match.passChain[ball.lastTouch.team] = 0;
        }
        ball.owner = player;
        ball.lastTouch = player;
        ball.passTarget = null;
        ball.shotBy = null;
        player.controlTimer = 0.4;
        match.pendingReceiver = null;
        if (player.team === 0 && !match.demo) match.controlled = player;
        return;
      }
    }
  }

  function updateConfetti(dt) {
    for (let i = match.confetti.length - 1; i >= 0; i--) {
      const piece = match.confetti[i];
      piece.life -= dt;
      piece.vy += 320 * dt;
      piece.vx *= 0.985;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += dt * 5;
      if (piece.life <= 0) match.confetti.splice(i, 1);
    }
  }

  // ---------- main step ----------

  match.step = (dt, input) => {
    match.elapsed += dt;
    for (let i = scheduled.length - 1; i >= 0; i--) {
      if (match.elapsed >= scheduled[i].real) {
        scheduled[i].fn();
        scheduled.splice(i, 1);
      }
    }
    if (match.banner) {
      match.banner.timer -= dt;
      if (match.banner.timer <= 0) match.banner = null;
    }
    if (match.starFlash) {
      match.starFlash.timer -= dt;
      if (match.starFlash.timer <= 0) match.starFlash = null;
    }
    if (match.starFlashCooldown > 0) match.starFlashCooldown -= dt;
    if (match.commentaryTimer > 0) match.commentaryTimer -= dt;
    for (const player of match.allPlayers()) {
      if (player.tackleTimer > 0) player.tackleTimer -= dt;
      if (player.controlTimer > 0) player.controlTimer -= dt;
      if (player.diveTimer > 0) player.diveTimer -= dt;
      if (player.kickTimer > 0) player.kickTimer -= dt;
    }
    match.crowdLevel = Math.max(0.12, match.crowdLevel - dt * 0.08);
    audio.crowdSwell(match.crowdLevel);
    // Momentum drifts back to even; a hot team recovers its legs faster,
    // a cold team feels every sprint.
    for (const t of [0, 1]) {
      match.momentum[t] += (50 - match.momentum[t]) * Math.min(1, dt * 0.06);
      const regen = match.momentum[t] > 65 ? 1.4 : match.momentum[t] < 35 ? 0.75 : 1;
      for (const player of match.teams[t].players) player.regenScale = regen;
    }

    if (match.phase === 'shootout') {
      stepShootout(dt, input);
      return;
    }

    if (match.phase === 'kickoff' || match.phase === 'restart' || match.phase === 'goal' || match.phase === 'halftime') {
      match.phaseTimer -= dt;
      // Players drift to shape while the banner shows.
      for (const team of match.teams) {
        for (const player of team.players) {
          if (match.ball.owner === player) continue;
          const home = formationPoint(player, match.attackDir(team.index), match.ball);
          movePlayer(player, home.x, home.y, dt, false);
        }
      }
      separatePlayers(match.allPlayers());
      updateConfetti(dt);
      if (match.phaseTimer <= 0) {
        if (match.phase === 'goal') {
          const conceding = match.lastScorer.team === 0 ? 1 : 0;
          placeFormation(conceding);
          match.phase = 'kickoff';
          match.phaseTimer = 1.0;
          setBanner('KICK OFF', match.teams[conceding].def.name + ' restart', 1.0);
        } else if (match.phase === 'halftime') {
          match.half = 2;
          placeFormation(1 - match.kickoffTeam);
          match.phase = 'kickoff';
          match.phaseTimer = 1.1;
          setBanner('SECOND HALF', 'Teams swap ends', 1.1);
          audio.whistle(1);
        } else {
          match.phase = 'play';
        }
      }
      return;
    }

    if (match.phase === 'fulltime') {
      match.phaseTimer -= dt;
      updateConfetti(dt);
      if (match.pendingShootout && match.phaseTimer <= 0) {
        match.pendingShootout = false;
        startShootout(true);
      }
      return;
    }

    // Play: the clock runs, possession accrues.
    const matchSeconds = match.mode.matchSeconds || 90;
    match.minutes += dt * (90 / matchSeconds);
    if (match.ball.owner) match.stats[match.ball.owner.team].possession += dt;

    if (match.minutes >= 45 && match.half === 1) {
      match.phase = 'halftime';
      match.phaseTimer = 2.4;
      setBanner('HALF TIME', `${match.teams[0].def.short} ${match.teams[0].goals}–${match.teams[1].goals} ${match.teams[1].def.short}`, 2.4);
      say('Half time — a breather, then the teams swap ends.');
      audio.whistle(2);
      for (const player of match.allPlayers()) player.stamina = Math.min(100, player.stamina + 25);
      return;
    }
    if (match.minutes >= 90) {
      match.minutes = 90;
      if (match.attract) {
        match.startMatch(match.mode.id, match.difficulty.id, match.cupStage, true);
        return;
      }
      endMatch();
      return;
    }

    humanTeamStep(dt, input);
    aiTeamStep(dt, 1);
    // Arne at full tilt with the ball is a signature moment too.
    const carrierNow = match.ball.owner;
    if (carrierNow && carrierNow.star && carrierNow.ability === 'spark' && carrierNow.sprinting) flashStar(carrierNow);
    maybeSubstitutions(dt);
    const event = stepBall(match.ball, dt);
    collectBall(dt);
    separatePlayers(match.allPlayers());
    updateConfetti(dt);

    if (event === 'post') {
      audio.post();
      say('Off the post! So close!');
      match.crowdLevel = Math.min(1, match.crowdLevel + 0.4);
    } else if (event === 'goal-left' || event === 'goal-right') {
      const scorerTeam = event === 'goal-right' ? (match.attackDir(0) > 0 ? 0 : 1) : (match.attackDir(0) > 0 ? 1 : 0);
      handleGoal(scorerTeam);
    } else if (event && event.startsWith('out-')) {
      handleOut(event);
    }
  };

  match.possessionPct = (team) => {
    const total = match.stats[0].possession + match.stats[1].possession;
    if (total <= 0) return 50;
    return Math.round((match.stats[team].possession / total) * 100);
  };

  return match;
}
