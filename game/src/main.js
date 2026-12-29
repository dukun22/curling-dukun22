// Granite & Aurora — Championship Curling.
// You (red) vs Sigrid "Aurora" Lund (yellow): 4 ends, 8 stones each per end,
// hammer, free guard zone, hog/back line rules, sweeping, AI skip.
import { FREE_GUARD_STONES, SHEET, TEAM, TEAM_NAME, makeStone, matchDecided, newMatch, scoreEnd, startEnd, liveStones, distToButton } from './world.js';
import { anyMoving, previewPath, speedForDistance, stepPhysics } from './physics.js';
import { planShot } from './ai.js';
import { drawScene, makeTransform, W, H } from './render.js';
import { blip, cheer, clack, initAudio, setBrush, setRumble, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let seed = Number(params.get('seed') || 7);
const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const SHOT_TYPES = [
  { name: 'DRAW', min: 2.55, max: 3.85 },
  { name: 'GUARD', min: 2.3, max: 3.3 },
  { name: 'TAKEOUT', min: 4.1, max: 6.1 },
];
const DIFF_NAMES = ['Club Night', 'Championship', 'World Class'];

let match = newMatch(1);
match.phase = 'menu';
let menuSel = 1;
let aimAngle = 0;
let curl = 1;
let shotType = 0;
let power = 0;
let charging = false;
let chargeDir = 1;
let thrownId = null;
let sweeping = false;
let aiSweep = false;
let snapshot = null; // pre-shot stone positions for free-guard-zone restore
let particles = [];
let time = 0;
let help = false;
let skipCall = '';
let skipCallT = 0;
let mouse = { x: 900, y: 244, down: false };
let keys = {};
let endPauseT = 0;

function view() {
  const v = {
    time,
    particles,
    thrownId,
    sweepers: match.phase === 'sliding',
    skipTeam: TEAM.AI,
    skipCall: skipCallT > 0 ? skipCall : '',
    highlightCounting: true,
    help,
  };
  if (match.phase === 'menu') {
    v.menu = true;
    v.menuSel = menuSel;
    v.hideHUD = true;
    v.deliverer = TEAM.PLAYER;
  } else if (match.phase === 'aim' || match.phase === 'charge') {
    const speed = currentSpeed();
    v.preview = previewPath(match.stones, aimAngle, speed, curl);
    v.aimPanel = true;
    v.shotType = SHOT_TYPES[shotType].name;
    v.curl = curl;
    v.power = power;
    v.charging = charging;
    v.difficultyName = DIFF_NAMES[match.difficulty];
    v.skipLine = skipLine();
    v.deliverer = TEAM.PLAYER;
    v.turnLabel = 'YOUR STONE — AIM & DELIVER';
    v.turnTeam = TEAM.PLAYER;
  } else if (match.phase === 'sliding') {
    const thrown = match.stones.find((s) => s.id === thrownId);
    v.turnLabel = thrown && thrown.team === TEAM.PLAYER
      ? (sweeping ? 'SWEEP! SWEEP! 🧹' : 'HOLD TO SWEEP 🧹')
      : 'AURORA STONE SLIDING…';
    v.turnTeam = thrown ? thrown.team : TEAM.AI;
  } else if (match.phase === 'aiThink') {
    v.turnLabel = 'SIGRID IS READING THE ICE…';
    v.turnTeam = TEAM.AI;
    v.deliverer = TEAM.AI;
  } else if (match.phase === 'endScore') {
    v.scorePanel = `END ${match.end} COMPLETE`;
    v.hideHUD = true;
  } else if (match.phase === 'matchEnd') {
    v.scorePanel = match.winner === TEAM.PLAYER ? '🏆 YOU WIN THE AURORA CUP!' : 'AURORA TAKES THE CUP';
    v.hideHUD = true;
  }
  return v;
}

function skipLine() {
  const diff = match.score[1] - match.score[0];
  if (match.end === 1 && match.thrown[0] === 0) return '“Nice ice tonight. Your move.”';
  if (diff > 0) return '“We like this house. Come and take it.”';
  if (diff < 0) return '“Hmm. The ice owes us one.”';
  return '“All square. Every stone matters now.”';
}

function currentSpeed() {
  const t = SHOT_TYPES[shotType];
  return t.min + (t.max - t.min) * Math.max(power, 0.42);
}

function beginMatch(difficulty) {
  match = newMatch(difficulty);
  particles = [];
  thrownId = null;
  startEnd(match);
  blip(660);
}

function deliver(team, angle, speed, curlDir, call) {
  const stone = makeStone(team);
  stone.live = true;
  stone.moving = true;
  stone.vx = Math.cos(angle) * speed;
  stone.vy = Math.sin(angle) * speed;
  stone.spin = curlDir;
  stone.trail = [[stone.x, stone.y]];
  snapshot = liveStones(match).map((s) => ({ id: s.id, x: s.x, y: s.y, team: s.team }));
  match.stones.push(stone);
  match.thrown[team]++;
  thrownId = stone.id;
  match.phase = 'sliding';
  aiSweep = team === TEAM.AI && rand() < 0.75;
  if (call) { skipCall = call; skipCallT = 2.4; }
  power = 0;
  charging = false;
}

function resolveShot() {
  const thrown = match.stones.find((s) => s.id === thrownId);
  const thrownTotal = match.thrown[0] + match.thrown[1];
  // Hog line: a delivered stone that never crosses (and hit nothing) is removed.
  if (thrown && thrown.live && thrown.x <= SHEET.hogX) {
    const hitSomething = snapshot && snapshot.some((o) => {
      const now = match.stones.find((s) => s.id === o.id);
      return !now.live || Math.hypot(now.x - o.x, now.y - o.y) > 0.05;
    });
    if (!hitSomething) {
      thrown.live = false;
      flash('HOGGED — STONE REMOVED');
    }
  }
  // Back line.
  for (const s of liveStones(match)) {
    if (s.x - SHEET.stoneR > SHEET.backX) s.live = false;
  }
  // Free guard zone: first 5 stones of the end, opponent guards between hog
  // line and house cannot be removed — restore them, remove the thrown stone.
  if (thrownTotal <= FREE_GUARD_STONES && snapshot && thrown) {
    let violated = false;
    for (const o of snapshot) {
      if (o.team === thrown.team) continue;
      const wasGuard = o.x > SHEET.hogX && o.x < SHEET.houseX - SHEET.houseR && Math.abs(o.y) < SHEET.halfWidth;
      if (!wasGuard) continue;
      const now = match.stones.find((s) => s.id === o.id);
      if (!now.live || now.x > SHEET.houseX - SHEET.houseR || Math.abs(now.y) > SHEET.halfWidth) {
        now.live = true;
        now.x = o.x;
        now.y = o.y;
        now.vx = 0; now.vy = 0; now.moving = false;
        violated = true;
      }
    }
    if (violated) {
      thrown.live = false;
      flash('FREE GUARD ZONE — GUARD RESTORED');
    }
  }
  thrownId = null;
  sweeping = false;
  setBrush(false);
  setRumble(0);
  if (match.thrown[0] === 8 && match.thrown[1] === 8) {
    const [team, points] = scoreEnd(match);
    match.phase = 'endScore';
    endPauseT = 0;
    if (team === TEAM.PLAYER) cheer(points >= 3);
    else if (team === TEAM.AI) cheer(false);
    burst(640, 200, team === TEAM.PLAYER ? ['#e8342e', '#ffd968', '#5ee8b0'] : ['#ffc21c', '#9fd4ff', '#ffffff'], 90);
    return;
  }
  match.turn = match.turn === TEAM.PLAYER ? TEAM.AI : TEAM.PLAYER;
  if (match.turn === TEAM.PLAYER) {
    match.phase = 'aim';
    aimAngle = 0;
    power = 0;
  } else {
    match.phase = 'aiThink';
    match.aiTimer = 1.25 + rand() * 0.7;
  }
}

function flash(text) {
  match.message = text;
  match.messageT = 2.2;
}

function burst(x, y, colours, n) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x, y,
      vx: (rand() - 0.5) * 340,
      vy: -60 - rand() * 260,
      size: 5 + rand() * 7,
      colour: colours[Math.floor(rand() * colours.length)],
      life: 1.6 + rand(),
      rect: true,
      rot: rand() * 6.28,
      vr: (rand() - 0.5) * 9,
      grav: 300,
    });
  }
}

