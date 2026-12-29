// Granite & Aurora — sheet geometry and match state.
// World units are metres. The hack sits at x=1.5, the house centre (button)
// at x=34, the far hog line at x=23 and the back line at x=36.2. The sheet is
// 4.75 m wide (y from -2.375 to 2.375), matching a real curling sheet.
export const SHEET = {
  hackX: 1.5,
  hogX: 23,
  houseX: 34,
  backX: 36.2,
  endX: 37.6,
  halfWidth: 2.375,
  houseR: 1.83, // 12-foot ring
  stoneR: 0.19, // slightly generous so stones read big on screen
};

export const TEAM = { PLAYER: 0, AI: 1 };
export const TEAM_NAME = ['YOU', 'AURORA'];
export const TEAM_COLOUR = ['#e8342e', '#ffc21c'];
export const STONES_PER_END = 8;
export const ENDS = 4;
export const FREE_GUARD_STONES = 5; // guards protected for the first 5 stones

let nextStoneId = 1;

export function makeStone(team) {
  return {
    id: nextStoneId++,
    team,
    x: SHEET.hackX,
    y: 0,
    vx: 0,
    vy: 0,
    angle: Math.random() * Math.PI * 2,
    spin: 0,
    live: false, // on the sheet and in play
    moving: false,
    trail: [],
  };
}

export function newMatch(difficulty = 1) {
  return {
    difficulty, // 0 club, 1 championship, 2 world class
    end: 1,
    hammer: TEAM.PLAYER,
    score: [0, 0],
    endScores: [], // per end: [player, ai]
    stones: [],
    thrown: [0, 0],
    turn: TEAM.AI, // hammer throws last, so the other team opens
    phase: 'aim', // aim | charge | sliding | aiThink | endScore | matchEnd | menu
    message: '',
    messageT: 0,
    lastShot: null,
    winner: -1,
    extraEnd: false,
  };
}

export function startEnd(match) {
  match.stones = [];
  match.thrown = [0, 0];
  match.turn = match.hammer === TEAM.PLAYER ? TEAM.AI : TEAM.PLAYER;
  match.phase = match.turn === TEAM.PLAYER ? 'aim' : 'aiThink';
  match.aiTimer = 1.4;
  match.message = `END ${match.end}${match.extraEnd ? ' — EXTRA END' : ''} · ${TEAM_NAME[match.hammer]} HAS HAMMER`;
  match.messageT = 2.6;
}

export function liveStones(match) {
  return match.stones.filter((s) => s.live);
}

export function distToButton(s) {
  return Math.hypot(s.x - SHEET.houseX, s.y);
}

/** Stones counting right now: [team, count] or [-1, 0] for a blank house. */
export function counting(match) {
  const inHouse = liveStones(match)
    .filter((s) => distToButton(s) <= SHEET.houseR + SHEET.stoneR)
    .sort((a, b) => distToButton(a) - distToButton(b));
  if (!inHouse.length) return [-1, 0];
  const team = inHouse[0].team;
  let count = 0;
  for (const s of inHouse) {
    if (s.team !== team) break;
    count++;
  }
  return [team, count];
}

/** Score the finished end, update hammer, return [scoringTeam, points]. */
export function scoreEnd(match) {
  const [team, points] = counting(match);
  const row = [0, 0];
  if (team >= 0) {
    row[team] = points;
    match.score[team] += points;
    // The team that did not score takes the hammer next end.
    match.hammer = team === TEAM.PLAYER ? TEAM.AI : TEAM.PLAYER;
  }
  match.endScores.push(row);
  return [team, points];
}

export function matchDecided(match) {
  if (match.end < ENDS) return false;
  if (match.score[0] === match.score[1]) return false; // extra end
  return true;
}
