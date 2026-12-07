# soccer-game

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/juzi-builds/soccer-game/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/juzi-builds/soccer-game/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Neon Cup Soccer — 7v7 arcade soccer, 3 modes, 90-second finals.** A
complete soccer match in the browser: a marked pitch with two goals and
nets, two teams of seven with named players and numbered kits, a ball
that rolls, rises and rattles the post, a scoreboard with a running
clock, two halves with swapped ends, throw-ins, corners, goal kicks,
free kicks, half time, full time — and a trophy at the end of the cup
run. You play Neon City. Shape a move with passes and through balls,
press as a team to win it back, mind your stamina, and let a charged
shot rise over the keeper.

## Systems

- **A signature star on every team** — each side is built around one
  unmistakable character, ringed in gold and named all match long:
  **Leo "The Captain"** (Neon City, gold headband) bends his Rocket
  Shot round keepers on a golden trail; **Radu "The Hunter"** (Ember
  United, mohawk) never jogs at the ball and wins duels other men
  lose; **Arne "The Spark"** (Volt Rovers, lightning bolt) turns every
  lane into a footrace; **Dante "The King"** (Crown Athletic, little
  crown) finishes ice-cold and wrong-foots keepers. The menu names
  the star you must stop at each cup stage, and full time settles the
  star duel in goals
- **Three modes** — Quick Match (90-second match vs Ember United), the
  Neon Cup (3 knockout matches: Ember United → Volt Rovers → Crown
  Athletic, drawn ties settled by penalties), and a 5-round Penalty
  Shootout where you shoot and keep goal in turn
- **Passing that shapes a move** — mouse-aimed passes lead their
  receiver, through balls split the last line, teammates step into
  passing angles and the striker runs beyond the defence
- **Pressing and tackling** — hold L to hunt as a team, tackle from the
  front to win it clean, catch a man from behind and the whistle blows
- **Stamina** — sprinting drains the tank, tired legs slow down, half
  time restores some wind; every player carries a stamina bar and
  sprinting leaves visible streaks, so late-match legs tell the story
- **Readable at a glance** — a live possession bar under the scoreboard,
  rising shots tied to their shrinking shadow, goal-flash rings,
  full-time stat comparison bars, and a menu that names its systems
- **Charged shots that rise and curl** — hold to charge through three
  zones (driven, placed, chip), release to shoot; the ball climbs over
  the keeper and bends back toward the far corner, overcharge it and it
  flies high and wide
- **Momentum** — pass chains, tackles and goals feed a momentum meter;
  a hot team recovers its legs faster and the scoreboard names the wave
- **A keeper with a brain** — positions on the ball-to-goal line, dives
  at shots, parries into danger or safety, rolls the ball out to feet
- **Match rules** — two halves with swapped ends, throw-ins, corners,
  goal kicks, free kicks for fouls, posts that bounce, full-time stats
  (shots, possession, passes, tackles, saves, fouls)
- **Crowd and commentary** — stands that bounce harder as the play heats
  up, confetti and a roar when the ball crosses the line, a running
  commentary ticker, whistles, kicks and post-rattles in WebAudio
- **Three difficulties** — Rookie, Pro and Legend change the AI's speed,
  reaction, pressing and shot accuracy; a demo match plays behind the
  menu, and your lifted cups are remembered between visits

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or hand the entry in the way the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Controls: WASD/arrows move, mouse aims, click passes, hold click (or K)
charges a shot, E plays a through ball, L presses and tackles, Shift
sprints, Q switches player, P pauses. In the shootout, aim with the
mouse and click to shoot; A/D or a click picks your dive as keeper.

## How it is built

- `game/src/config.js` — pitch geometry, teams, modes, difficulty tuning
- `game/src/match.js` — the match: clock, halves, restarts, goals, cup, shootout
- `game/src/ai.js` — carrier decisions, support runs, pressing, keeper positioning
- `game/src/ball.js` — ball physics: passes, rising shots, posts, lines
- `game/src/players.js` — formation homes, movement, stamina
- `game/src/render.js` — the stadium, pitch, kits, scoreboard, menus
- `game/src/input.js` — keyboard and mouse, gathered per step
- `game/src/audio.js` — WebAudio whistles, kicks, crowd and goal roar
- `game/src/shots.js` — screenshot scenes played forward from real matches
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`

No build step, no network, no dependencies. Every team, name and sound
is original.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
