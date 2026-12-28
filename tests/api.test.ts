import { once } from 'node:events';
import assert from 'node:assert/strict';
import test from 'node:test';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { mkdtemp, rm } from 'node:fs/promises';
import { createApp } from '../server/api.ts';
import { openStore } from '../server/store.ts';

test('the participation API validates JSON and returns the committed calculations', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'api-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const server = createApp(await openStore(join(dir, 'rows.json'))).listen(0, '127.0.0.1');
  t.after(() => {
    server.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const path = 'http://127.0.0.1:' + address.port + '/api/participations';
  const patch = (body: string, id = 'P-101', type = 'application/json') =>
    fetch(path + '/' + id, {
      method: 'PATCH',
      headers: { 'Content-Type': type },
      body,
    });

  const initial = await (await fetch(path)).json();
  assert.equal(initial.length, 4);
  assert.equal(initial[0].remainingBalance, 60000);
  assert.equal(initial[0].ultimateLenderAmount, 10000);
  assert.equal(initial[1].ultimateLenderAmount, null);

  for (const [body, reason] of [
    ['{', /JSON/],
    ['{"participationAmount":"abc"}', /number/],
    ['{"participationAmount":100001}', /facility limit/],
    ['{"participationAmount":-0.01}', /non-negative/],
    ['{"allocationPercentage":101}', /0 to 100/],
    ['{"facilityLimit":10}', /Only/],
  ] as const) {
    const response = await patch(body);
    assert.equal(response.status, 400);
    assert.match((await response.json()).error, reason);
  }
  assert.equal((await patch('{}', 'missing')).status, 404);
  assert.equal((await patch('{}', 'P-101', 'text/plain')).status, 415);
  assert.equal((await patch(JSON.stringify({ ultimateLender: 'x'.repeat(17000) }))).status, 413);
  assert.deepEqual(await (await fetch(path)).json(), initial);

  const updated = await patch('{"participationAmount":100.04}');
  assert.equal(updated.status, 200);
  assert.equal((await updated.json()).ultimateLenderAmount, 25.01);
  const cleared = await (await patch('{"ultimateLender":" "}')).json();
  assert.equal(cleared.ultimateLender, null);
  assert.equal(cleared.allocationPercentage, null);
  assert.equal(cleared.ultimateLenderAmount, null);
  assert.deepEqual((await (await fetch(path)).json())[0], cleared);
});
