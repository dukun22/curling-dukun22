// Stone physics: ice friction, curl, sweeping and stone-stone collisions.
// Friction is tuned so a draw to the button leaves the hack near 3.4 m/s and
// a firm takeout near 5.6 m/s, like the real game compressed into one sheet.
import { SHEET } from './world.js';

export const FRICTION = 0.175; // m/s^2 deceleration on unswept ice
export const SWEEP_FRICTION = 0.62; // sweeping keeps 62% of the friction
export const RESTITUTION = 0.93;
export const MIN_SPEED = 0.02; // below this a stone is at rest

/** Speed needed to stop after travelling `distance` metres. */
export function speedForDistance(distance, swept = false) {
  const a = FRICTION * (swept ? SWEEP_FRICTION : 1);
  return Math.sqrt(Math.max(0, 2 * a * distance));
}

/**
 * Advance every moving stone by dt seconds.
 * `sweeping` is true while the player's brush is down on the thrown stone:
 * it stretches the slide and holds the line straighter.
 * Returns a list of events: {type:'clack', strength} for collisions.
 */
export function stepPhysics(stones, dt, sweeping, thrownId) {
  const events = [];
  const sub = 4;
  const h = dt / sub;
  for (let k = 0; k < sub; k++) {
    for (const s of stones) {
      if (!s.live || !s.moving) continue;
      const speed = Math.hypot(s.vx, s.vy);
      if (speed <= MIN_SPEED) { s.moving = false; s.vx = 0; s.vy = 0; continue; }
      const isThrown = s.id === thrownId;
      const swept = sweeping && isThrown;
      // Curl: lateral acceleration grows as the stone slows, in the
      // direction of its rotation. Sweeping straightens the path.
      const curlAccel = s.spin * 0.055 * Math.max(0, 1.15 - speed / 3.2) * (swept ? 0.35 : 1);
      const px = -s.vy / speed;
      const py = s.vx / speed;
      s.vx += px * curlAccel * h;
      s.vy += py * curlAccel * h;
      // Friction opposes motion.
      const decel = FRICTION * (swept ? SWEEP_FRICTION : 1) * h;
      const newSpeed = Math.max(0, speed - decel);
      if (newSpeed === 0) { s.vx = 0; s.vy = 0; s.moving = false; }
      else { s.vx *= newSpeed / speed; s.vy *= newSpeed / speed; }
      s.x += s.vx * h;
      s.y += s.vy * h;
      s.angle += s.spin * h * 0.9;
      // Side boards: a stone that leaves the sheet width is out of play.
      if (Math.abs(s.y) > SHEET.halfWidth + 0.05 || s.x > SHEET.endX + 0.4 || s.x < 0.2) {
        s.live = false;
        s.moving = false;
        events.push({ type: 'out', stone: s });
      }
    }
    // Collisions: equal masses, near-elastic, with a whisper of tangential
    // friction so struck stones pick up a little rotation.
    for (let i = 0; i < stones.length; i++) {
      const a = stones[i];
      if (!a.live) continue;
      for (let j = i + 1; j < stones.length; j++) {
        const b = stones[j];
        if (!b.live) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d2 = dx * dx + dy * dy;
        const min = SHEET.stoneR * 2;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const overlap = (min - d) / 2;
        a.x -= nx * overlap; a.y -= ny * overlap;
        b.x += nx * overlap; b.y += ny * overlap;
        const rvx = b.vx - a.vx;
        const rvy = b.vy - a.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn >= 0) continue;
        const impulse = -(1 + RESTITUTION) * vn / 2;
        a.vx -= impulse * nx; a.vy -= impulse * ny;
        b.vx += impulse * nx; b.vy += impulse * ny;
        a.moving = true; b.moving = true;
        a.spin += (rvx * ny - rvy * nx) * 0.12;
        b.spin -= (rvx * ny - rvy * nx) * 0.12;
        events.push({ type: 'clack', strength: Math.min(1, Math.abs(vn) / 3), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
      }
    }
  }
  return events;
}

export function anyMoving(stones) {
  return stones.some((s) => s.live && s.moving);
}

/**
 * Simulate a delivery without touching the real stones, for the aim preview.
 * Returns the path points and where the stone would come to rest.
 */
export function previewPath(stones, angle, speed, curl) {
  const ghost = {
    id: -1, team: -1, x: SHEET.hackX, y: 0,
    vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
    angle: 0, spin: curl, live: true, moving: true, trail: [],
  };
  const clones = stones.filter((s) => s.live).map((s) => ({ ...s, vx: 0, vy: 0, moving: false, trail: [] }));
  const all = [ghost, ...clones];
  const points = [];
  for (let t = 0; t < 16 && ghost.moving && ghost.live; t += 1 / 30) {
    stepPhysics(all, 1 / 30, false, -1);
    if (points.length === 0 || Math.hypot(ghost.x - points[points.length - 1][0], ghost.y - points[points.length - 1][1]) > 0.55) {
      points.push([ghost.x, ghost.y]);
    }
    if (clones.some((c) => c.moving)) break; // stop preview at first contact
  }
  return { points, restX: ghost.x, restY: ghost.y, hit: clones.some((c) => c.moving) };
}
