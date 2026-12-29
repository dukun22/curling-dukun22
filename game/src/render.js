// Rendering: a night championship sheet under the aurora. The sheet runs
// left (hack) to right (house) so the whole end reads in one wide frame.
import { SHEET, TEAM, TEAM_COLOUR, TEAM_NAME, counting, distToButton, liveStones } from './world.js';

export const W = 1280;
export const H = 480;

// Deterministic decoration random so staged screenshots are stable.
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

export function makeTransform(mode) {
  if (mode === 'house') {
    // Zoomed on the house: button centre-frame, stones huge.
    return { sx: 105, sy: 105, ox: 640 - SHEET.houseX * 105, oy: 252 };
  }
  if (mode === 'cover') {
    // Dramatic cover camera: uniform scale (house stays ROUND), cropped to
    // the house end — sliding stone + sweepers mid-frame, house large and
    // right-of-centre, no empty ice on the left.
    return { sx: 62, sy: 62, ox: 970 - SHEET.houseX * 62, oy: 248 };
  }
  if (mode === 'scoreshot') {
    // Scoreboard camera: same round-house zoom, house clear of the panel.
    return { sx: 60, sy: 60, ox: 1045 - SHEET.houseX * 60, oy: 246 };
  }
  if (mode === 'aimshot') {
    // Whole-sheet aim camera at true aspect: sheet is a lit band between
    // aurora sky and crowd, house round, preview readable end to end.
    return { sx: 31, sy: 31, ox: 46, oy: 240 };
  }
  return { sx: 30.2, sy: 57, ox: 62, oy: 244 };
}