function spray(x, y, n) {
  for (let i = 0; i < n; i++) {
    particles.push({
      x: x + (rand() - 0.5) * 26,
      y: y + (rand() - 0.5) * 16,
      vx: 40 + rand() * 130,
      vy: (rand() - 0.5) * 120,
      size: 2 + rand() * 3.6,
      colour: rand() < 0.35 ? '#bfe6ff' : '#ffffff',
      life: 0.45 + rand() * 0.4,
      grav: 60,
    });
  }
}

function update(dt) {
  time += dt;
  if (match.messageT > 0) match.messageT -= dt;
  if (skipCallT > 0) skipCallT -= dt;
  // Particles.
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += (p.grav || 0) * dt;
    if (p.vr) p.rot += p.vr * dt;
  }
  particles = particles.filter((p) => p.life > 0);

  if (match.phase === 'aim' || match.phase === 'charge') {
    // Mouse aim: angle from hack toward cursor height at the house.
    const t = makeTransform('full');
    const worldY = (t.oy - mouse.y) / t.sy;
    const targetY = Math.max(-2.4, Math.min(2.4, worldY));
    aimAngle = Math.atan2(targetY, SHEET.houseX - SHEET.hackX);
    if (keys.ArrowLeft) aimAngle -= dt * 0.02;
    if (keys.ArrowRight) aimAngle += dt * 0.02;
    if (charging) {
      power += chargeDir * dt * 0.85;
      if (power >= 1) { power = 1; chargeDir = -1; }
      if (power <= 0) { power = 0; chargeDir = 1; }
    }
  } else if (match.phase === 'aiThink') {
    match.aiTimer -= dt;
    if (match.aiTimer <= 0) {
      const plan = planShot(match, rand);
      deliver(TEAM.AI, plan.angle, plan.speed, plan.curl, plan.call);
    }
  } else if (match.phase === 'sliding') {
    const thrown = match.stones.find((s) => s.id === thrownId);
    const isSweeping = thrown && ((thrown.team === TEAM.PLAYER && sweeping) || (thrown.team === TEAM.AI && aiSweep && thrown.x > SHEET.hogX - 6));
    const events = stepPhysics(match.stones, dt, !!isSweeping, thrownId);
    for (const e of events) {
      if (e.type === 'clack') {
        clack(e.strength);
        const t = makeTransform('full');
        spray(t.ox + e.x * t.sx, t.oy - e.y * t.sy, 10 + e.strength * 22);
      }
    }
    if (thrown && thrown.live) {
      thrown.trail.push([thrown.x, thrown.y]);
      if (thrown.trail.length > 90) thrown.trail.shift();
      const speed = Math.hypot(thrown.vx, thrown.vy);
      setRumble(Math.min(1, speed / 4));
      setBrush(!!isSweeping && speed > 0.25);
      if (isSweeping && speed > 0.3) {
        const t = makeTransform('full');
        spray(t.ox + thrown.x * t.sx + 34, t.oy - thrown.y * t.sy, 3);
      }
    }
    if (!anyMoving(match.stones)) resolveShot();
  } else if (match.phase === 'endScore') {
    endPauseT += dt;
  }
}

