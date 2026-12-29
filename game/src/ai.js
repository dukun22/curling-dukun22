// The Aurora skip: reads the house and picks a draw, guard or takeout.
import { SHEET, TEAM, counting, distToButton, liveStones } from './world.js';
import { speedForDistance } from './physics.js';

export const SKIP_NAME = 'SIGRID "AURORA" LUND';
export const SKIP_TEAM = 'AURORA';
const ERROR = [0.055, 0.032, 0.016]; // aim error (radians-ish) by difficulty
const WEIGHT_ERROR = [0.09, 0.05, 0.025];

/**
 * Decide the AI's delivery. Returns {angle, speed, curl, call} where call is
 * the skip's shouted instruction shown on screen.
 */
export function planShot(match, rand) {
  const mine = liveStones(match).filter((s) => s.team === TEAM.AI);
  const theirs = liveStones(match).filter((s) => s.team === TEAM.PLAYER);
  const [countTeam, countN] = counting(match);
  const thrownTotal = match.thrown[0] + match.thrown[1];
  const lastStone = match.thrown[TEAM.AI] === 7;
  const err = ERROR[match.difficulty];
  const wErr = WEIGHT_ERROR[match.difficulty];
  const jitter = (scale) => (rand() * 2 - 1) * scale;

  const aimAt = (tx, ty, extraWeight = 0) => {
    const dx = tx - SHEET.hackX;
    const dy = ty - 0;
    const dist = Math.hypot(dx, dy);
    // Aim a touch wide of the target so the curl brings the stone back.
    const curl = dy >= 0 ? -1 : 1;
    const angle = Math.atan2(dy, dx) - curl * 0.012 + jitter(err) * 0.35;
    const speed = speedForDistance(dist + extraWeight) * (1 + jitter(wErr));
    return { angle, speed, curl };
  };

  // Takeout: opponent counting with a stone we can hit, late enough that the
  // free guard zone no longer protects it, or it sits in the house.
  const target = theirs
    .filter((s) => distToButton(s) <= SHEET.houseR + 0.4)
    .sort((a, b) => distToButton(a) - distToButton(b))[0];
  const guardInFront = theirs.some((s) => s.x > SHEET.hogX && s.x < SHEET.houseX - SHEET.houseR && Math.abs(s.y) < 0.8);
  if (target && countTeam === TEAM.PLAYER && (thrownTotal >= 4 || lastStone) && rand() < 0.82) {
    const shot = aimAt(target.x, target.y, 7.5);
    return { ...shot, call: countN >= 2 ? 'PEEL IT OUT — HARD!' : 'TAKEOUT — HIT AND ROLL!' };
  }

  // Guard: we count, or it is early and the centre is open.
  if ((countTeam === TEAM.AI && mine.length && rand() < 0.65) || (thrownTotal < 2 && !guardInFront && rand() < 0.5)) {
    const gy = jitter(0.55);
    const shot = aimAt(SHEET.houseX - SHEET.houseR - 1.15, gy, 0);
    return { ...shot, call: 'GUARD THE CENTRE!' };
  }

  // Draw: to the button, or freeze onto our own counting stone.
  const freeze = mine.sort((a, b) => distToButton(a) - distToButton(b))[0];
  if (freeze && countTeam === TEAM.AI && rand() < 0.45) {
    const shot = aimAt(freeze.x - 0.42, freeze.y, 0.1);
    return { ...shot, call: 'FREEZE ONTO OURS!' };
  }
  const side = rand() < 0.5 ? -1 : 1;
  const shot = aimAt(SHEET.houseX + jitter(0.35), side * (0.25 + rand() * 0.55), 0.15);
  return { ...shot, call: lastStone ? 'DRAW FOR THE END!' : 'DRAW TO THE BUTTON!' };
}
