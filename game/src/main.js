// Boot and the one loop: input is read every frame, the race advances in fixed
// 1/60 s steps, and the renderer paints what is there. The game moves between
// five screens: title, countdown, race, paused and finish.
//
// ?seed=N fixes the starting grid and the trees. ?shot=start|race|drift|finish
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, TOTAL_LAPS } from './config.js';
import { createRandom } from './random.js';
import { createRace, EVENT_FINISH, EVENT_LAP } from './race.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const race = createRace(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseFloat(window.localStorage.getItem(BEST_KEY) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best lap then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, race);
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = race.state.screen;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    // The car card the player picked becomes the car they drive.
    const picked = race.state.selectedCar;
    if (picked !== 0) {
      const defs = race.state.cars.map((car) => car.def);
      const playerDef = defs[picked];
      defs[picked] = defs[0];
      defs[0] = playerDef;
      race.state.cars.forEach((car, i) => { car.def = defs[i]; });
    }
    audio.startEngine();
    race.startCountdown();
    screen = 'countdown';
    announce('Lights out in 3, 2, 1…');
  }

  function finishRace() {
    screen = 'finish';
    const player = race.state.cars[race.state.playerIndex];
    if (player.bestLapTime > 0 && (best === 0 || player.bestLapTime < best)) {
      best = player.bestLapTime;
      saveBest(best);
    }
    announce(`Finished in position ${race.state.position}. Total time ${player.finishTime.toFixed(1)} seconds.`);
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    if (screen === 'title') {
      for (const card of renderer.buttons.cars) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          race.state.selectedCar = card.index;
          return;
        }
      }
      const start = renderer.buttons.start;
      if (start && click.x >= start.x && click.x <= start.x + start.w && click.y >= start.y && click.y <= start.y + start.h) {
        startRace();
      }
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    handleClick();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_RESTART && (screen === 'race' || screen === 'paused' || screen === 'finish' || screen === 'countdown')) {
      race.reset();
      screen = 'title';
      announce('Lantern Bay Drift. Pick a car and press Space or click Start.');
      return;
    }
    if (actions & ACTION_CONFIRM && screen === 'title') startRace();
    else if (actions & ACTION_CONFIRM && screen === 'finish') { race.reset(); screen = 'title'; }
    else if (actions & ACTION_PAUSE && screen === 'race') { screen = 'paused'; announce('Paused.'); }
    else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === 'paused') { screen = 'race'; announce('Racing.'); }
  }

  function step() {
    const events = race.step(STEP, input.drive(), audio);
    audio.setEngine(race.state.cars[race.state.playerIndex].speed, race.state.cars[race.state.playerIndex].def.topSpeed);
    if (events & EVENT_FINISH) finishRace();
    else if (events & EVENT_LAP) announce(`Lap ${Math.min(TOTAL_LAPS, race.state.lap)} of ${TOTAL_LAPS}.`);
    screen = race.state.screen === 'finish' ? 'finish' : screen;
    if (race.state.screen === 'race' && screen === 'countdown') screen = 'race';
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'race' || screen === 'countdown') {
      while (accumulator >= STEP && (screen === 'race' || screen === 'countdown')) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'race') {
      screen = 'paused';
      announce('Paused.');
    }
  });

  announce('Lantern Bay Drift. Pick a car and press Space or click Start to race.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