// ---------- input ----------
function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}

canvas.addEventListener('mousemove', (e) => { mouse = { ...mouse, ...canvasPos(e) }; });
canvas.addEventListener('mousedown', (e) => {
  initAudio();
  mouse.down = true;
  mouse = { ...mouse, ...canvasPos(e) };
  press();
});
window.addEventListener('mouseup', () => { mouse.down = false; release(); });

function press() {
  if (match.phase === 'menu') {
    const { y } = mouse;
    for (let i = 0; i < 3; i++) {
      const top = 262 + i * 52 - 30;
      if (mouse.x > 38 && mouse.x < 368 && y > top && y < top + 42) { beginMatch(i); return; }
    }
    return;
  }
  if (match.phase === 'aim') { charging = true; chargeDir = 1; power = 0; match.phase = 'charge'; }
  else if (match.phase === 'sliding') sweeping = true;
  else if (match.phase === 'endScore') advanceEnd();
  else if (match.phase === 'matchEnd') { match.phase = 'menu'; }
}

function release() {
  if (match.phase === 'charge' && charging) {
    const speed = currentSpeed();
    deliver(TEAM.PLAYER, aimAngle, speed, curl, '');
    blip(520);
  }
  sweeping = false;
  setBrush(false);
}

function advanceEnd() {
  if (matchDecided(match)) {
    match.winner = match.score[0] > match.score[1] ? TEAM.PLAYER : TEAM.AI;
    match.phase = 'matchEnd';
    if (match.winner === TEAM.PLAYER) cheer(true);
    burst(640, 170, ['#e8342e', '#ffd968', '#5ee8b0', '#9fd4ff'], 140);
    return;
  }
  if (match.end >= 4 && match.score[0] === match.score[1]) match.extraEnd = true;
  match.end++;
  startEnd(match);
}

