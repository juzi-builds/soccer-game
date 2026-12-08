// Neon Cup Soccer — boot and the one loop. The match simulation advances
// in fixed 1/60 steps; this file owns the screens around it (menu, match,
// pause, full time), the cup progression between matches, and the saved
// trophy count. ?shot=cover|menu|goal|fulltime stages a screenshot scene
// from the real simulation and sets window.__shotReady when painted.

import { CUP_STAGES, SAVE_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createMatch } from './match.js';
import { createRenderer, fulltimeButtons, menuButtons, pauseButtons } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const match = createMatch(createRandom(seed), audio);
const renderer = createRenderer(canvas);

function loadSave() {
  try {
    const raw = JSON.parse(window.localStorage.getItem(SAVE_KEY) ?? '{}');
    return {
      cupWins: Number.isInteger(raw.cupWins) ? raw.cupWins : 0,
      modeId: typeof raw.modeId === 'string' ? raw.modeId : 'quick',
      difficultyId: typeof raw.difficultyId === 'string' ? raw.difficultyId : 'pro',
      formationId: typeof raw.formationId === 'string' ? raw.formationId : 'balanced',
    };
  } catch {
    return { cupWins: 0, modeId: 'quick', difficultyId: 'pro', formationId: 'balanced' };
  }
}

function storeSave(save) {
  try {
    window.localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // Storage can be off; the cup run still works for this visit.
  }
}

const save = loadSave();
const view = {
  screen: 'menu',
  modeId: save.modeId,
  difficultyId: save.difficultyId,
  formationId: save.formationId,
  cupWins: save.cupWins,
  cupStage: 0,
  nextLabel: null,
  champion: false,
};

function announce(message) {
  status.textContent = message;
}

function hitTest(buttons, click) {
  if (!click) return null;
  return buttons.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) || null;
}

function startSelected() {
  view.cupStage = 0;
  view.champion = false;
  match.startMatch(view.modeId, view.difficultyId, 0, false, view.formationId);
  view.screen = 'match';
  audio.unlock();
  audio.whistle(1);
  announce(`Kick off. ${match.teams[0].def.name} versus ${match.teams[1].def.name}.`);
}

function toMenu() {
  match.startMatch('cup', view.difficultyId, 0, true, view.formationId);
  view.screen = 'menu';
  view.champion = false;
  view.nextLabel = null;
  announce('Neon Cup Soccer menu. Choose a mode and press play.');
}

function onMatchEnd() {
  view.screen = 'fulltime';
  const result = match.result;
  view.champion = false;
  view.nextLabel = null;
  if (match.mode.id === 'cup' && result && result.winner === 0) {
    if (view.cupStage < CUP_STAGES.length - 1) {
      view.nextLabel = `${CUP_STAGES[view.cupStage + 1]} →`;
    } else {
      view.champion = true;
      save.cupWins += 1;
      view.cupWins = save.cupWins;
      storeSave(save);
      view.nextLabel = 'NEW CUP RUN';
    }
  }
  announce(result
    ? `Full time. ${match.teams[0].def.name} ${result.home}, ${match.teams[1].def.name} ${result.away}.`
    : 'Full time.');
}

function runShot(name) {
  const scene = stageShot(name, match);
  view.screen = scene.screen;
  view.modeId = match.mode.id;
  view.difficultyId = match.difficulty.id;
  view.formationId = match.formationId;
  if (scene.screen === 'fulltime') {
    view.champion = !!scene.champion;
    view.nextLabel = scene.champion ? 'NEW CUP RUN' : match.mode.id === 'cup' ? 'NEXT MATCH →' : null;
  }
  const input = { aimX: 1050, aimY: 330 };
  let painted = 0;
  function paint() {
    renderer.draw(match, view, input, 3.25);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  toMenu();

  let accumulator = 0;
  let last = performance.now();
  let clock = 0;
  let lastAnnounced = '';

  function frame(now) {
    requestAnimationFrame(frame);
    const frameDt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    clock += frameDt;

    const click = input.takeClick();

    if (view.screen === 'menu') {
      const button = hitTest(menuButtons(), click);
      if (button) {
        audio.unlock();
        audio.uiClick();
        if (button.id.startsWith('mode-')) {
          view.modeId = button.id.slice(5);
          save.modeId = view.modeId;
          storeSave(save);
        } else if (button.id.startsWith('diff-')) {
          view.difficultyId = button.id.slice(5);
          save.difficultyId = view.difficultyId;
          storeSave(save);
        } else if (button.id.startsWith('form-')) {
          view.formationId = button.id.slice(5);
          save.formationId = view.formationId;
          storeSave(save);
          toMenu();
        } else if (button.id === 'play') {
          startSelected();
        }
      }
      if (input.confirmPressed) startSelected();
    } else if (view.screen === 'paused') {
      const button = hitTest(pauseButtons(), click);
      if (button) {
        audio.uiClick();
        if (button.id === 'resume') view.screen = 'match';
        else if (button.id === 'restart') startSelected();
        else if (button.id === 'menu') toMenu();
      }
      if (input.pausePressed) view.screen = 'match';
    } else if (view.screen === 'fulltime') {
      const button = hitTest(fulltimeButtons(view), click);
      if (button) {
        audio.uiClick();
        if (button.id === 'menu') {
          toMenu();
        } else if (button.id === 'next' && view.champion) {
          startSelected();
        } else if (button.id === 'next') {
          view.cupStage += 1;
          match.startMatch('cup', view.difficultyId, view.cupStage, false);
          view.screen = 'match';
          announce(`${match.teams[1].def.blurb}. Kick off.`);
        } else {
          match.startMatch(match.mode.id, view.difficultyId, view.cupStage, false);
          view.screen = 'match';
        }
      }
      if (input.confirmPressed && view.nextLabel) {
        if (view.champion) startSelected();
        else {
          view.cupStage += 1;
          match.startMatch('cup', view.difficultyId, view.cupStage, false);
          view.screen = 'match';
        }
      }
    } else if (view.screen === 'match') {
      if (input.pausePressed && match.phase !== 'fulltime') view.screen = 'paused';
    }

    if (view.screen !== 'paused') {
      accumulator += frameDt;
      while (accumulator >= STEP) {
        input.tick(STEP);
        match.step(STEP, input);
        input.consume();
        accumulator -= STEP;
        if (view.screen === 'match' && match.result && (match.phase === 'fulltime' || (match.shootout && match.shootout.state === 'done'))) {
          if (match.phase === 'fulltime' && match.pendingShootout) {
            // Wait for the shootout decider to finish before the panel.
          } else {
            onMatchEnd();
            break;
          }
        }
      }
    } else {
      input.consume();
    }

    if (match.commentary !== lastAnnounced) {
      lastAnnounced = match.commentary;
      announce(match.commentary);
    }

    renderer.draw(match, view, input, clock);
  }
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
