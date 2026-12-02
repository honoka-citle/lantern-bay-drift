// Drawing only: the race state and the current screen in, pixels out. Two
// cameras — a whole-circuit overview for the title and countdown, and a
// follow camera that stays with the player once the lights go out — and a
// HUD that never sits on the road: lap, speed, time, position and a minimap.
import { CARS, PALETTE, TOTAL_LAPS, TRACK_WIDTH, VIEW } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACE = 'race';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_FINISH = 'finish';

export function formatTime(seconds) {
  if (!seconds || !Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

function kmh(speed) {
  return Math.round(speed * 0.55);
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const fonts = new Map();
  let buttons = { cars: [], start: null, again: null };
  let dpr = 1;

  function resize() {
    dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? '700 ' : ''}${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawTrees(state) {
    for (const tree of state.trees) {
      context.fillStyle = '#166534';
      context.beginPath();
      context.arc(tree.x, tree.y, tree.size, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#22c55e';
      context.beginPath();
      context.arc(tree.x - tree.size * 0.25, tree.y - tree.size * 0.25, tree.size * 0.55, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawTrack(state) {
    const track = state.track;
    const pts = track.points;
    // Grass, far beyond the circuit so the follow camera never sees the void.
    context.fillStyle = PALETTE.grass;
    context.fillRect(-2000, -2000, 6600, 5800);
    context.fillStyle = PALETTE.water;
    context.beginPath();
    context.ellipse(2560, 60, 340, 240, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.waterLight;
    context.beginPath();
    context.ellipse(2560, 60, 270, 180, 0, 0, Math.PI * 2);
    context.fill();
    drawTrees(state);
    // Asphalt: one thick round-joined stroke along the whole centreline.
    context.strokeStyle = PALETTE.asphalt;
    context.lineWidth = TRACK_WIDTH;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.beginPath();
    context.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) context.lineTo(pts[i].x, pts[i].y);
    context.closePath();
    context.stroke();
    // Kerbs on the sharp corners, red and white blocks along both edges.
    for (let i = 0; i < pts.length; i += 4) {
      if (track.curvature[i] < 0.3) continue;
      const a = track.angles[i];
      const nx = Math.cos(a + Math.PI / 2);
      const ny = Math.sin(a + Math.PI / 2);
      const block = Math.floor(i / 4) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      context.fillStyle = block;
      for (const side of [-1, 1]) {
        context.fillRect(pts[i].x + nx * side * (TRACK_WIDTH / 2 - 6) - 7, pts[i].y + ny * side * (TRACK_WIDTH / 2 - 6) - 7, 14, 14);
      }
    }
    // Centre dashes.
    context.strokeStyle = PALETTE.centreLine;
    context.lineWidth = 5;
    context.setLineDash([34, 30]);
    context.beginPath();
    context.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) context.lineTo(pts[i].x, pts[i].y);
    context.closePath();
    context.stroke();
    context.setLineDash([]);
    // Boost pads: glowing cyan bars across the road.
    for (const pad of track.boostPads) {
      const a = pad.angle;
      const nx = Math.cos(a + Math.PI / 2);
      const ny = Math.sin(a + Math.PI / 2);
      context.save();
      context.translate(pad.point.x, pad.point.y);
      context.rotate(a);
      context.fillStyle = PALETTE.boost;
      context.globalAlpha = 0.85;
      context.fillRect(-16, -TRACK_WIDTH / 2 + 8, 32, TRACK_WIDTH - 16);
      context.fillStyle = '#ecfeff';
      context.fillRect(-5, -TRACK_WIDTH / 2 + 8, 10, TRACK_WIDTH - 16);
      context.restore();
      context.globalAlpha = 1;
    }
    drawFinishLine(state);
    // Grandstand beside the start straight.
    const start = track.pointAt(0);
    const sa = track.angleAt(0);
    context.save();
    context.translate(start.x + Math.cos(sa + Math.PI / 2) * 190, start.y + Math.sin(sa + Math.PI / 2) * 190);
    context.rotate(sa);
    context.fillStyle = '#7c3aed';
    context.fillRect(-130, -34, 260, 68);
    context.fillStyle = '#f8fafc';
    for (let i = 0; i < 8; i += 1) context.fillRect(-118 + i * 31, -22, 20, 44);
    context.restore();
  }

  function drawFinishLine(state) {
    const track = state.track;
    const start = track.pointAt(0);
    const a = track.angleAt(0);
    context.save();
    context.translate(start.x, start.y);
    context.rotate(a);
    const cols = 6;
    const rows = 2;
    const cellW = TRACK_WIDTH / cols;
    const cellH = 15;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        context.fillStyle = (r + c) % 2 === 0 ? PALETTE.finishLight : PALETTE.finishDark;
        context.fillRect(-cellH + r * cellH, -TRACK_WIDTH / 2 + c * cellW, cellH, cellW);
      }
    }
    context.restore();
  }

  function drawCar(car) {
    const def = car.def;
    context.save();
    context.translate(car.x, car.y);
    context.rotate(car.angle);
    if (car.def.id === CARS[0].id) {
      context.strokeStyle = '#facc15';
      context.lineWidth = 3;
      roundRect(-def.length / 2 - 4, -def.width / 2 - 4, def.length + 8, def.width + 8, 10);
      context.stroke();
    }
    // Wheels, body, nose, windshield, roof stripe.
    context.fillStyle = '#0f172a';
    for (const [wx, wy] of [[-18, -def.width / 2 - 3], [18, -def.width / 2 - 3], [-18, def.width / 2 - 3], [18, def.width / 2 - 3]]) {
      context.fillRect(wx, wy, 16, 7);
    }
    context.fillStyle = def.colour;
    roundRect(-def.length / 2, -def.width / 2, def.length, def.width, 9);
    context.fill();
    context.fillStyle = def.dark;
    context.beginPath();
    context.moveTo(def.length / 2 - 6, -def.width / 2 + 5);
    context.lineTo(def.length / 2 + 2, 0);
    context.lineTo(def.length / 2 - 6, def.width / 2 - 5);
    context.closePath();
    context.fill();
    context.fillStyle = '#e0f2fe';
    context.fillRect(-6, -def.width / 2 + 5, 14, def.width - 10);
    context.fillStyle = '#0f172a';
    context.fillRect(-16, -4, 8, 8);
    context.restore();
    // Speed lines behind a fast car, so speed reads without sound.
    if (car.speed > 430) {
      context.strokeStyle = 'rgba(226,232,240,0.55)';
      context.lineWidth = 2;
      for (let i = 0; i < 3; i += 1) {
        const bx = car.x - Math.cos(car.angle) * (def.length / 2 + 12 + i * 14);
        const by = car.y - Math.sin(car.angle) * (def.length / 2 + 12 + i * 14) + (i - 1) * 16;
        context.beginPath();
        context.moveTo(bx, by);
        context.lineTo(bx - Math.cos(car.angle) * 26, by - Math.sin(car.angle) * 26);
        context.stroke();
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const fade = Math.max(0, p.life / p.max);
      if (p.kind === 'smoke') {
        context.fillStyle = `rgba(226,232,240,${(0.55 * fade).toFixed(2)})`;
        context.beginPath();
        context.arc(p.x, p.y, 10 + (1 - fade) * 16, 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === 'spark') {
        context.fillStyle = PALETTE.spark;
        context.fillRect(p.x - 3, p.y - 3, 6, 6);
      } else {
        context.fillStyle = `rgba(217,196,138,${(0.5 * fade).toFixed(2)})`;
        context.beginPath();
        context.arc(p.x, p.y, 7, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawHud(state, best) {
    const player = state.cars[state.playerIndex];
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Top bar: lap, speed, time, position — off the road, always on top.
    context.fillStyle = PALETTE.panel;
    roundRect(16, 12, 560, 64, 12);
    context.fill();
    text(`LAP ${Math.min(TOTAL_LAPS, state.lap)}/${TOTAL_LAPS}`, 36, 40, 26, PALETTE.text, 'left', true);
    text(`${kmh(player.speed)}`, 200, 52, 40, PALETTE.gold, 'left', true);
    text('km/h', 200 + String(kmh(player.speed)).length * 24 + 8, 44, 16, PALETTE.muted, 'left', true);
    text(formatTime(state.raceTime), 400, 40, 22, PALETTE.text, 'left', true);
    text(state.finished ? 'FINISH' : `P${state.position}/4`, 520, 40, 22, player.speed > 500 ? PALETTE.boost : PALETTE.text, 'left', true);
    if (player.boosting > 0) text('BOOST!', 36, 68, 18, PALETTE.boost, 'left', true);
    else if (player.offRoad) text('OFF TRACK — SLOW', 36, 68, 18, '#fca5a5', 'left', true);
    else if (best > 0) text(`Best lap ${formatTime(best)}`, 400, 68, 16, PALETTE.muted, 'left', true);
    drawMinimap(state);
    // Bottom hint, small and out of the way.
    text('Arrows / WASD drive · Space drift · P pause · R restart · M mute', 16, VIEW.height - 16, 15, 'rgba(241,245,249,0.75)', 'left');
  }

  function drawMinimap(state) {
    const track = state.track;
    const w = 210;
    const h = 130;
    const x0 = VIEW.width - w - 16;
    const y0 = 12;
    context.fillStyle = PALETTE.panel;
    roundRect(x0, y0, w, h, 12);
    context.fill();
    const sx = w / 2600;
    const sy = h / 1800;
    context.strokeStyle = '#94a3b8';
    context.lineWidth = 5;
    context.beginPath();
    track.points.forEach((p, i) => {
      const x = x0 + p.x * sx;
      const y = y0 + p.y * sy;
      if (i === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    });
    context.closePath();
    context.stroke();
    for (const car of state.cars) {
      context.fillStyle = car.def.colour;
      context.beginPath();
      context.arc(x0 + car.x * sx, y0 + car.y * sy, car === state.cars[state.playerIndex] ? 6 : 4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawCountdown(state) {
    const shown = state.countdown > 0 ? Math.ceil(state.countdown) : 'GO!';
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    text(String(shown), VIEW.width / 2, VIEW.height / 2 - 40, 120, shown === 'GO!' ? PALETTE.gold : PALETTE.text, 'center', true);
    text('Lights out in 3… brake late, drift the hairpin, hit the pads.', VIEW.width / 2, VIEW.height / 2 + 30, 20, PALETTE.muted, 'center');
  }

  function drawTitle(state, best) {
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = 'rgba(11,18,32,0.55)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('LANTERN BAY DRIFT', VIEW.width / 2, 92, 54, PALETTE.text, 'center', true);
    text('A 3-lap coastal circuit · 4 cars, 4 ways to drive it · brake early, drift late', VIEW.width / 2, 128, 20, PALETTE.gold, 'center');
    text('Pick your car — click a card, then START. Arrows / WASD to drive, Space to drift.', VIEW.width / 2, 158, 17, PALETTE.muted, 'center');
    buttons.cars = [];
    const cardW = 250;
    const cardH = 150;
    const gap = 24;
    const totalW = cardW * 4 + gap * 3;
    let x = (VIEW.width - totalW) / 2;
    const y = 190;
    CARS.forEach((car, index) => {
      const selected = state.selectedCar === index;
      context.fillStyle = selected ? '#1e293b' : PALETTE.panel;
      roundRect(x, y, cardW, cardH, 14);
      context.fill();
      if (selected) {
        context.strokeStyle = PALETTE.gold;
        context.lineWidth = 3;
        roundRect(x, y, cardW, cardH, 14);
        context.stroke();
      }
      // The car's silhouette, drawn the way it looks on track.
      context.save();
      context.translate(x + cardW / 2, y + 52);
      context.fillStyle = car.colour;
      roundRect(-52, -15, 104, 30, 9);
      context.fill();
      context.fillStyle = '#e0f2fe';
      context.fillRect(-8, -10, 18, 20);
      context.restore();
      text(car.name, x + cardW / 2, y + 96, 22, PALETTE.text, 'center', true);
      text(car.driver === 'You' ? 'You · balanced' : `${car.driver} · ${car.id === 'ember' ? 'fast straight' : car.id === 'moss' ? 'grips corners' : 'drifts long'}`, x + cardW / 2, y + 122, 14, PALETTE.muted, 'center');
      buttons.cars.push({ x, y, w: cardW, h: cardH, index });
      x += cardW + gap;
    });
    const bw = 300;
    const bh = 62;
    const bx = (VIEW.width - bw) / 2;
    const by = 380;
    context.fillStyle = PALETTE.gold;
    roundRect(bx, by, bw, bh, 14);
    context.fill();
    text('START RACE  ▶', VIEW.width / 2, by + 40, 26, '#111827', 'center', true);
    buttons.start = { x: bx, y: by, w: bw, h: bh };
    context.fillStyle = 'rgba(11,18,32,0.72)';
    roundRect(VIEW.width / 2 - 330, 468, 660, 66, 12);
    context.fill();
    text('3 laps · checkpoints at the hairpin and the bay · boost pads glow cyan', VIEW.width / 2, 494, 17, PALETTE.text, 'center');
    if (best > 0) text(`Your best lap: ${formatTime(best)}`, VIEW.width / 2, 520, 17, PALETTE.gold, 'center');
    else text('The whole Lantern Bay Circuit is behind this panel — the track you will race.', VIEW.width / 2, 520, 15, 'rgba(241,245,249,0.8)', 'center');
  }

  function drawFinish(state, best) {
    const player = state.cars[state.playerIndex];
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = 'rgba(11,18,32,0.6)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    const panelW = 620;
    const panelH = 340;
    const x = (VIEW.width - panelW) / 2;
    const y = (VIEW.height - panelH) / 2;
    context.fillStyle = PALETTE.panelSolid;
    roundRect(x, y, panelW, panelH, 16);
    context.fill();
    text(state.position === 1 ? 'YOU WIN — LANTERN BAY IS YOURS' : `FINISH — P${state.position} OF 4`, VIEW.width / 2, y + 70, 32, state.position === 1 ? PALETTE.gold : PALETTE.text, 'center', true);
    text(`Total time  ${formatTime(player.finishTime)}`, VIEW.width / 2, y + 130, 24, PALETTE.text, 'center');
    text(`Best lap  ${formatTime(player.bestLapTime)}   ·   Your best ever  ${formatTime(best)}`, VIEW.width / 2, y + 170, 20, PALETTE.muted, 'center');
    text(`Winner: ${state.winner ? state.winner.def.name : '—'}`, VIEW.width / 2, y + 210, 20, PALETTE.text, 'center');
    text('Press R or Space to race again', VIEW.width / 2, y + 270, 22, PALETTE.gold, 'center');
    buttons.again = { x, y, w: panelW, h: panelH };
  }

  function drawPaused() {
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    context.fillStyle = 'rgba(11,18,32,0.6)';
    context.fillRect(0, 0, VIEW.width, VIEW.height);
    text('PAUSED', VIEW.width / 2, VIEW.height / 2 - 10, 56, PALETTE.text, 'center', true);
    text('Press P to resume · R to restart', VIEW.width / 2, VIEW.height / 2 + 36, 20, PALETTE.muted, 'center');
  }

  /** Paint one frame. `screen` is one of the SCREEN_* names; `best` is the best lap. */
  function draw(state, screen, best) {
    resize();
    const player = state.cars[state.playerIndex];
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    // Camera: overview for title/countdown, follow for the race itself.
    const overview = screen === SCREEN_TITLE || screen === SCREEN_COUNTDOWN || screen === SCREEN_FINISH;
    let scale;
    let cx;
    let cy;
    if (overview) {
      scale = Math.min((VIEW.width * dpr) / 2600, (VIEW.height * dpr) / 1800) * 0.96;
      cx = (canvas.width - 2600 * scale) / 2;
      cy = (canvas.height - 1800 * scale) / 2;
    } else {
      scale = 0.68 * dpr;
      cx = canvas.width / 2 - player.x * scale;
      cy = canvas.height / 2 - player.y * scale;
    }
    context.setTransform(scale, 0, 0, scale, cx, cy);
    drawTrack(state);
    for (const car of state.cars) drawCar(car);
    drawParticles(state);
    // HUD in screen space, over the world.
    if (screen === SCREEN_TITLE) drawTitle(state, best);
    else if (screen === SCREEN_COUNTDOWN) { drawHud(state, best); drawCountdown(state); }
    else if (screen === SCREEN_RACE || screen === SCREEN_PAUSED) {
      drawHud(state, best);
      if (screen === SCREEN_PAUSED) drawPaused();
    } else if (screen === SCREEN_FINISH) { drawHud(state, best); drawFinish(state, best); }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, get buttons() { return buttons; } };
}