window.addEventListener('keydown', (e) => {
  keys[e.key] = true;
  initAudio();
  const k = e.key.toLowerCase();
  if (k === 'h') help = !help;
  if (k === 'm') flash(toggleMute() ? 'SOUND OFF' : 'SOUND ON');
  if (k === 'r' && match.phase !== 'menu') { match.phase = 'menu'; }
  if (match.phase === 'menu' && ['1', '2', '3'].includes(k)) beginMatch(Number(k) - 1);
  if (match.phase === 'aim' || match.phase === 'charge') {
    if (k === '1') shotType = 0;
    if (k === '2') shotType = 1;
    if (k === '3') shotType = 2;
    if (k === 'c') { curl = -curl; blip(740); }
  }
  if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) press();
  }
  if (e.key === 'Enter') {
    if (match.phase === 'endScore') advanceEnd();
    else if (match.phase === 'matchEnd') match.phase = 'menu';
  }
});
window.addEventListener('keyup', (e) => {
  keys[e.key] = false;
  if (e.code === 'Space') release();
});

// ---------- staged screenshot scenes (?shot=cover|house|aim|score) ----------
function placeStone(team, x, y, angle = 0.6) {
  const s = makeStone(team);
  s.live = true;
  s.x = x; s.y = y; s.angle = angle;
  match.stones.push(s);
  return s;
}

