import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACK, HOME, HOME_COLUMN, newGame, roll, move, leave, movable, square } from '../../../../assets/ludo/rules.js';

const game = (pieces, turn = 0) => Object.assign(newGame(Object.keys(pieces).map(Number), turn), { pieces: structuredClone(pieces) });
const yard = [-1, -1, -1, -1];

test('the track is one closed loop of 52 different squares and leads into each home column', () => {
  assert.equal(TRACK.length, 52); assert.equal(new Set(TRACK.map(String)).size, 52);
  const near = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])) === 1;
  TRACK.forEach((s, i) => assert.ok(near(s, TRACK[(i + 1) % 52]), 'gap after ' + i));
  for (let s = 0; s < 4; s++) assert.ok(near(TRACK[square(s, 50)], HOME_COLUMN[s][0]));
});
test('only a six leaves the yard, and it earns another roll', () => {
  let g = game({ 0: yard, 2: yard }); roll(g, 5); assert.equal(g.turn, 2); assert.deepEqual(g.pieces[0], yard);
  g = game({ 0: yard, 2: yard }); roll(g, 6); assert.equal(g.pieces[0][0], 0); assert.equal(g.turn, 0); assert.equal(g.stage, 'roll');
});
test('the third six in a row is lost', () => {
  const g = game({ 0: [0, 3, -1, -1], 2: yard });
  roll(g, 6); move(g, 0); roll(g, 6); move(g, 0); const before = [...g.pieces[0]];
  assert.ok(roll(g, 6).some(e => e.t === 'three')); assert.deepEqual(g.pieces[0], before); assert.equal(g.turn, 2);
  assert.equal(g.sixes, 0);
});
test('landing on a lone piece sends it back and earns another roll', () => {
  const g = game({ 0: [24, -1, -1, -1], 2: [1, -1, -1, -1] }); // seat 2 square 27
  const ev = roll(g, 3); assert.ok(ev.some(e => e.t === 'cut')); assert.equal(g.pieces[2][0], -1); assert.equal(g.turn, 0);
});
test('stars and start squares are safe', () => {
  const g = game({ 0: [24, -1, -1, -1], 2: [0, -1, -1, -1] }); roll(g, 2);
  assert.equal(g.pieces[2][0], 0); assert.equal(g.pieces[0][0], 26); assert.equal(g.turn, 2);
});
test('a pair cannot be landed on but can be passed', () => {
  const p = { 0: [24, -1, -1, -1], 2: [1, 1, -1, -1] };
  assert.deepEqual(movable(p, 0, 3), []); assert.deepEqual(movable(p, 0, 4), [0]);
});
test('home needs the exact number and earns another roll', () => {
  let g = game({ 0: [54, -1, -1, -1], 2: yard }); roll(g, 3); assert.equal(g.pieces[0][0], 54); assert.equal(g.turn, 2);
  g = game({ 0: [54, -1, -1, -1], 2: yard }); roll(g, 2); assert.equal(g.pieces[0][0], HOME); assert.equal(g.turn, 0);
});
test('two players: the first one home wins and the game ends', () => {
  const g = game({ 0: [HOME, HOME, HOME, 55], 2: yard }); const ev = roll(g, 1);
  assert.ok(g.over); assert.deepEqual(g.ranks, [0, 2]); assert.equal(ev.at(-1).t, 'over');
});
test('four players: play goes on for the other places', () => {
  const g = game({ 0: [HOME, HOME, HOME, 55], 1: yard, 2: yard, 3: yard }); roll(g, 1);
  assert.equal(g.over, false); assert.equal(g.turn, 1); g.turn = 3; roll(g, 2); assert.equal(g.turn, 1);
});
test('leaving hands the turn on, and ends a two-player game', () => {
  let g = game({ 0: yard, 1: yard, 2: yard }); leave(g, 0); assert.equal(g.turn, 1); assert.equal(g.over, false);
  g = game({ 0: yard, 2: yard }); leave(g, 0); assert.ok(g.over); assert.deepEqual(g.ranks, [2]);
});
test('2000 random games always finish with everyone ranked and no illegal position', () => {
  for (let n = 0; n < 2000; n++) {
    const seats = [[0, 2], [0, 1, 2], [0, 1, 2, 3]][n % 3], g = newGame(seats, seats[0]); let k = 0;
    while (!g.over) {
      if (g.stage === 'roll') roll(g, 1 + Math.random() * 6 | 0); else move(g, g.can[Math.random() * g.can.length | 0]);
      assert.ok(++k < 20000); assert.ok(Object.values(g.pieces).flat().every(p => p >= -1 && p <= HOME));
      for (const a of seats) for (const p of g.pieces[a]) { const q = square(a, p); if (q >= 0 && ![0,8,13,21,26,34,39,47].includes(q)) for (const b of seats) assert.ok(a === b || !g.pieces[b].some(x => square(b, x) === q)); }
    }
    assert.deepEqual([...g.ranks].sort(), seats);
  }
});
