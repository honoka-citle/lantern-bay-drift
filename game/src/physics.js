// One car's motion: throttle, braking, steering that bites harder the slower
// you go, a handbrake drift that trades grip for angle, grass that drags, and
// a wall that scrapes speed off instead of stopping you dead. No race rules
// here — race.js decides laps and positions; this file only moves a car.
import { TRACK_WIDTH } from './config.js';

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createCar(def, x, y, angle) {
  return {
    def, x, y, angle,
    speed: 0,
    slide: 0,
    drifting: false,
    scraping: false,
    boosting: 0,
    offRoad: false,
    s: 0,
    lap: 0,
    totalProgress: 0,
    lapStartTime: 0,
    lastLapTime: 0,
    bestLapTime: 0,
    finished: false,
    finishTime: 0,
    lateral: 0,
  };
}

/** Steer one car for one fixed step. `input` is {steer, throttle, brake, drift}. */
export function stepCar(car, input, dt, track) {
  const def = car.def;
  const near = track.nearest(car.x, car.y);
  car.offRoad = near.offRoad;
  car.s = near.s;

  const top = car.boosting > 0 ? def.topSpeed * 1.45 : def.topSpeed;
  const grip = car.offRoad ? 0.45 : 1;
  if (input.throttle > 0) car.speed += def.accel * grip * input.throttle * dt;
  if (input.brake) car.speed -= def.accel * 1.6 * dt;
  // Rolling drag, plus grass drag when off the asphalt.
  car.speed -= car.speed * (car.offRoad ? 0.9 : 0.22) * dt;
  if (car.offRoad) car.speed = Math.min(car.speed, def.topSpeed * 0.55);
  if (car.boosting > 0) car.boosting -= dt;
  if (track.onBoostPad(near.s, near.distance) && car.speed > 60) car.boosting = 0.9;
  car.speed = Math.max(0, Math.min(top, car.speed));

  // Steering: the faster you go the less the wheel turns, and a drift lets the
  // tail step out — the slide angle grows, then grip pulls it back.
  const speedFactor = Math.min(1, car.speed / 320);
  const steerAuthority = def.steer * (0.35 + 0.65 * (1 - speedFactor * 0.55));
  car.drifting = Boolean(input.drift) && car.speed > 240;
  const targetSlide = car.drifting ? input.steer * 0.55 * def.drift : 0;
  car.slide += (targetSlide - car.slide) * Math.min(1, (car.drifting ? 6 : 3.2) * dt);
  car.angle += input.steer * steerAuthority * (car.speed / def.topSpeed) * dt * (car.drifting ? 1.35 : 1);
  const heading = car.angle + car.slide * 0.6;

  car.x += Math.cos(heading) * car.speed * dt;
  car.y += Math.sin(heading) * car.speed * dt;

  // The wall: past the verge the car is pushed back onto the road, losing
  // speed and throwing sparks, never stuck.
  const after = track.nearest(car.x, car.y);
  car.scraping = false;
  if (after.distance > TRACK_WIDTH / 2 + 46) {
    const push = after.distance - (TRACK_WIDTH / 2 + 46);
    const nx = (car.x - after.x) / (after.distance || 1);
    const ny = (car.y - after.y) / (after.distance || 1);
    car.x -= nx * push;
    car.y -= ny * push;
    car.speed *= 0.82;
    car.scraping = true;
  }
  car.lateral = after.distance;
  return after;
}

/** Where an AI driver aims: a point ahead on the centreline, pulled toward the
 *  inside of the next corner, with a per-car lateral offset so the field spreads. */
export function aiInput(car, track, offset, dt) {
  const lookAhead = 150 + car.speed * 0.42;
  const target = track.pointAt(car.s + lookAhead);
  const ahead = track.pointAt(car.s + lookAhead * 2.2);
  const corner = track.nearest(ahead.x, ahead.y).curvature;
  const desired = Math.atan2(target.y - car.y, target.x - car.x);
  let steer = wrapAngle(desired - car.angle);
  steer = Math.max(-1, Math.min(1, steer * 2.2));
  // Brake early for a sharp corner: the corner you can see coming is the one
  // you slow for, not the one you are already in.
  const brake = corner > 0.55 && car.speed > 340;
  const throttle = brake ? 0 : 1;
  // A gentle lateral offset, different per car, keeps the field from stacking.
  const side = track.angleAt(car.s + lookAhead);
  const wantX = target.x + Math.cos(side + Math.PI / 2) * offset;
  const wantY = target.y + Math.sin(side + Math.PI / 2) * offset;
  const wantAngle = Math.atan2(wantY - car.y, wantX - car.x);
  const steer2 = wrapAngle(wantAngle - car.angle);
  return {
    steer: Math.max(-1, Math.min(1, steer * 0.6 + steer2 * 0.9)),
    throttle, brake, drift: false,
  };
}

export { wrapAngle };
