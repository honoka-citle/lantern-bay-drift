// The circuit itself: a smooth closed centreline, distances along it, and the
// questions every other file asks about it — where is the road, how far along
// is this car, is it off the asphalt, where is the next corner.
// Nothing here draws or knows about screens; it is pure geometry.
import { BOOST_PADS, TRACK_POINTS, TRACK_WIDTH } from './config.js';

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (
    2 * p1
    + (-p0 + p2) * t
    + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2
    + (-p0 + 3 * p1 - 3 * p2 + p3) * t3
  );
}

function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t;
  const cy = ay + dy * t;
  return { distance: Math.hypot(px - cx, py - cy), x: cx, y: cy, t };
}

export function createTrack() {
  const points = [];
  const count = TRACK_POINTS.length;
  const samplesPerSpan = 24;
  for (let i = 0; i < count; i += 1) {
    const p0 = TRACK_POINTS[(i - 1 + count) % count];
    const p1 = TRACK_POINTS[i];
    const p2 = TRACK_POINTS[(i + 1) % count];
    const p3 = TRACK_POINTS[(i + 2) % count];
    for (let s = 0; s < samplesPerSpan; s += 1) {
      const t = s / samplesPerSpan;
      points.push({ x: catmull(p0.x, p1.x, p2.x, p3.x, t), y: catmull(p0.y, p1.y, p2.y, p3.y, t) });
    }
  }
  // Cumulative distance along the centreline, and the angle of each segment.
  const cumulative = [0];
  for (let i = 1; i <= points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i % points.length];
    cumulative.push(cumulative[i - 1] + Math.hypot(b.x - a.x, b.y - a.y));
  }
  const totalLength = cumulative[points.length];
  const angles = points.map((p, i) => {
    const q = points[(i + 1) % points.length];
    return Math.atan2(q.y - p.y, q.x - p.x);
  });
  // Curvature at each sample: how sharply the road turns there. The renderer
  // paints kerbs where it is high; the AI brakes where it is high.
  const curvature = points.map((p, i) => {
    const before = angles[(i - 6 + points.length) % points.length];
    const after = angles[(i + 6) % points.length];
    let turn = after - before;
    while (turn > Math.PI) turn -= Math.PI * 2;
    while (turn < -Math.PI) turn += Math.PI * 2;
    return Math.abs(turn);
  });
  const boostPads = BOOST_PADS.map((fraction) => {
    const s = fraction * totalLength;
    return { s, point: pointAt(s), angle: angleAt(s) };
  });

  function pointAt(s) {
    let wrapped = ((s % totalLength) + totalLength) % totalLength;
    let lo = 0;
    let hi = points.length;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cumulative[mid] <= wrapped) lo = mid;
      else hi = mid;
    }
    const a = points[lo];
    const b = points[(lo + 1) % points.length];
    const span = cumulative[lo + 1] - cumulative[lo] || 1;
    const t = (wrapped - cumulative[lo]) / span;
    return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, index: lo };
  }

  function angleAt(s) {
    const p = pointAt(s);
    return angles[p.index];
  }

  // The nearest centreline sample to (x, y): distance off the line, distance
  // along the lap, and the road angle there. A coarse scan then a local refine
  // keeps this cheap enough to call for four cars every step.
  function nearest(x, y) {
    let best = 0;
    let bestDistance = Infinity;
    for (let i = 0; i < points.length; i += 8) {
      const d = Math.hypot(points[i].x - x, points[i].y - y);
      if (d < bestDistance) { bestDistance = d; best = i; }
    }
    let bestPoint = points[best];
    let bestS = cumulative[best];
    let bestSeg = best;
    for (let k = -10; k <= 10; k += 1) {
      const i = (best + k + points.length) % points.length;
      const j = (i + 1) % points.length;
      const hit = distanceToSegment(x, y, points[i].x, points[i].y, points[j].x, points[j].y);
      if (hit.distance < bestDistance) {
        bestDistance = hit.distance;
        bestPoint = hit;
        bestSeg = i;
        bestS = cumulative[i] + hit.t * (cumulative[i + 1] - cumulative[i]);
      }
    }
    return {
      distance: bestDistance,
      s: bestS,
      x: bestPoint.x,
      y: bestPoint.y,
      angle: angles[bestSeg],
      curvature: curvature[bestSeg],
      offRoad: bestDistance > TRACK_WIDTH / 2,
      onVerge: bestDistance > TRACK_WIDTH / 2 && bestDistance <= TRACK_WIDTH / 2 + 46,
    };
  }

  function onBoostPad(s, distance) {
    if (distance > TRACK_WIDTH / 2) return false;
    const wrapped = ((s % totalLength) + totalLength) % totalLength;
    return boostPads.some((pad) => Math.abs(wrapped - pad.s) < 34);
  }

  return {
    points, cumulative, totalLength, angles, curvature, boostPads,
    pointAt, angleAt, nearest, onBoostPad,
  };
}
