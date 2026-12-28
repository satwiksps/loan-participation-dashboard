import assert from 'node:assert/strict';
import test from 'node:test';
import seed from '../data/seed.json' with { type: 'json' };
import { calculate, totals } from '../shared/participation.ts';

test('the example portfolio reconciles and filtered totals use only supplied rows', () => {
  const rows = seed.map(calculate);
  assert.deepEqual(totals(rows), {
    facilityLimit: 315000,
    participationAmount: 135000,
    remainingBalance: 180000,
    ultimateLenderAmount: 40000,
  });
  assert.equal(
    totals(rows.filter((row) => row.lender === 'Bank North')).participationAmount,
    100000,
  );
  assert.equal(totals([]).participationAmount, 0);
  assert.equal(rows[1]!.ultimateLenderAmount, null);
});

test('round each allocation half up to cents before summing', () => {
  const row = calculate({
    ...seed[0]!,
    facilityLimit: 0.3,
    participationAmount: 0.1,
    allocationPercentage: 5,
  });
  assert.equal(row.remainingBalance, 0.2);
  assert.equal(row.ultimateLenderAmount, 0.01);
  assert.equal(totals([row, row, row]).participationAmount, 0.3);
  assert.equal(totals([row, row, row]).ultimateLenderAmount, 0.03);
});
