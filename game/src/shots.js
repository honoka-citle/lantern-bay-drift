// The screenshot scenes behind ?shot=start|race|drift|finish. Each one plays
// the real race forward from a fresh grid for a fixed time, steered by an
// autopilot that aims at the centreline ahead and brakes early for corners,
// so the frame is what a real race looks like and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { EVENT_FINISH } from './race.js';
import { aiInput } from './physics.js';

const START_SECONDS = 2;
const RACE_SECONDS = 21;
const DRIFT_TARGET_S = 0.34;
const FINISH_LIMIT_SECONDS = 240;

function autopilot(race, horizon) {
  const player = race.state.cars[race.state.playerIndex];
  return aiInput(player, race.track, 0, STEP);
}

/** Put `race` into the named scene and return the screen to draw over it. */
export function stageShot(name, race) {
  race.reset();
  if (name === 'drift') {
    race.startCountdown();
    race.state.screen = 'race';
    race.state.countdown = 0;
    // Drive until the player reaches the hairpin, then hold the handbrake
    // through it so the shot catches the drift and its smoke.
    let steps = 0;
    while (race.state.cars[0].totalProgress < race.track.totalLength * DRIFT_TARGET_S && steps < 60 * 60) {
      const input = autopilot(race, 0.7);
      race.step(STEP, input, null);
      steps += 1;
    }
    for (let i = 0; i < 36; i += 1) {
      const input = autopilot(race, 0.7);
      input.drift = true;
      race.step(STEP, input, null);
    }
    return { screen: 'race', best: 0 };
  }
  if (name === 'finish') {
    race.startCountdown();
    race.state.screen = 'race';
    race.state.countdown = 0;
    let steps = 0;
    while (steps < FINISH_LIMIT_SECONDS / STEP) {
      const events = race.step(STEP, autopilot(race, 0.7), null);
      steps += 1;
      if (events & EVENT_FINISH) break;
    }
    return { screen: 'finish', best: race.state.cars[0].bestLapTime };
  }
  if (name === 'race') {
    race.startCountdown();
    race.state.screen = 'race';
    race.state.countdown = 0;
    for (let i = 0; i < RACE_SECONDS / STEP; i += 1) {
      race.step(STEP, autopilot(race, 0.7), null);
    }
    return { screen: 'race', best: 0 };
  }
  // start: the grid, the whole circuit behind the title panel.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    race.state.time += STEP;
  }
  return { screen: 'title', best: 0 };
}
