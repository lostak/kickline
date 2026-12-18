import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parkRank } from '../src/rank.js';

const row = (name, value, you = false) => ({ name, value, you });

test('top of the board', () => {
  assert.deepEqual(parkRank([row('You', 9000, true), row('Al', 5000)]), { rank: 1, text: '1st of 2 on the park board' });
});

test('mid-board: rank, ordinal and exactly how many points pass the skater above', () => {
  const rows = [row('Al', 12000), row('Bo', 8000), row('You', 7500, true), row('Cy', 3000)];
  assert.deepEqual(parkRank(rows), { rank: 3, text: '3rd of 4 on the park board · 501 to pass Bo' });
  const many = Array.from({ length: 10 }, (_, i) => row('S' + i, 20000 - i * 1000, i === 1));
  assert.equal(parkRank(many).text, '2nd of 10 on the park board · 1,001 to pass S0');
  const eleventh = [...Array.from({ length: 10 }, (_, i) => row('S' + i, 30000 - i * 100)), row('You', 100, true)];
  assert.equal(parkRank(eleventh).text.slice(0, 18), '11th of 11 on the ');
});

test('ordinals 1st 2nd 3rd 4th', () => {
  const mk = (pos) => Array.from({ length: 5 }, (_, i) => row('S' + i, 5000 - i, i === pos - 1));
  assert.deepEqual([1, 2, 3, 4].map((p) => parkRank(mk(p)).text.split(' ')[0]), ['1st', '2nd', '3rd', '4th']);
});

test('off a full top 10: points needed to get on it', () => {
  const rows = Array.from({ length: 10 }, (_, i) => row('S' + i, 10000 - i * 500)); // 10th = 5,500
  assert.deepEqual(parkRank(rows, 4200), { rank: 0, text: '1,301 off the top 10 here' });
});

test('nothing to say: empty board, alone on it, guest board not full, no line yet', () => {
  assert.equal(parkRank([]), null);
  assert.equal(parkRank(null), null);
  assert.equal(parkRank([row('You', 9000, true)]), null);
  assert.equal(parkRank([row('Al', 9000), row('Bo', 100)], 4000), null);
  assert.equal(parkRank(Array.from({ length: 10 }, (_, i) => row('S' + i, 10000 - i)), 0), null);
});
