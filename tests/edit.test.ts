import assert from 'node:assert/strict';
import test from 'node:test';
import seed from '../data/seed.json' with { type: 'json' };
import { applyEdit, InvalidEdit } from '../shared/edit.ts';
import { calculate } from '../shared/participation.ts';

const atlas = seed[0]!;
const beacon = seed[1]!;

test('reject invalid or read-only edits without mutating the original', () => {
  const original = { ...atlas };
  for (const patch of [
    null,
    [],
    {},
    { id: 'new' },
    { remainingBalance: 4 },
    { ultimateLender: 42 },
    ...[-1, 100001, NaN, Infinity, '', '10', null, true, 0.001].map((participationAmount) => ({
      participationAmount,
    })),
    ...[-1, 100.01, NaN, '20', false, null].map((allocationPercentage) => ({
      participationAmount: 1,
      allocationPercentage,
    })),
  ])
    assert.throws(() => applyEdit(atlas, patch), InvalidEdit);
  assert.deepEqual(atlas, original);
});

test('allow both endpoints and multi-field edits', () => {
  for (const percent of [0, 25.125, 100]) {
    const updated = applyEdit(beacon, {
      participationAmount: beacon.facilityLimit,
      ultimateLender: ' Fund A ',
      allocationPercentage: percent,
    });
    assert.equal(updated.ultimateLender, 'Fund A');
    assert.equal(updated.allocationPercentage, percent);
    assert.equal(calculate(updated).remainingBalance, 0);
  }
  assert.equal(applyEdit(atlas, { participationAmount: 0 }).participationAmount, 0);
});

test('clearing the lender discards the allocation, including a stale value in the same edit', () => {
  for (const ultimateLender of [null, '', '   ']) {
    const row = calculate(applyEdit(atlas, { ultimateLender, allocationPercentage: 25 }));
    assert.equal(row.ultimateLender, null);
    assert.equal(row.allocationPercentage, null);
    assert.equal(row.ultimateLenderAmount, null);
  }
  assert.throws(() => applyEdit(beacon, { allocationPercentage: 0 }), InvalidEdit);
  const named = applyEdit(beacon, { ultimateLender: 'Fund C' });
  assert.equal(named.allocationPercentage, 0);
  assert.equal(calculate(named).ultimateLenderAmount, 0);
  assert.equal(applyEdit(atlas, { ultimateLender: 'Fund C' }).allocationPercentage, 25);
});
