/* Ludo rules, shared by the room server (which decides everything) and the page (which draws it).
   A piece's place is one number: -1 in the yard, 0-50 on the shared track counted from its own start,
   51-55 in its home column, 56 home. */
export const HOME = 56;
export const SEATS = ['red', 'green', 'yellow', 'blue']; // clockwise from the bottom left
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const TRACK = (() => {
  const t = [], run = (c, r, dc, dr, n) => { for (let i = 0; i < n; i++) t.push([c + dc * i, r + dr * i]); };
  run(6, 13, 0, -1, 5); run(5, 8, -1, 0, 6); run(0, 7, 0, 0, 1); run(0, 6, 1, 0, 6);
  run(6, 5, 0, -1, 6); run(7, 0, 0, 0, 1); run(8, 0, 0, 1, 6); run(9, 6, 1, 0, 6);
  run(14, 7, 0, 0, 1); run(14, 8, -1, 0, 6); run(8, 9, 0, 1, 6); run(7, 14, 0, 0, 1); run(6, 14, 0, 0, 1);
  return t;
})();
export const HOME_COLUMN = [
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]], [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]], [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
];
export const square = (seat, p) => p < 0 || p > 50 ? -1 : (p + seat * 13) % 52;
export const isSafe = sq => SAFE.has(sq);

/* Which of a seat's pieces may move. Two of the same colour on one square guard it: nobody else can land there. */
export function movable(pieces, seat, die) {
  const out = [];
  pieces[seat].forEach((p, i) => {
    if (p === HOME || (p < 0 && die !== 6)) return;
    const to = p < 0 ? 0 : p + die;
    if (to > HOME) return;
    const sq = square(seat, to);
    if (sq >= 0 && !isSafe(sq)) for (const s in pieces)
      if (+s !== seat && pieces[s].filter(q => square(+s, q) === sq).length > 1) return;
    out.push(i);
  });
  return out;
}

export function newGame(seats, first) {
  const pieces = {};
  for (const s of seats) pieces[s] = [-1, -1, -1, -1];
  return { seats: [...seats].sort((a, b) => a - b), pieces, turn: first ?? seats[0], stage: 'roll', die: 0, sixes: 0, can: [], ranks: [], left: [], over: false };
}

const active = g => g.seats.filter(s => !g.ranks.includes(s) && !g.left.includes(s));
function pass(g) {
  g.stage = 'roll'; g.sixes = 0; g.can = [];
  const a = active(g);
  for (let i = 1; i <= 4; i++) { const s = (g.turn + i) % 4; if (a.includes(s)) { g.turn = s; return; } }
}
function finishIfDone(g) {
  const a = active(g);
  if (a.length > 1) return false;
  g.ranks.push(...a); g.over = true; g.stage = 'over'; g.can = [];
  return true;
}

/* Both return the list of things that happened, for the page to act out in order. */
export function roll(g, die) {
  g.die = die; g.sixes = die === 6 ? g.sixes + 1 : 0;
  const ev = [{ t: 'roll', seat: g.turn, die }];
  if (g.sixes === 3) { ev.push({ t: 'three', seat: g.turn }); pass(g); return ev; }
  g.can = movable(g.pieces, g.turn, die);
  if (!g.can.length) { ev.push({ t: 'stuck', seat: g.turn }); if (die === 6) { g.stage = 'roll'; } else pass(g); return ev; }
  g.stage = 'move';
  const spots = new Set(g.can.map(i => g.pieces[g.turn][i]));
  if (spots.size === 1) ev.push(...move(g, g.can[0]));
  return ev;
}
export function move(g, i) {
  const seat = g.turn, from = g.pieces[seat][i], to = from < 0 ? 0 : from + g.die, ev = [{ t: 'move', seat, i, from, to }];
  g.pieces[seat][i] = to;
  let again = g.die === 6;
  const sq = square(seat, to);
  if (sq >= 0 && !isSafe(sq)) for (const s of g.seats) if (s !== seat) g.pieces[s].forEach((q, j) => {
    if (square(s, q) === sq) { g.pieces[s][j] = -1; again = true; ev.push({ t: 'cut', seat: s, i: j, from: q, by: seat }); }
  });
  if (to === HOME) {
    again = true; ev.push({ t: 'home', seat, i });
    if (g.pieces[seat].every(p => p === HOME)) {
      g.ranks.push(seat); ev.push({ t: 'rank', seat, place: g.ranks.length });
      if (finishIfDone(g)) { ev.push({ t: 'over' }); return ev; }
      again = false;
    }
  }
  if (again) { g.stage = 'roll'; g.can = []; } else pass(g);
  return ev;
}
/* Someone left for good: their pieces come off the board. */
export function leave(g, seat) {
  if (g.over || !g.seats.includes(seat) || g.left.includes(seat)) return [];
  const ranked = g.ranks.includes(seat);
  if (!ranked) { g.left.push(seat); g.pieces[seat] = [-1, -1, -1, -1]; }
  const ev = [{ t: 'left', seat }];
  if (ranked) return ev;
  if (finishIfDone(g)) ev.push({ t: 'over' }); else if (g.turn === seat) pass(g);
  return ev;
}