const X = (t, wx) => t.ox + wx * t.sx;
const Y = (t, wy) => t.oy - wy * t.sy;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, 130);
  g.addColorStop(0, '#050d24');
  g.addColorStop(0.6, '#0a2140');
  g.addColorStop(1, '#123a5e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 132);
  const rand = seeded(77);
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  for (let i = 0; i < 240; i++) {
    const x = rand() * W;
    const y = rand() * 96;
    ctx.globalAlpha = 0.3 + rand() * 0.7;
    const s = rand() < 0.1 ? 2.6 : 1.5;
    ctx.fillRect(x, y, s, s);
    if (rand() < 0.05) { // sparkle cross on the brightest stars
      ctx.fillRect(x - 3.4, y + 0.6, 8.4, 1.1);
      ctx.fillRect(x + 0.6, y - 3.4, 1.1, 8.4);
    }
  }
  ctx.globalAlpha = 1;
  // Aurora ribbons — the namesake: bright glowing curtains with vertical
  // rays, strong enough to read in the thin sky band above the sheet.
  const ribbons = [
    ['rgba(46,255,170,0.58)', 30, 36, '#2effaa'],
    ['rgba(64,220,255,0.46)', 52, 28, '#40dcff'],
    ['rgba(170,100,255,0.38)', 16, 24, '#aa64ff'],
    ['rgba(46,255,200,0.30)', 72, 20, '#2effc8'],
  ];
  for (const [colour, base, amp, glow] of ribbons) {
    const wave = (x) => base + Math.sin(x / 190 + base) * amp * 0.5 + Math.sin(x / 67) * 5;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) {
      if (x === 0) ctx.moveTo(x, wave(x)); else ctx.lineTo(x, wave(x));
    }
    for (let x = W; x >= 0; x -= 14) ctx.lineTo(x, wave(x) + 40);
    ctx.closePath();
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 26;
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.fill();
    ctx.restore();
    // Curtain rays hanging from the ribbon's lower edge.
    const rrand = seeded(500 + base);
    for (let x = 6; x < W; x += 11) {
      const top = wave(x) + 6;
      const len = 26 + rrand() * 46 + Math.sin(x / 140) * 12;
      const ray = ctx.createLinearGradient(0, top, 0, top + len);
      ray.addColorStop(0, colour);
      ray.addColorStop(1, 'rgba(46,255,170,0)');
      ctx.fillStyle = ray;
      ctx.globalAlpha = 0.5 + rrand() * 0.5;
      ctx.fillRect(x, top, 4.6, len);
    }
    ctx.globalAlpha = 1;
    // Bright core line along the ribbon crest.
    ctx.beginPath();
    for (let x = 0; x <= W; x += 14) {
      if (x === 0) ctx.moveTo(x, wave(x) + 4); else ctx.lineTo(x, wave(x) + 4);
    }
    ctx.strokeStyle = 'rgba(220,255,240,0.75)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
  }
  // Moon.
  ctx.beginPath();
  ctx.arc(1186, 40, 17, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f0dc';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1178, 34, 14, 0, Math.PI * 2);
  ctx.fillStyle = '#0a2140';
  ctx.fill();
  // Pine forest silhouette.
  ctx.fillStyle = '#04101f';
  const prand = seeded(31);
  for (let x = -10; x < W + 20; x += 17) {
    const h = 34 + prand() * 42;
    const w = 15 + prand() * 12;
    ctx.beginPath();
    ctx.moveTo(x, 132);
    ctx.lineTo(x + w / 2, 132 - h);
    ctx.lineTo(x + w, 132);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillRect(0, 126, W, 8);
  // Floodlight towers.
  for (const fx of [150, 640, 1130]) {
    ctx.strokeStyle = '#0b1c30';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx, 132);
    ctx.lineTo(fx, 58);
    ctx.stroke();
    const glow = ctx.createRadialGradient(fx, 50, 2, fx, 50, 95);
    glow.addColorStop(0, 'rgba(255,214,140,0.55)');
    glow.addColorStop(1, 'rgba(255,214,140,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(fx - 95, -45, 190, 190);
    ctx.fillStyle = '#ffe9b8';
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
      ctx.beginPath();
      ctx.arc(fx - 13 + c * 13, 44 + r * 12, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

// Layered night backdrop behind the sheet: gradient depth, two mountain /
// pine parallax ridges and snow banks, so zoomed cameras never show bare
// margins at the frame edges.
function drawBackdrop(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#071633');
  g.addColorStop(0.45, '#0b2a4e');
  g.addColorStop(0.78, '#0a2038');
  g.addColorStop(1, '#04101f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Far ridge (pale, atmospheric).
  ctx.fillStyle = 'rgba(70,120,170,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, 210);
  const far = [[140, 120], [300, 185], [470, 105], [650, 180], [830, 115], [1010, 190], [1160, 125], [1280, 175]];
  for (const [x, y] of far) ctx.lineTo(x, y);
  ctx.lineTo(W, 260);
  ctx.lineTo(0, 260);
  ctx.closePath();
  ctx.fill();
  // Snow caps on the far ridge.
  ctx.fillStyle = 'rgba(230,245,255,0.75)';
  for (const [x, y] of [[140, 120], [470, 105], [830, 115], [1160, 125]]) {
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 22);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 26, y + 22);
    ctx.lineTo(x + 8, y + 15);
    ctx.lineTo(x, y + 24);
    ctx.lineTo(x - 10, y + 14);
    ctx.closePath();
    ctx.fill();
  }
  // Near pine ridge (dark silhouette, parallax layer in front).
  ctx.fillStyle = '#05182c';
  ctx.beginPath();
  ctx.moveTo(0, 300);
  const near = [[180, 215], [380, 275], [590, 205], [800, 280], [1030, 220], [1280, 285]];
  for (const [x, y] of near) ctx.lineTo(x, y);
  ctx.lineTo(W, 340);
  ctx.lineTo(0, 340);
  ctx.closePath();
  ctx.fill();
  const prand = seeded(4242);
  ctx.fillStyle = '#03101e';
  for (let x = -8; x < W + 16; x += 15) {
    const base = 292 + Math.sin(x / 210) * 26 + prand() * 10;
    const h = 30 + prand() * 46;
    const w = 13 + prand() * 11;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x + w / 2, base - h);
    ctx.lineTo(x + w, base);
    ctx.closePath();
    ctx.fill();
  }
  // Snow banks low in frame, catching floodlight.
  const sg = ctx.createLinearGradient(0, 350, 0, H);
  sg.addColorStop(0, 'rgba(190,220,245,0.20)');
  sg.addColorStop(1, 'rgba(190,220,245,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(0, 350, W, H - 350);
}

// Floodlight cones raking down onto the ice (drawn over sky, under sheet
// edges) — the light source the ice sheen answers to.
function drawLightCones(ctx) {
  for (const fx of [150, 640, 1130]) {
    const cone = ctx.createLinearGradient(0, 52, 0, 300);
    cone.addColorStop(0, 'rgba(255,222,150,0.20)');
    cone.addColorStop(1, 'rgba(255,222,150,0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(fx - 16, 52);
    ctx.lineTo(fx + 16, 52);
    ctx.lineTo(fx + 190, 300);
    ctx.lineTo(fx - 190, 300);
    ctx.closePath();
    ctx.fill();
  }
}

// Sponsor hoardings behind the far boards: density + championship context.
function drawHoardings(ctx, t) {
  const top = Y(t, SHEET.halfWidth + 0.35) - 34;
  if (top < 38) return;
  const boards = [
    ['AURORA CUP', '#0d3a66', '#ffd968'],
    ['GRANITE', '#123a5e', '#bfe9ff'],
    ['NORTHERN LIGHTS', '#0d3a66', '#5ee8b0'],
    ['SWEEP HARD', '#5e1611', '#ffffff'],
    ['AURORA CUP', '#0d3a66', '#ffd968'],
    ['GRANITE', '#123a5e', '#bfe9ff'],
  ];
  const bw = 214;
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  boards.forEach(([label, bg, fg], i) => {
    const x = i * bw - 4;
    ctx.fillStyle = bg;
    ctx.fillRect(x, top, bw - 3, 30);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x, top, bw - 3, 30);
    ctx.fillStyle = fg;
    ctx.shadowColor = fg;
    ctx.shadowBlur = 7;
    ctx.fillText(label, x + bw / 2, top + 21);
    ctx.shadowBlur = 0;
  });
  // Championship bunting strung above the boards.
  const flagColours = ['#e8342e', '#ffc21c', '#2effaa', '#40dcff', '#f4f9ff'];
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.4;
  for (let seg = 0; seg < 8; seg++) {
    const x0 = seg * 160;
    ctx.beginPath();
    ctx.moveTo(x0, top - 13);
    ctx.quadraticCurveTo(x0 + 80, top + 3, x0 + 160, top - 13);
    ctx.stroke();
    for (let f = 0; f < 7; f++) {
      const fx = x0 + 12 + f * 21;
      const fy = top - 11 + Math.sin((f + 0.5) / 7 * Math.PI) * 8;
      ctx.fillStyle = flagColours[(seg * 7 + f) % flagColours.length];
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + 15, fy);
      ctx.lineTo(fx + 7.5, fy + 15);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawCrowd(ctx) {
  const g = ctx.createLinearGradient(0, 398, 0, H);
  g.addColorStop(0, '#0a1830');
  g.addColorStop(1, '#040a18');
  ctx.fillStyle = g;
  ctx.fillRect(0, 398, W, H - 398);
  const rand = seeded(99);
  const colours = ['#274b73', '#7a2e35', '#2e6b5e', '#8a6a2a', '#3c3f7a', '#6b3a5e'];
  for (let row = 0; row < 3; row++) {
    const y = 424 + row * 22;
    for (let x = 8 + row * 7; x < W; x += 21) {
      const jx = x + (rand() - 0.5) * 6;
      ctx.fillStyle = colours[Math.floor(rand() * colours.length)];
      ctx.beginPath();
      ctx.arc(jx, y, 7.5, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = ['#d9b48f', '#b97f52', '#8a5a34', '#eec39a'][Math.floor(rand() * 4)];
      ctx.beginPath();
      ctx.arc(jx, y - 8, 4.6, 0, Math.PI * 2);
      ctx.fill();
      if (rand() < 0.4) { // bobble hat
        ctx.fillStyle = colours[Math.floor(rand() * colours.length)];
        ctx.beginPath();
        ctx.arc(jx, y - 10, 4.8, Math.PI, 0);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(jx, y - 15.4, 1.9, 0, Math.PI * 2);
        ctx.fillStyle = '#f4f9ff';
        ctx.fill();
      }
      const cheer = rand();
      if (cheer < 0.3) { // both arms up, cheering
        ctx.strokeStyle = '#d9b48f';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(jx + 6, y - 4);
        ctx.lineTo(jx + 12, y - 18);
        ctx.moveTo(jx - 6, y - 4);
        ctx.lineTo(jx - 12, y - 18);
        ctx.stroke();
      } else if (cheer < 0.42) { // waving a team flag
        ctx.strokeStyle = '#e8eef4';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(jx + 6, y - 3);
        ctx.lineTo(jx + 11, y - 26);
        ctx.stroke();
        ctx.fillStyle = rand() < 0.5 ? '#e8342e' : '#ffc21c';
        ctx.beginPath();
        ctx.moveTo(jx + 11, y - 26);
        ctx.quadraticCurveTo(jx + 20, y - 28, jx + 25, y - 24);
        ctx.quadraticCurveTo(jx + 18, y - 21, jx + 11, y - 19);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
  // Foreground silhouettes: big out-of-focus heads along the bottom edge
  // put the viewer in the stands (nearest parallax layer).
  const frand = seeded(2024);
  ctx.fillStyle = 'rgba(2,7,16,0.92)';
  for (let x = 6; x < W + 30; x += 54 + frand() * 26) {
    const r = 15 + frand() * 9;
    ctx.beginPath();
    ctx.arc(x, H + r * 0.32, r, Math.PI, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x, H - r * 0.72, r * 0.52, 0, Math.PI * 2);
    ctx.fill();
  }
  // Banner.
  ctx.fillStyle = 'rgba(6,20,40,0.88)';
  roundRect(ctx, 452, 404, 376, 30, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,194,28,0.8)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = '#ffd968';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ AURORA CHAMPIONSHIP ★', 640, 426);
}

function drawSheet(ctx, t, mode) {
  const top = Y(t, SHEET.halfWidth + 0.35);
  const bottom = Y(t, -SHEET.halfWidth - 0.35);
  const left = X(t, -0.6);
  const right = X(t, SHEET.endX + 0.7);
  // Surround / boards.
  ctx.fillStyle = '#0d2c4a';
  ctx.fillRect(left - 8, top - 8, right - left + 16, bottom - top + 16);
  ctx.strokeStyle = '#ffc21c';
  ctx.lineWidth = 3;
  ctx.strokeRect(left - 8, top - 8, right - left + 16, bottom - top + 16);
  // Ice — deep championship blue, darkest at the boards, so white spray,
  // the brush trail and the aurora reflections all read against it.
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, '#6fa8d8');
  g.addColorStop(0.24, '#a9d2f0');
  g.addColorStop(0.5, '#d8eefc');
  g.addColorStop(0.78, '#9cc8ea');
  g.addColorStop(1, '#5f97c6');
  ctx.fillStyle = g;
  ctx.fillRect(left, top, right - left, bottom - top);
  // Aurora reflections smeared across the ice.
  for (const [fx, fy, rx, colour] of [
    [0.16, 0.3, 300, 'rgba(46,255,170,0.24)'],
    [0.42, 0.72, 360, 'rgba(64,220,255,0.24)'],
    [0.68, 0.24, 280, 'rgba(170,100,255,0.20)'],
    [0.86, 0.78, 320, 'rgba(46,255,170,0.20)'],
    [0.3, 0.12, 220, 'rgba(46,255,200,0.18)'],
  ]) {
    const cx = left + (right - left) * fx;
    const cy = top + (bottom - top) * fy;
    const rg = ctx.createRadialGradient(cx, cy, 8, cx, cy, rx);
    rg.addColorStop(0, colour);
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, 0.32);
    ctx.translate(-cx, -cy);
    ctx.fillRect(cx - rx, cy - rx, rx * 2, rx * 2);
    ctx.restore();
  }
  // Long soft shadow bands from the boards (depth across the sheet).
  ctx.fillStyle = 'rgba(24,74,124,0.10)';
  for (const fx of [0.08, 0.38, 0.72]) {
    const bx = left + (right - left) * fx;
    ctx.beginPath();
    ctx.moveTo(bx, top);
    ctx.lineTo(bx + 130, top);
    ctx.lineTo(bx + 40, bottom);
    ctx.lineTo(bx - 90, bottom);
    ctx.closePath();
    ctx.fill();
  }
  // Floodlight sheen bands.
  for (const fx of [0.18, 0.5, 0.82]) {
    const cx = left + (right - left) * fx;
    const sheen = ctx.createRadialGradient(cx, (top + bottom) / 2, 10, cx, (top + bottom) / 2, 300);
    sheen.addColorStop(0, 'rgba(255,240,200,0.20)');
    sheen.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(left, top, right - left, bottom - top);
  }
  // Floodlight pools: bright ellipses where each tower's beam lands.
  for (const fx of [150, 640, 1130]) {
    const pool = ctx.createRadialGradient(fx, (top + bottom) / 2, 12, fx, (top + bottom) / 2, 330);
    pool.addColorStop(0, 'rgba(255,244,205,0.34)');
    pool.addColorStop(0.55, 'rgba(255,244,205,0.13)');
    pool.addColorStop(1, 'rgba(255,244,205,0)');
    ctx.fillStyle = pool;
    ctx.save();
    ctx.translate(fx, (top + bottom) / 2);
    ctx.scale(1, Math.max(0.18, (bottom - top) / 660));
    ctx.translate(-fx, -(top + bottom) / 2);
    ctx.fillRect(fx - 330, (top + bottom) / 2 - 330, 660, 660);
    ctx.restore();
  }
  // Diagonal light shafts raking across the sheet from the towers.
  for (const fx of [150, 640, 1130]) {
    const shaft = ctx.createLinearGradient(fx - 60, top, fx + 260, bottom);
    shaft.addColorStop(0, 'rgba(255,240,200,0.17)');
    shaft.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(fx - 70, top);
    ctx.lineTo(fx + 30, top);
    ctx.lineTo(fx + 300, bottom);
    ctx.lineTo(fx + 120, bottom);
    ctx.closePath();
    ctx.fill();
  }
  // Pebble texture — dense enough to read as pebbled ice at cover zoom.
  const rand = seeded(1234);
  for (let i = 0; i < 5600; i++) {
    const x = left + rand() * (right - left);
    const y = top + rand() * (bottom - top);
    if (x < 0 || x > W || y < 0 || y > H) continue;
    ctx.fillStyle = rand() < 0.5 ? 'rgba(110,165,205,0.38)' : 'rgba(255,255,255,0.55)';
    ctx.fillRect(x, y, 1.9, 1.4);
  }
  // Skate/slide scratches arcing through the house end.
  ctx.strokeStyle = 'rgba(230,246,255,0.42)';
  ctx.lineWidth = 1.4;
  const srand = seeded(808);
  for (let i = 0; i < 52; i++) {
    const cx = left + (right - left) * (0.35 + srand() * 0.65);
    const cy = top + (bottom - top) * srand();
    const r = 30 + srand() * 130;
    const a0 = srand() * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, a0, a0 + 0.5 + srand() * 0.9);
    ctx.stroke();
  }
  // Floodlight reflection streaks running down the sheet.
  for (const fx of [150, 640, 1130]) {
    const streak = ctx.createLinearGradient(fx - 46, 0, fx + 46, 0);
    streak.addColorStop(0, 'rgba(255,236,190,0)');
    streak.addColorStop(0.5, 'rgba(255,236,190,0.16)');
    streak.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = streak;
    ctx.fillRect(Math.max(left, fx - 46), top, 92, bottom - top);
  }
  // House rings (ellipses in full view = tilted top-down look).
  const hx = X(t, SHEET.houseX);
  const hy = Y(t, 0);
  const rings = [
    [SHEET.houseR, '#1c5fa8'],
    [1.22, '#f4f9ff'],
    [0.61, '#d42a24'],
    [0.18, '#f4f9ff'],
  ];
  // Glow halo so the house reads as the lit target of the whole frame.
  const halo = ctx.createRadialGradient(hx, hy, 10, hx, hy, SHEET.houseR * t.sy * 1.45);
  halo.addColorStop(0, 'rgba(120,200,255,0.30)');
  halo.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(hx - SHEET.houseR * t.sy * 1.5, hy - SHEET.houseR * t.sy * 1.5,
    SHEET.houseR * t.sy * 3, SHEET.houseR * t.sy * 3);
  for (const [r, colour] of rings) {
    ctx.beginPath();
    ctx.ellipse(hx, hy, r * t.sx, r * t.sy, 0, 0, Math.PI * 2);
    ctx.fillStyle = colour;
    ctx.fill();
    // Top-light shading inside each ring (depth, not flat colour).
    const shade = ctx.createRadialGradient(hx - r * t.sx * 0.4, hy - r * t.sy * 0.45, 4, hx, hy, r * t.sy);
    shade.addColorStop(0, 'rgba(255,255,255,0.22)');
    shade.addColorStop(0.7, 'rgba(255,255,255,0)');
    shade.addColorStop(1, 'rgba(6,30,60,0.20)');
    ctx.fillStyle = shade;
    ctx.fill();
    ctx.strokeStyle = 'rgba(10,40,70,0.4)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(hx, hy, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#123a5e';
  ctx.fill();
  // Lines.
  const line = (wx, colour, width, dash = []) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(X(t, wx), top + 3);
    ctx.lineTo(X(t, wx), bottom - 3);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  line(SHEET.hogX, '#d42a24', 4);
  line(SHEET.houseX - SHEET.houseR, 'rgba(28,95,168,0.75)', 2.4);
  line(SHEET.houseX, 'rgba(28,95,168,0.55)', 2);
  line(SHEET.backX, '#d42a24', 3.4);
  // Centre line.
  ctx.strokeStyle = 'rgba(28,95,168,0.4)';
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(left + 4, hy);
  ctx.lineTo(right - 4, hy);
  ctx.stroke();
  ctx.setLineDash([]);
  // Hack.
  ctx.fillStyle = '#20303f';
  roundRect(ctx, X(t, SHEET.hackX) - 16, hy - 13, 12, 26, 3);
  ctx.fill();
  ctx.fillStyle = '#ffc21c';
  ctx.fillRect(X(t, SHEET.hackX) - 16, hy - 13, 12, 4);
  if (mode === 'full' || mode === 'aimshot') {
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,50,90,0.85)';
    ctx.fillText('HOG LINE', X(t, SHEET.hogX), top + 17);
    ctx.fillText('FREE GUARD ZONE', X(t, (SHEET.hogX + SHEET.houseX - SHEET.houseR) / 2), bottom - 8);
    ctx.fillText('BACK LINE', X(t, SHEET.backX), top + 17);
  }
}

export function drawStone(ctx, t, s, opts = {}) {
  const x = X(t, s.x);
  const y = Y(t, s.y);
  const r = opts.r || Math.max(13, SHEET.stoneR * t.sy * 1.28);
  // Contact shadow + reflection: dark core, soft penumbra, ice sheen below.
  ctx.beginPath();
  ctx.ellipse(x + 4, y + r * 0.78, r * 1.12, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(16,52,92,0.28)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 3, y + r * 0.72, r * 0.95, r * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(12,42,78,0.45)';
  ctx.fill();
  // Mirrored team-colour reflection smeared down the polished ice.
  const refl = ctx.createLinearGradient(0, y + r * 0.7, 0, y + r * 2.1);
  refl.addColorStop(0, TEAM_COLOUR[s.team] + '55');
  refl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.ellipse(x, y + r * 1.25, r * 0.82, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fillStyle = refl;
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x, y + r * 1.06, r * 0.8, r * 0.2, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.34)';
  ctx.fill();
  // Granite body.
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.15, x, y, r);
  g.addColorStop(0, '#8d99a6');
  g.addColorStop(0.55, '#5b6773');
  g.addColorStop(1, '#333d47');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(8,20,36,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Granite speckle, deterministic per stone.
  const grand = seeded(1000 + s.id * 37);
  for (let i = 0; i < 42; i++) {
    const a = grand() * Math.PI * 2;
    const d = Math.sqrt(grand()) * r * 0.92;
    ctx.fillStyle = grand() < 0.5 ? 'rgba(230,238,245,0.5)' : 'rgba(18,26,36,0.55)';
    ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.7, 1.7);
  }
  // Rim light from the floodlights.
  ctx.beginPath();
  ctx.arc(x, y, r - 1.2, Math.PI * 1.05, Math.PI * 1.75);
  ctx.strokeStyle = 'rgba(255,240,200,0.75)';
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Running band highlight.
  ctx.beginPath();
  ctx.arc(x, y, r * 0.8, Math.PI * 0.9, Math.PI * 1.65);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // Coloured top + handle, rotated by stone angle.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2);
  ctx.fillStyle = TEAM_COLOUR[s.team];
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(-r * 0.2, -r * 0.22, r * 0.2, 0, Math.PI * 2);
  ctx.fill();
  // Handle bar.
  ctx.fillStyle = '#1c2733';
  roundRect(ctx, -r * 0.5, -r * 0.14, r, r * 0.28, r * 0.14);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  roundRect(ctx, -r * 0.5, -r * 0.14, r, r * 0.1, r * 0.05);
  ctx.fill();
  ctx.restore();
  if (opts.counting) {
    ctx.beginPath();
    ctx.arc(x, y, r + 5 + Math.sin(opts.pulse || 0) * 1.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,194,28,0.95)';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  return { x, y, r };
}

function drawSweeper(ctx, x, y, team, flip, phase, scale = 1) {
  const bob = Math.sin(phase * 9) * 2.4;
  const main = TEAM_COLOUR[team];
  const dark = team === TEAM.PLAYER ? '#8f1611' : '#9a7206';
  const darker = team === TEAM.PLAYER ? '#5e0d09' : '#6e5104';
  // Strong contact shadow + coloured reflection on the polished ice.
  ctx.beginPath();
  ctx.ellipse(x + 10 * scale, y + 36 * scale, 40 * scale, 9 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(10,40,78,0.42)';
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + 6 * scale, y + 34 * scale, 30 * scale, 6.5 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(8,32,64,0.55)';
  ctx.fill();
  const refl = ctx.createLinearGradient(0, y + 30 * scale, 0, y + 66 * scale);
  refl.addColorStop(0, main + '44');
  refl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.beginPath();
  ctx.ellipse(x + 4 * scale, y + 48 * scale, 26 * scale, 17 * scale, 0, 0, Math.PI * 2);
  ctx.fillStyle = refl;
  ctx.fill();
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.scale(flip * scale, scale);
  ctx.rotate(0.1 + Math.sin(phase * 9) * 0.03); // leaning into the sweep
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Legs: shaded pants in a driving stride, shoes with team trim.
  const leg = (hipX, hipY, kneeX, kneeY, footX, footY, shade) => {
    ctx.strokeStyle = shade;
    ctx.lineWidth = 9.5;
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, footY);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(hipX + 2, hipY + 2);
    ctx.lineTo(kneeX + 2, kneeY);
    ctx.stroke();
    // Shoe.
    ctx.fillStyle = '#101a26';
    roundRect(ctx, footX - 3, footY - 2.5, 15, 6.5, 3);
    ctx.fill();
    ctx.fillStyle = main;
    ctx.fillRect(footX - 3, footY + 1.6, 15, 2.4);
  };
  leg(-1, 8, -11, 19, -19, 32, '#1b2a3a'); // trailing leg, extended
  leg(2, 8, 12, 17, 13, 31, '#24384e'); // driving leg, bent
  // Torso: filled jacket with gradient shading, zip, trim and number.
  const jacket = ctx.createLinearGradient(-8, -20, 18, 12);
  jacket.addColorStop(0, main);
  jacket.addColorStop(0.55, dark);
  jacket.addColorStop(1, darker);
  ctx.beginPath();
  ctx.moveTo(-7, 11);
  ctx.quadraticCurveTo(-9, -6, 2, -16);
  ctx.quadraticCurveTo(10, -21, 17, -16);
  ctx.quadraticCurveTo(19, -4, 13, 10);
  ctx.quadraticCurveTo(3, 14, -7, 11);
  ctx.closePath();
  ctx.fillStyle = jacket;
  ctx.fill();
  ctx.strokeStyle = 'rgba(6,16,30,0.65)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Lit shoulder + white chest stripe + zip.
  ctx.strokeStyle = 'rgba(255,255,255,0.8)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(1, -15);
  ctx.quadraticCurveTo(11, -18, 16, -13);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(-6, 2);
  ctx.quadraticCurveTo(4, 5, 14, 1);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(10,20,34,0.7)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(9, -16);
  ctx.lineTo(6, 10);
  ctx.stroke();
  // Squad number in a white roundel on the back.
  ctx.beginPath();
  ctx.arc(-1, -7, 6.4, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f9ff';
  ctx.fill();
  ctx.fillStyle = dark;
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(team === TEAM.PLAYER ? '7' : '4', -1, -3.4);
  // Arms: shaded sleeves driving down to gloved hands on the shaft.
  const arm = (sx, sy, ex, ey, hx, hy, shade) => {
    ctx.strokeStyle = shade;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(sx + 1, sy - 1);
    ctx.lineTo(ex + 1, ey - 1);
    ctx.stroke();
    ctx.beginPath(); // glove
    ctx.arc(hx, hy, 4.6, 0, Math.PI * 2);
    ctx.fillStyle = '#14202e';
    ctx.fill();
    ctx.fillStyle = main;
    ctx.fillRect(hx - 4.6, hy - 4.6, 9.2, 2.6);
  };
  arm(13, -12, 24, -2, 31, 7, dark);
  arm(10, -8, 19, 3, 25, 13, main);
  // Head: skin gradient, ear, eye, grin — a face, not a dot.
  const skin = ctx.createRadialGradient(16, -30, 2, 19, -26, 11);
  skin.addColorStop(0, '#f6d3a7');
  skin.addColorStop(1, '#d99e6a');
  ctx.beginPath();
  ctx.arc(19, -26, 9, 0, Math.PI * 2);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,0.5)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(14.5, -25, 2.6, 0, Math.PI * 2); // ear
  ctx.fillStyle = '#e0aa76';
  ctx.fill();
  ctx.fillStyle = '#20303f';
  ctx.beginPath();
  ctx.arc(23.5, -27.5, 1.5, 0, Math.PI * 2); // eye, locked on the stone
  ctx.fill();
  ctx.strokeStyle = '#8a4b2a';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(23, -21.5, 3.6, 0.3, Math.PI * 0.75); // effort grin
  ctx.stroke();
  ctx.fillStyle = 'rgba(232,120,90,0.55)'; // cold-flushed cheek
  ctx.beginPath();
  ctx.arc(21, -22.5, 2.8, 0, Math.PI * 2);
  ctx.fill();
  // Bobble hat: team colour, white brim band, pom-pom.
  ctx.beginPath();
  ctx.arc(18.5, -29.5, 9.4, Math.PI * 0.98, Math.PI * 2.02);
  ctx.quadraticCurveTo(18.5, -35, 9.1, -29.5);
  ctx.closePath();
  const hat = ctx.createLinearGradient(9, -39, 28, -29);
  hat.addColorStop(0, main);
  hat.addColorStop(1, dark);
  ctx.fillStyle = hat;
  ctx.fill();
  ctx.fillStyle = '#f4f9ff';
  roundRect(ctx, 8.6, -31.5, 20, 4.6, 2.3);
  ctx.fill();
  ctx.fillStyle = main;
  ctx.fillRect(8.6, -29.6, 20, 1.6);
  ctx.beginPath();
  ctx.arc(18.5, -39.5, 4.2, 0, Math.PI * 2);
  ctx.fillStyle = '#f4f9ff';
  ctx.fill();
  ctx.fillStyle = 'rgba(160,190,220,0.7)';
  ctx.beginPath();
  ctx.arc(17, -38, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Broom: tapered shaft with grip bands; head blurred by the sweep stroke.
  const shaft = ctx.createLinearGradient(18, -8, 50, 34);
  shaft.addColorStop(0, '#a06a34');
  shaft.addColorStop(1, '#6e451c');
  ctx.strokeStyle = shaft;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(19, -7);
  ctx.lineTo(49, 31);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,235,200,0.65)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, -7);
  ctx.lineTo(48, 30);
  ctx.stroke();
  const headAngle = 0.5 + Math.sin(phase * 14) * 0.2;
  for (const [ghost, alpha] of [[-0.34, 0.16], [-0.18, 0.3], [0, 1]]) {
    ctx.save();
    ctx.translate(52, 34);
    ctx.rotate(headAngle + ghost);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#eef5fb';
    roundRect(ctx, -17, -5, 34, 10, 3.5);
    ctx.fill();
    ctx.fillStyle = main;
    ctx.fillRect(-17, -5, 34, 3.6);
    if (alpha === 1) {
      // Bristle lines + ice dust on the working head.
      ctx.strokeStyle = 'rgba(120,160,195,0.8)';
      ctx.lineWidth = 1.1;
      for (let bx = -14; bx <= 14; bx += 4) {
        ctx.beginPath();
        ctx.moveTo(bx, 0.5);
        ctx.lineTo(bx + 1.5, 5);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 0; i < 7; i++) ctx.fillRect(-15 + i * 5, 4.6, 2.6, 1.8);
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function drawSkip(ctx, t, team, call, scale = 1) {
  // The skip stands behind the house, broom on the target.
  const x = X(t, SHEET.houseX + 2.55);
  const y = Y(t, 1.55);
  if (x > W - 30) return;
  drawSweeper(ctx, x, y, team, -1, 0.4, scale);
  if (call) {
    ctx.font = '800 16px system-ui, sans-serif';
    const w = ctx.measureText(call).width + 24;
    const bx = Math.min(W - w - 10, x - w + 30);
    ctx.fillStyle = 'rgba(5,18,36,0.92)';
    roundRect(ctx, bx, y - 86, w, 32, 9);
    ctx.fill();
    ctx.strokeStyle = TEAM_COLOUR[team];
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(call, bx + w / 2, y - 64);
  }
}

function stoneIcons(ctx, x, y, team, remaining, alignRight) {
  for (let i = 0; i < 8; i++) {
    const cx = alignRight ? x - i * 19 : x + i * 19;
    ctx.beginPath();
    ctx.arc(cx, y, 8.5, 0, Math.PI * 2);
    ctx.fillStyle = i < remaining ? TEAM_COLOUR[team] : 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    if (i < remaining) {
      ctx.fillStyle = '#1c2733';
      ctx.fillRect(cx - 5, y - 1.6, 10, 3.2);
    }
  }
}

export function drawHUD(ctx, match, view) {
  // Top score bar.
  ctx.fillStyle = 'rgba(4,14,30,0.88)';
  roundRect(ctx, 14, 10, 560, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.5)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillStyle = TEAM_COLOUR[TEAM.PLAYER];
  ctx.fillText(`● YOU  ${match.score[0]}`, 30, 36);
  ctx.fillStyle = TEAM_COLOUR[TEAM.AI];
  ctx.fillText(`● AURORA  ${match.score[1]}`, 196, 36);
  ctx.fillStyle = '#fff';
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillText(`END ${match.end}/4${match.extraEnd ? '+' : ''}`, 392, 36);
  // Hammer.
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffd968';
  ctx.fillText(`🔨 HAMMER: ${TEAM_NAME[match.hammer]}`, 30, 59);
  const [ct, cn] = counting(match);
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(ct < 0 ? 'HOUSE EMPTY' : `COUNT: ${TEAM_NAME[ct]} × ${cn}`, 250, 59);
  // Stones remaining.
  stoneIcons(ctx, 408, 52, TEAM.PLAYER, 8 - match.thrown[0], false);
  // Turn banner right.
  if (view.turnLabel) {
    ctx.font = '800 18px system-ui, sans-serif';
    const w = ctx.measureText(view.turnLabel).width + 30;
    ctx.fillStyle = view.turnTeam === TEAM.PLAYER ? 'rgba(143,22,17,0.92)' : 'rgba(122,88,4,0.92)';
    roundRect(ctx, W - w - 14, 10, w, 38, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(view.turnLabel, W - w / 2 - 14, 35);
  }
  // Centre message.
  if (match.messageT > 0 && match.message) {
    ctx.font = '900 30px system-ui, sans-serif';
    const w = ctx.measureText(match.message).width + 44;
    ctx.fillStyle = 'rgba(4,14,30,0.85)';
    roundRect(ctx, 640 - w / 2, 150, w, 48, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffc21c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(match.message, 640, 183);
  }
}

export function drawTitle(ctx, big = true) {
  ctx.textAlign = 'left';
  const y = big ? 142 : 96;
  if (big) {
    const pg = ctx.createLinearGradient(22, 84, 634, 176);
    pg.addColorStop(0, 'rgba(4,20,44,0.88)');
    pg.addColorStop(0.6, 'rgba(6,34,62,0.82)');
    pg.addColorStop(1, 'rgba(8,52,66,0.78)');
    ctx.fillStyle = pg;
    roundRect(ctx, 22, 84, 612, 92, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,60,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Aurora accent ribbon along the panel foot.
    const ag = ctx.createLinearGradient(34, 0, 622, 0);
    ag.addColorStop(0, 'rgba(46,255,170,0)');
    ag.addColorStop(0.35, 'rgba(46,255,170,0.85)');
    ag.addColorStop(0.7, 'rgba(64,200,255,0.85)');
    ag.addColorStop(1, 'rgba(150,90,255,0)');
    ctx.fillStyle = ag;
    ctx.fillRect(34, 168, 588, 3.4);
  }
  ctx.font = `900 ${big ? 49 : 34}px Georgia, serif`;
  // Deep drop shadow, dark outline, then metallic gradient letters with
  // an aurora glow — a championship wordmark, not plain text.
  ctx.fillStyle = 'rgba(2,6,16,0.75)';
  ctx.fillText('GRANITE & AURORA', 38, y + 4);
  ctx.strokeStyle = 'rgba(4,18,38,0.95)';
  ctx.lineWidth = big ? 5 : 3.4;
  ctx.lineJoin = 'round';
  ctx.strokeText('GRANITE & AURORA', 34, y);
  const g = ctx.createLinearGradient(34, y - 50, 34, y + 6);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.38, '#d8f2ff');
  g.addColorStop(0.52, '#7fd8e8');
  g.addColorStop(0.68, '#b8ffe0');
  g.addColorStop(1, '#2effaa');
  ctx.save();
  ctx.shadowColor = 'rgba(46,255,170,0.65)';
  ctx.shadowBlur = big ? 16 : 9;
  ctx.fillStyle = g;
  ctx.fillText('GRANITE & AURORA', 34, y);
  ctx.restore();
  // Gold keyline echo under the letters.
  ctx.strokeStyle = 'rgba(255,201,60,0.55)';
  ctx.lineWidth = 1.4;
  ctx.strokeText('GRANITE & AURORA', 34, y + 1.6);
  if (big) {
    // Stone icon in the panel corner: granite body, red top, handle.
    const ix = 602;
    const iy = 116;
    const ig = ctx.createRadialGradient(ix - 8, iy - 9, 3, ix, iy, 24);
    ig.addColorStop(0, '#9aa7b4');
    ig.addColorStop(1, '#333d47');
    ctx.beginPath();
    ctx.arc(ix, iy, 23, 0, Math.PI * 2);
    ctx.fillStyle = ig;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,201,60,0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(ix, iy, 14, 0, Math.PI * 2);
    ctx.fillStyle = '#e8342e';
    ctx.fill();
    ctx.save();
    ctx.translate(ix, iy);
    ctx.rotate(-0.5);
    ctx.fillStyle = '#1c2733';
    roundRect(ctx, -11, -3.4, 22, 6.8, 3.4);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    roundRect(ctx, -11, -3.4, 22, 2.4, 1.2);
    ctx.fill();
    ctx.restore();
  }
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.save();
  ctx.shadowColor = 'rgba(255,180,40,0.7)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = '#ffd968';
  ctx.fillText('C H A M P I O N S H I P   C U R L I N G', 38, y + 28);
  ctx.restore();
}

export function drawScorePanel(ctx, match, heading) {
  const pw = 620;
  const ph = 300;
  const px = 640 - pw / 2;
  const py = 92;
  ctx.fillStyle = 'rgba(4,16,34,0.94)';
  roundRect(ctx, px, py, pw, ph, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffc21c';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 34px Georgia, serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(heading, 640, py + 48);
  // Table header.
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#9fd4ff';
  ctx.textAlign = 'left';
  ctx.fillText('TEAM', px + 36, py + 92);
  for (let e = 0; e < 4; e++) ctx.fillText(`${e + 1}`, px + 250 + e * 62, py + 92);
  ctx.fillText('TOTAL', px + 510, py + 92);
  const rows = [
    [TEAM.PLAYER, 'YOU (RED)'],
    [TEAM.AI, 'AURORA (YELLOW)'],
  ];
  rows.forEach(([team, label], r) => {
    const y = py + 138 + r * 52;
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, px + 22, y - 32, pw - 44, 44, 8);
    ctx.fill();
    ctx.fillStyle = TEAM_COLOUR[team];
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText(label, px + 36, y);
    ctx.fillStyle = '#fff';
    ctx.font = '800 23px system-ui, sans-serif';
    for (let e = 0; e < 4; e++) {
      const v = match.endScores[e] ? match.endScores[e][team] : '–';
      ctx.fillText(`${v}`, px + 248 + e * 62, y);
    }
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(`${match.score[team]}`, px + 522, y + 2);
    if (match.hammer === team) {
      ctx.font = '19px system-ui, sans-serif';
      ctx.fillText('🔨', px + 196, y);
    }
  });
  ctx.textAlign = 'center';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(view_hint(match), 640, py + ph - 24);
}

function view_hint(match) {
  if (match.phase === 'matchEnd') return 'Press ENTER for a rematch · M mute';
  return 'Press ENTER / click to continue';
}

/** Main scene draw. `view` carries transient UI state from main.js. */
export function drawScene(ctx, match, view) {
  const mode = view.camera || 'full';
  const t = makeTransform(mode);
  ctx.clearRect(0, 0, W, H);
  // Layered scene: backdrop ridges → aurora sky → light cones → hoardings
  // → sheet (midground) → stones/sweepers → crowd foreground.
  drawBackdrop(ctx);
  drawSky(ctx, t);
  drawLightCones(ctx);
  if (mode === 'cover' || mode === 'scoreshot' || mode === 'aimshot') drawHoardings(ctx, t);
  drawSheet(ctx, t, mode);

  // Aim preview path.
  if (view.preview && view.preview.points.length) {
    ctx.strokeStyle = 'rgba(10,70,140,0.92)';
    ctx.lineWidth = 4.4;
    ctx.setLineDash([2, 9]);
    ctx.lineCap = 'round';
    ctx.beginPath();
    view.preview.points.forEach(([wx, wy], i) => {
      const x = X(t, wx);
      const y = Y(t, wy);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);
    // Rest marker.
    const rx = X(t, view.preview.restX);
    const ry = Y(t, view.preview.restY);
    ctx.beginPath();
    ctx.arc(rx, ry, 15, 0, Math.PI * 2);
    ctx.strokeStyle = view.preview.hit ? '#ff5a4e' : '#37e08b';
    ctx.lineWidth = 3.4;
    ctx.stroke();
    ctx.font = '800 15px system-ui, sans-serif';
    ctx.fillStyle = '#0a2c4a';
    ctx.textAlign = 'center';
    ctx.fillText(view.preview.hit ? 'CONTACT' : 'RESTS HERE', rx, ry - 24);
  }

  // Brush trail behind the thrown stone.
  const thrown = match.stones.find((s) => s.id === view.thrownId && s.live);
  if (thrown && thrown.trail.length > 1) {
    const tw = Math.max(1, t.sx / 30);
    // Wide soft glow under the polished brush path, then the bright core.
    for (const [widthMul, alphaMul, colour] of [[2.6, 0.42, '70,170,235'], [1.35, 0.55, '140,215,255'], [0.8, 0.95, '245,252,255']]) {
      for (let i = 1; i < thrown.trail.length; i++) {
        const a = i / thrown.trail.length;
        ctx.strokeStyle = `rgba(${colour},${a * alphaMul})`;
        ctx.lineWidth = (4 + a * 13) * tw * widthMul;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(X(t, thrown.trail[i - 1][0]), Y(t, thrown.trail[i - 1][1]));
        ctx.lineTo(X(t, thrown.trail[i][0]), Y(t, thrown.trail[i][1]));
        ctx.stroke();
      }
    }
  }

  // Cover drama: speed lines raking behind the sliding stone and a glow
  // halo on the hero stone so the eye lands on the action first.
  if (mode === 'cover' && thrown && thrown.moving) {
    const sx = X(t, thrown.x);
    const sy = Y(t, thrown.y);
    const srand2 = seeded(31337);
    for (let i = 0; i < 26; i++) {
      const ly = sy - 66 + srand2() * 132;
      const len = 60 + srand2() * 190;
      const lx = sx - 40 - srand2() * 130;
      const lg = ctx.createLinearGradient(lx - len, 0, lx, 0);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(1, `rgba(255,255,255,${0.24 + srand2() * 0.4})`);
      ctx.strokeStyle = lg;
      ctx.lineWidth = 1.6 + srand2() * 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx - len, ly);
      ctx.lineTo(lx, ly + (srand2() - 0.5) * 7);
      ctx.stroke();
    }
    const halo2 = ctx.createRadialGradient(sx, sy, 6, sx, sy, 74);
    halo2.addColorStop(0, 'rgba(255,120,90,0.5)');
    halo2.addColorStop(0.55, 'rgba(255,90,70,0.18)');
    halo2.addColorStop(1, 'rgba(255,90,70,0)');
    ctx.fillStyle = halo2;
    ctx.fillRect(sx - 74, sy - 74, 148, 148);
  }

  // Stones, far side first.
  const [countTeam] = counting(match);
  const sorted = [...liveStones(match)].sort((a, b) => b.y - a.y);
  for (const s of sorted) {
    const isCounting = countTeam === s.team && distToButton(s) <= SHEET.houseR + SHEET.stoneR &&
      liveStones(match).filter((o) => o.team !== s.team && distToButton(o) < distToButton(s)).length === 0;
    drawStone(ctx, t, s, { counting: isCounting && view.highlightCounting, pulse: view.time * 5 });
  }

  // Sweepers beside the sliding stone — foreground scale on the cover
  // camera so the hero figures read at thumbnail size.
  const heroScale = mode === 'cover' ? 1.5 : mode === 'scoreshot' ? 1.25 : 1;
  if (thrown && thrown.moving && view.sweepers) {
    const sx = X(t, thrown.x);
    const sy = Y(t, thrown.y);
    drawSweeper(ctx, sx - 58 * heroScale, sy - 44 * heroScale, thrown.team, 1, view.time, heroScale);
    drawSweeper(ctx, sx - 58 * heroScale, sy + 40 * heroScale, thrown.team, 1, view.time + 0.35, heroScale);
  }
  // Deliverer at the hack while aiming.
  if (view.deliverer !== undefined && view.deliverer !== null && mode !== 'house') {
    drawSweeper(ctx, X(t, SHEET.hackX) - 34, Y(t, 0.55), view.deliverer, 1, 0.2,
      mode === 'aimshot' ? 1.2 : 1);
  }
  drawSkip(ctx, t, view.skipTeam ?? TEAM.AI, view.skipCall, heroScale * 0.85);

  // Cover climax badge: impact starburst where the takeout is about to
  // land on the guard in front of the house.
  if (mode === 'cover') {
    const bx = X(t, 31.4) - 26;
    const by = Y(t, 0.18) - 92;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(-0.14);
    ctx.shadowColor = 'rgba(255,160,40,0.85)';
    ctx.shadowBlur = 22;
    ctx.beginPath();
    const spikes = 14;
    for (let i = 0; i < spikes * 2; i++) {
      const r = i % 2 === 0 ? 62 : 42;
      const a = (i / (spikes * 2)) * Math.PI * 2;
      const px2 = Math.cos(a) * r * 1.28;
      const py2 = Math.sin(a) * r * 0.62;
      if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.closePath();
    const bg = ctx.createRadialGradient(0, 0, 6, 0, 0, 72);
    bg.addColorStop(0, '#fff3b0');
    bg.addColorStop(0.55, '#ffc21c');
    bg.addColorStop(1, '#f07d12');
    ctx.fillStyle = bg;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#8f1611';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = '900 25px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7a0f0a';
    ctx.fillText('TAKEOUT!', 0, 9);
    ctx.restore();
    // Sparkle crosses in the floodlight air.
    const sprand = seeded(60606);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.8;
    for (let i = 0; i < 16; i++) {
      const px3 = sprand() * W;
      const py3 = 60 + sprand() * 330;
      const s = 2.4 + sprand() * 3.6;
      ctx.globalAlpha = 0.3 + sprand() * 0.5;
      ctx.beginPath();
      ctx.moveTo(px3 - s, py3);
      ctx.lineTo(px3 + s, py3);
      ctx.moveTo(px3, py3 - s);
      ctx.lineTo(px3, py3 + s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // Particles (ice spray, snow, confetti) with a soft glow on the spray.
  for (const p of view.particles || []) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.colour;
    ctx.shadowColor = 'rgba(190,230,255,0.9)';
    ctx.shadowBlur = p.rect ? 0 : 7;
    if (p.rect) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot || 0);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;

  drawCrowd(ctx);
  // Cover foreground: a huge cropped stone bottom-left, nearest layer,
  // so the frame has foreground / midground / background depth.
  if (mode === 'cover') {
    drawStone(ctx, { sx: 1, sy: 1, ox: 0, oy: 0 },
      { id: 999, team: TEAM.AI, x: 34, y: -442, angle: 0.7 }, { r: 74 });
    drawStone(ctx, { sx: 1, sy: 1, ox: 0, oy: 0 },
      { id: 998, team: TEAM.PLAYER, x: 1264, y: -452, angle: 2.4 }, { r: 58 });
  }
  // Vignette.
  const v = ctx.createRadialGradient(640, 240, 320, 640, 240, 760);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(2,8,20,0.42)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);

  if (view.title) drawTitle(ctx, view.titleBig);
  if (!view.hideHUD) drawHUD(ctx, match, view);
  if (view.scorePanel) drawScorePanel(ctx, match, view.scorePanel);
  if (view.measure) drawMeasure(ctx, t, match);
  if (view.aimPanel) drawAimPanel(ctx, view);
  if (view.help) drawHelp(ctx);
  if (view.menu) drawMenu(ctx, view);
}

function drawMeasure(ctx, t, match) {
  // Measuring callout: line from button to the two closest stones.
  const sorted = liveStones(match).sort((a, b) => distToButton(a) - distToButton(b)).slice(0, 2);
  const hx = X(t, SHEET.houseX);
  const hy = Y(t, 0);
  ctx.font = '800 17px system-ui, sans-serif';
  sorted.forEach((s, i) => {
    const x = X(t, s.x);
    const y = Y(t, s.y);
    ctx.strokeStyle = i === 0 ? '#ffc21c' : 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([7, 5]);
    ctx.beginPath();
    ctx.moveTo(hx, hy);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.setLineDash([]);
    const label = `${TEAM_NAME[s.team]} ${(distToButton(s) * 100).toFixed(0)} cm`;
    const w = ctx.measureText(label).width + 20;
    const lx = Math.min(W - w - 8, x + 24);
    const ly = y - 52 + i * 40;
    ctx.fillStyle = 'rgba(4,16,34,0.92)';
    roundRect(ctx, lx, ly, w, 30, 8);
    ctx.fill();
    ctx.strokeStyle = TEAM_COLOUR[s.team];
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.fillText(label, lx + w / 2, ly + 21);
  });
  ctx.font = '900 26px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'left';
  ctx.fillText('MEASURING FOR SHOT…', 28, 44);
  // Verdict panel fills the zoomed frame's left side with the call.
  if (sorted.length >= 2) {
    ctx.fillStyle = 'rgba(4,16,34,0.92)';
    roundRect(ctx, 28, 66, 348, 196, 14);
    ctx.fill();
    ctx.strokeStyle = '#ffc21c';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillStyle = '#9fd4ff';
    ctx.fillText('CLOSEST TO THE BUTTON', 50, 98);
    ctx.font = '900 31px Georgia, serif';
    ctx.fillStyle = TEAM_COLOUR[sorted[0].team];
    ctx.fillText(`${TEAM_NAME[sorted[0].team]} HOLDS SHOT`, 50, 138);
    ctx.font = '900 52px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${(distToButton(sorted[0]) * 100).toFixed(0)} cm`, 50, 196);
    ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillStyle = '#cfe9ff';
    ctx.fillText(`vs ${TEAM_NAME[sorted[1].team]} at ${(distToButton(sorted[1]) * 100).toFixed(0)} cm`, 50, 228);
    ctx.fillStyle = '#5ee8b0';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText('EVERY CLOSER STONE SCORES', 50, 250);
  }
  // Bottom score strip so the zoomed frame still carries end/hammer/score.
  ctx.fillStyle = 'rgba(4,16,34,0.94)';
  ctx.fillRect(0, 428, W, 52);
  ctx.strokeStyle = '#ffc21c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 428);
  ctx.lineTo(W, 428);
  ctx.stroke();
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.fillText(`END ${match.end}/4   ·   🔨 HAMMER: ${TEAM_NAME[match.hammer]}   ·   YOU ${match.score[0]} — ${match.score[1]} AURORA`, 640, 462);
}

function drawAimPanel(ctx, view) {
  const px = 24;
  const py = 292;
  ctx.fillStyle = 'rgba(4,16,34,0.92)';
  roundRect(ctx, px, py, 330, 128, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,255,0.6)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.fillStyle = '#fff';
  ctx.fillText(`SHOT: ${view.shotType}  (1/2/3)`, px + 16, py + 28);
  ctx.fillText(`CURL: ${view.curl > 0 ? 'IN-TURN ↷' : 'OUT-TURN ↶'}  (C)`, px + 16, py + 54);
  // Power meter.
  ctx.fillText('WEIGHT', px + 16, py + 82);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  roundRect(ctx, px + 96, py + 68, 214, 17, 6);
  ctx.fill();
  const pg = ctx.createLinearGradient(px + 96, 0, px + 310, 0);
  pg.addColorStop(0, '#37e08b');
  pg.addColorStop(0.62, '#ffc21c');
  pg.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = pg;
  if (view.power > 0.01) {
    roundRect(ctx, px + 96, py + 68, 214 * Math.min(1, view.power), 17, 6);
    ctx.fill();
  }
  ctx.font = '700 14.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText(view.charging ? 'RELEASE TO DELIVER!' : 'Mouse aims · HOLD for weight', px + 16, py + 112);
  // Skip portrait card.
  const cx = 1006;
  const cy = 250;
  ctx.fillStyle = 'rgba(4,16,34,0.92)';
  roundRect(ctx, cx, cy, 250, 170, 12);
  ctx.fill();
  ctx.strokeStyle = '#ffc21c';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Jacket shoulders under the portrait head.
  ctx.beginPath();
  ctx.ellipse(cx + 52, cy + 104, 40, 26, 0, Math.PI, 0);
  const jg = ctx.createLinearGradient(cx + 12, cy + 78, cx + 92, cy + 104);
  jg.addColorStop(0, '#ffc21c');
  jg.addColorStop(1, '#9a7206');
  ctx.fillStyle = jg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx + 18, cy + 96);
  ctx.quadraticCurveTo(cx + 52, cy + 104, cx + 86, cy + 96);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + 52, cy + 56, 34, 0, Math.PI * 2);
  const g = ctx.createRadialGradient(cx + 40, cy + 42, 6, cx + 52, cy + 56, 38);
  g.addColorStop(0, '#ffe3c2');
  g.addColorStop(1, '#d99e6a');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Blonde hair with shaded strands + team headband.
  ctx.beginPath();
  ctx.arc(cx + 52, cy + 44, 35, Math.PI * 1.02, Math.PI * 1.98);
  const hg = ctx.createLinearGradient(cx + 17, cy + 9, cx + 87, cy + 50);
  hg.addColorStop(0, '#ffe08a');
  hg.addColorStop(1, '#d9a72e');
  ctx.fillStyle = hg;
  ctx.fill();
  ctx.strokeStyle = 'rgba(150,105,20,0.65)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(cx + 52, cy + 46, 30 - i * 4.5, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  ctx.fillStyle = '#14202e';
  ctx.fillRect(cx + 19, cy + 36, 66, 7);
  ctx.fillStyle = '#ffc21c';
  ctx.font = '900 8px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AURORA', cx + 52, cy + 42.4);
  ctx.fillStyle = '#20303f';
  ctx.beginPath();
  ctx.arc(cx + 40, cy + 56, 3.4, 0, Math.PI * 2);
  ctx.arc(cx + 64, cy + 56, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a4b2a';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx + 52, cy + 68, 11, 0.25, Math.PI - 0.25);
  ctx.stroke();
  ctx.textAlign = 'left';
  ctx.font = '800 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#ffd968';
  ctx.fillText('SIGRID "AURORA"', cx + 96, cy + 48);
  ctx.fillText('LUND — SKIP', cx + 96, cy + 70);
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText((view.skipLine || '“Nice ice tonight.”').slice(0, 31), cx + 16, cy + 118);
  ctx.fillText(`Difficulty: ${view.difficultyName}`, cx + 16, cy + 144);
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(3,10,24,0.82)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(6,22,44,0.97)';
  roundRect(ctx, 330, 52, 620, 376, 16);
  ctx.fill();
  ctx.strokeStyle = '#5ee8b0';
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.font = '900 30px Georgia, serif';
  ctx.fillStyle = '#fff';
  ctx.fillText('HOW TO PLAY', 640, 98);
  const lines = [
    'Mouse — aim line    ← → — fine aim',
    '1 Draw · 2 Guard · 3 Takeout    C — curl direction',
    'HOLD Space / mouse — charge weight, release to deliver',
    'While sliding: HOLD Space / mouse to SWEEP —',
    'the stone travels farther and holds its line.',
    'Closest stone to the button scores; every stone',
    'closer than the opponent’s best adds a point.',
    'Stones short of the hog line or past the back line are removed.',
    'First 5 stones: opponent guards in the free guard zone are safe.',
    '4 ends vs Sigrid’s Aurora rink. Loser of an end takes the hammer.',
    'H help · M mute · R restart match',
  ];
  ctx.font = '700 18.5px system-ui, sans-serif';
  ctx.fillStyle = '#dff2ff';
  lines.forEach((line, i) => ctx.fillText(line, 640, 140 + i * 27));
}

function drawMenu(ctx, view) {
  ctx.fillStyle = 'rgba(3,10,24,0.45)';
  ctx.fillRect(0, 0, W, H);
  drawTitle(ctx, true);
  ctx.textAlign = 'left';
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText('Four ends under the northern lights. Out-draw, out-guard and', 38, 196);
  ctx.fillText('out-takeout Sigrid “Aurora” Lund and her championship rink.', 38, 224);
  const names = ['CLUB NIGHT', 'CHAMPIONSHIP', 'WORLD CLASS'];
  names.forEach((name, i) => {
    const y = 262 + i * 52;
    const selected = view.menuSel === i;
    ctx.fillStyle = selected ? 'rgba(255,194,28,0.95)' : 'rgba(6,22,44,0.9)';
    roundRect(ctx, 38, y - 30, 330, 42, 10);
    ctx.fill();
    ctx.strokeStyle = selected ? '#fff' : 'rgba(120,200,255,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = selected ? '#231a02' : '#fff';
    ctx.font = '900 21px system-ui, sans-serif';
    ctx.fillText(`${i + 1}  ${name}`, 58, y);
  });
  ctx.font = '700 16.5px system-ui, sans-serif';
  ctx.fillStyle = '#cfe9ff';
  ctx.fillText('Click a level or press 1–3 · H for help', 38, 442);
}