function stageShot(name) {
  match = newMatch(1);
  match.end = 3;
  match.score = [3, 3];
  match.endScores = [[2, 0], [0, 2], [1, 1]];
  match.hammer = TEAM.PLAYER;
  match.messageT = 0;
  if (name === 'cover') {
    // Cover camera (uniform scale, house round and large right-of-centre):
    // red stone sliding in under two foreground sweepers, house contested,
    // guards in front, brush trail raking diagonally across the frame.
    match.thrown = [6, 6];
    placeStone(TEAM.AI, 33.55, 0.42, 0.4);
    placeStone(TEAM.PLAYER, 34.38, -0.3, 1.9);
    placeStone(TEAM.AI, 34.75, 0.85, 2.6);
    placeStone(TEAM.PLAYER, 33.1, -0.95, 0.9);
    placeStone(TEAM.AI, 31.4, 0.18, 1.2); // centre guard
    placeStone(TEAM.PLAYER, 35.15, -0.75, 3.4);
    placeStone(TEAM.AI, 30.35, 1.05, 2.2); // corner guard
    placeStone(TEAM.PLAYER, 32.55, -1.3, 1.5); // freeze attempt, front of house
    placeStone(TEAM.AI, 35.65, 0.3, 0.8); // back of house
    // Waiting stones along the near boards fill the left of frame.
    placeStone(TEAM.PLAYER, 19.9, -1.95, 0.4);
    placeStone(TEAM.AI, 21.15, -2.0, 1.7);
    placeStone(TEAM.PLAYER, 22.4, -1.95, 2.9);
    placeStone(TEAM.AI, 19.9, 1.98, 1.1);
    const thrown = placeStone(TEAM.PLAYER, 29.0, -0.5, 0.8);
    thrown.moving = true;
    thrown.vx = 1.7; thrown.vy = -0.05; thrown.spin = 1;
    thrown.trail = [];
    for (let i = 0; i < 48; i++) {
      const f = i / 48;
      thrown.trail.push([20.9 + f * 8.1, 0.92 - f * 1.42 + Math.sin(f * 5) * 0.05]);
    }
    thrownId = thrown.id;
    match.phase = 'sliding';
    sweeping = true;
    skipCall = 'SWEEP! HARD!';
    skipCallT = 99;
    const t = makeTransform('cover');
    const sx = t.ox + thrown.x * t.sx;
    const sy = t.oy - thrown.y * t.sy;
    spray(sx + 46, sy + 26, 130); // brush spray ahead of the stone
    spray(sx - 30, sy - 34, 84);
    spray(sx - 16, sy + 58, 84);
    spray(sx + 96, sy - 6, 60); // spray arc kicked toward the guard
    spray(sx + 150, sy + 30, 44);
    // Falling snow through the floodlights (static in shot mode).
    for (let i = 0; i < 110; i++) {
      particles.push({
        x: rand() * W, y: rand() * 400,
        vx: 0, vy: 0, size: 1 + rand() * 2.4,
        colour: '#ffffff', life: 0.35 + rand() * 0.6, grav: 0,
      });
    }
    return { camera: 'cover', title: true, titleBig: true, turnLabel: 'END 3 · SWEEP! 🧹', turnTeam: TEAM.PLAYER };
  }
  if (name === 'house') {
    match.thrown = [8, 8];
    placeStone(TEAM.PLAYER, 33.82, 0.24, 0.5);
    placeStone(TEAM.AI, 34.31, -0.34, 2.1);
    placeStone(TEAM.PLAYER, 34.62, 0.72, 1.4);
    placeStone(TEAM.AI, 33.28, -0.78, 2.9);
    placeStone(TEAM.PLAYER, 35.05, -0.18, 0.2);
    placeStone(TEAM.AI, 34.05, 1.18, 3.6);
    match.phase = 'measure';
    return { camera: 'house', measure: true, hideHUD: true, skipCall: '' };
  }
  if (name === 'aim') {
    match.thrown = [3, 3];
    placeStone(TEAM.AI, 33.7, 0.3, 0.7);
    placeStone(TEAM.PLAYER, 34.45, -0.55, 2.2);
    placeStone(TEAM.AI, 31.2, -0.15, 1.1);
    placeStone(TEAM.PLAYER, 35.2, 0.6, 3.1);
    match.phase = 'charge';
    shotType = 0;
    curl = 1;
    power = 0.6;
    charging = true;
    aimAngle = Math.atan2(0.12, SHEET.houseX - SHEET.hackX);
    return { camera: 'aimshot' };
  }
  if (name === 'score') {
    match.end = 4;
    match.score = [5, 3];
    match.endScores = [[2, 0], [0, 2], [1, 1], [2, 0]];
    match.thrown = [8, 8];
    match.winner = TEAM.PLAYER;
    match.phase = 'matchEnd';
    placeStone(TEAM.PLAYER, 33.9, 0.2, 0.6);
    placeStone(TEAM.AI, 34.6, -0.7, 2.4);
    placeStone(TEAM.PLAYER, 34.5, 0.75, 1.8);
    placeStone(TEAM.AI, 33.3, -0.9, 2.9);
    burst(240, 130, ['#e8342e', '#ffd968', '#5ee8b0'], 80);
    burst(1060, 120, ['#ffc21c', '#9fd4ff', '#ffffff'], 80);
    for (const p of particles) { p.x += p.vx * 0.55; p.y += p.vy * 0.55 + 46; }
    return { camera: 'scoreshot' };
  }
  match.phase = 'menu';
  return {};
}

let shotView = {};
if (shot) shotView = stageShot(shot);

// Draw one frame synchronously so staged screenshot scenes render even
// before the first animation frame fires.
drawScene(ctx, match, { ...view(), ...shotView, ...(shot === 'cover' ? { sweepers: true, title: true } : {}) });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else time += dt;
  const v = { ...view(), ...shotView };
  if (shot === 'cover') { v.sweepers = true; v.title = true; }
  drawScene(ctx, match, v);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
