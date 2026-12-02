// The race itself: the grid, the countdown, laps, positions, lap times and
// the finish. It owns the four cars and the particles they throw off, and
// steps them all forward. It does not draw anything and does not read input.
import { CARS, COUNTDOWN_SECONDS, TOTAL_LAPS } from './config.js';
import { createTrack } from './track.js';
import { aiInput, createCar, stepCar } from './physics.js';

export const EVENT_FINISH = 1;
export const EVENT_LAP = 2;
export const EVENT_BOOST = 4;

const GRID_OFFSETS = [
  { back: 0, side: -52 },
  { back: 0, side: 52 },
  { back: -78, side: -52 },
  { back: -78, side: 52 },
];

export function createRace(random) {
  const track = createTrack();
  const cars = [];
  const particles = [];
  const trees = [];
  for (let i = 0; i < 90; i += 1) {
    const x = random() * 2600;
    const y = random() * 1800;
    if (track.nearest(x, y).distance < 210) continue;
    trees.push({ x, y, size: 14 + random() * 22 });
  }
  const state = {
    track, cars, particles, trees,
    screen: 'title',
    countdown: COUNTDOWN_SECONDS,
    countdownShown: 3,
    time: 0,
    raceTime: 0,
    lap: 1,
    position: 1,
    finished: false,
    winner: null,
    bestLap: 0,
    message: '',
    playerIndex: 0,
    selectedCar: 0,
  };

  function placeOnGrid() {
    cars.length = 0;
    const start = track.pointAt(0);
    const angle = track.angleAt(0);
    const fx = Math.cos(angle);
    const fy = Math.sin(angle);
    const sx = Math.cos(angle + Math.PI / 2);
    const sy = Math.sin(angle + Math.PI / 2);
    CARS.forEach((def, index) => {
      const slot = GRID_OFFSETS[index];
      const x = start.x - fx * slot.back + sx * slot.side;
      const y = start.y - fy * slot.back + sy * slot.side;
      const car = createCar(def, x, y, angle);
      car.s = track.totalLength - slot.back;
      car.totalProgress = -slot.back;
      car.lap = 1;
      car.lapStartTime = 0;
      cars.push(car);
    });
    state.playerIndex = 0;
  }

  function reset() {
    placeOnGrid();
    particles.length = 0;
    state.countdown = COUNTDOWN_SECONDS;
    state.countdownShown = 3;
    state.time = 0;
    state.raceTime = 0;
    state.lap = 1;
    state.position = 1;
    state.finished = false;
    state.winner = null;
    state.bestLap = 0;
    state.message = '';
    state.screen = 'title';
  }

  function addParticle(kind, x, y, vx, vy, life) {
    if (particles.length > 220) particles.shift();
    particles.push({ kind, x, y, vx, vy, life, max: life });
  }

  function positionOf(car) {
    let place = 1;
    for (const other of cars) {
      if (other !== car && other.totalProgress > car.totalProgress) place += 1;
    }
    return place;
  }

  /** Advance the race one fixed step. `input` drives the player car only. */
  function step(dt, input, sound) {
    let events = 0;
    state.time += dt;
    if (state.screen === 'countdown') {
      state.countdown -= dt;
      const shown = Math.ceil(state.countdown);
      if (shown !== state.countdownShown && shown > 0) {
        state.countdownShown = shown;
        if (sound) sound.beep(440, 0.12);
      }
      if (state.countdown <= 0) {
        state.screen = 'race';
        if (sound) sound.beep(880, 0.3);
      }
      return events;
    }
    if (state.screen !== 'race') return events;
    state.raceTime += dt;
    cars.forEach((car, index) => {
      const wasBoosting = car.boosting > 0;
      const drive = index === state.playerIndex
        ? input
        : aiInput(car, track, (index - 1.5) * 34, dt);
      const beforeS = car.s;
      stepCar(car, drive, dt, track);
      // Lap progress: the wrapped distance along the lap, counted only after
      // the car has passed halfway, so a spin at the line cannot lap you.
      let delta = car.s - beforeS;
      if (delta < -track.totalLength / 2) delta += track.totalLength;
      if (delta > track.totalLength / 2) delta -= track.totalLength;
      car.totalProgress += delta;
      const lapNumber = Math.floor(car.totalProgress / track.totalLength) + 1;
      if (lapNumber !== car.lap && car.totalProgress > track.totalLength / 2) {
        const lapTime = state.raceTime - car.lapStartTime;
        car.lastLapTime = lapTime;
        if (car.bestLapTime === 0 || lapTime < car.bestLapTime) car.bestLapTime = lapTime;
        car.lapStartTime = state.raceTime;
        car.lap = lapNumber;
        if (index === state.playerIndex) {
          state.lap = Math.min(TOTAL_LAPS, lapNumber);
          if (lapNumber <= TOTAL_LAPS) events |= EVENT_LAP;
          if (sound) sound.beep(660, 0.1);
        }
      }
      if (!wasBoosting && car.boosting > 0 && index === state.playerIndex) events |= EVENT_BOOST;
      if (!car.finished && car.lap > TOTAL_LAPS) {
        car.finished = true;
        car.finishTime = state.raceTime;
        if (index === state.playerIndex) {
          state.finished = true;
          state.winner = cars.slice().sort((a, b) => a.finishTime - b.finishTime)[0];
          state.position = positionOf(car);
          state.screen = 'finish';
          events |= EVENT_FINISH;
        }
      }
      // Smoke while drifting, sparks while scraping, dust off the grass.
      if (car.drifting && car.speed > 200) {
        addParticle('smoke', car.x - Math.cos(car.angle) * 26, car.y - Math.sin(car.angle) * 26, (random() - 0.5) * 40, (random() - 0.5) * 40, 0.7);
      }
      if (car.scraping) {
        addParticle('spark', car.x, car.y, (random() - 0.5) * 160, (random() - 0.5) * 160, 0.35);
      } else if (car.offRoad && car.speed > 120) {
        addParticle('dust', car.x, car.y, (random() - 0.5) * 60, (random() - 0.5) * 60, 0.5);
      }
    });
    // Cars never stack on top of each other: push any pair closer than a
    // car length apart, so the field reads as four cars, not one.
    for (let a = 0; a < cars.length; a += 1) {
      for (let b = a + 1; b < cars.length; b += 1) {
        const dx = cars[b].x - cars[a].x;
        const dy = cars[b].y - cars[a].y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < 56) {
          const push = (56 - dist) / 2;
          const nx = dx / dist;
          const ny = dy / dist;
          cars[a].x -= nx * push;
          cars[a].y -= ny * push;
          cars[b].x += nx * push;
          cars[b].y += ny * push;
        }
      }
    }
    state.position = positionOf(cars[state.playerIndex]);
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    return events;
  }

  function startCountdown() {
    placeOnGrid();
    particles.length = 0;
    state.countdown = COUNTDOWN_SECONDS;
    state.countdownShown = 3;
    state.raceTime = 0;
    state.lap = 1;
    state.position = 1;
    state.finished = false;
    state.screen = 'countdown';
  }

  reset();
  return { state, track, reset, step, startCountdown, positionOf };
}
