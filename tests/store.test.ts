import { mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/store.ts';

async function fixture(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), 'loans-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  return join(dir, 'rows.json');
}

test('overlapping writes to the same and different records survive a restart', async (t) => {
  const file = await fixture(t);
  const store = await openStore(file);
  await Promise.all([
    store.patch('P-101', { participationAmount: 123.45 }),
    store.patch('P-102', { participationAmount: 100 }),
    store.patch('P-101', { ultimateLender: null }),
  ]);
  const rows = (await openStore(file)).list();
  assert.equal(rows[0]!.participationAmount, 123.45);
  assert.equal(rows[0]!.allocationPercentage, null);
  assert.equal(rows[1]!.participationAmount, 100);
  const stored = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(stored[0].allocationPercentage, null);
  assert.equal('ultimateLenderAmount' in stored[0], false);
});

test('failed writes leave the last committed snapshot available and the queue recovers', async (t) => {
  const file = await fixture(t);
  const store = await openStore(file);
  const before = store.list();
  const dir = join(file, '..');
  await rename(dir, dir + '-moved');
  try {
    await assert.rejects(store.patch('P-101', { participationAmount: 99 }));
    assert.deepEqual(store.list(), before);
  } finally {
    await rename(dir + '-moved', dir);
  }
  await store.patch('P-101', { participationAmount: 98 });
  assert.equal(store.list()[0]!.participationAmount, 98);
});

test('do not overwrite damaged data with samples', async (t) => {
  const file = await fixture(t);
  for (const contents of ['[', '{}', '[{}]']) {
    await writeFile(file, contents);
    await assert.rejects(openStore(file));
    assert.equal(await readFile(file, 'utf8'), contents);
  }
});
