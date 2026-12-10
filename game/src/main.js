// When the Mountain Calls — boot and the play loop. The game is turn-based:
// every keypress is one turn, the world answers, and the renderer paints
// what is there. ?seed=MTN-123 fixes the mountain. ?shot=cover|encounter|
// return|end (with &seed=...) stages that screenshot scene in the same live
// game instead of running the loop, paints it twice and sets
// window.__shotReady for the screenshot.

import { createGame, SCREEN_TITLE, SCREEN_PLAY, SCREEN_ENCOUNTER, SCREEN_OVER } from './world.js';
import { createRenderer } from './render.js';
import { createInput, directionOf } from './input.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = params.get('seed');
const seedLabel = seedParam && seedParam.length > 0
  ? seedParam
  : `MTN-${Math.floor(Math.random() * 900000) + 100000}`;

const root = document.getElementById('app');
const game = createGame(seedLabel);
const renderer = createRenderer(root);

function paint() {
  renderer.draw(game);
}

function announce() {
  const status = document.getElementById('status');
  if (status) status.textContent = game.log[game.log.length - 1] || '';
}

function handleKey(key) {
  if (game.screen === SCREEN_TITLE) {
    if (key === 'Enter' || key === ' ') game.begin();
  } else if (game.screen === SCREEN_ENCOUNTER) {
    if (['1', '2', '3', '4'].includes(key)) game.choose(key);
  } else if (game.screen === SCREEN_OVER) {
    if (key === 'n' || key === 'N') {
      window.location.search = '';
      return;
    }
    if (key === 'Enter') {
      window.location.search = `?seed=${encodeURIComponent(game.seedLabel)}`;
      return;
    }
  } else if (game.screen === SCREEN_PLAY) {
    const dir = directionOf(key);
    if (dir) game.move(dir[0], dir[1]);
    else if (key === '.' || key === ' ') game.wait();
    else if (key === 'r' || key === 'R') game.rest();
    else if (key === 'i' || key === 'I') {
      game.say(`Gear: ${game.gear.join(', ') || 'none yet'} · Pack: ration x${game.items.ration}, torch x${game.items.torch}, smoke x${game.items.smoke}.`);
    } else if (key === 'h' || key === 'H') {
      game.say('Move: arrows/WASD · Wait: . · Rest: R · Gear: I · In an encounter, press 1–4 to choose.');
    }
  }
  paint();
  announce();
}

if (shot) {
  stageShot(shot, game);
  let painted = 0;
  function frame() {
    paint();
    painted += 1;
    if (painted < 2) requestAnimationFrame(frame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(frame);
} else {
  createInput(handleKey);
  paint();
}
