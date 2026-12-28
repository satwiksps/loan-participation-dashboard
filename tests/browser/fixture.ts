import { test as base } from '@playwright/test';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import express from 'express';
import { createApp } from '../../server/api.ts';
import { openStore } from '../../server/store.ts';

// Each test owns an isolated file and port, even when workers run in parallel.
export const test = base.extend({
  baseURL: async ({}, use) => {
    const dir = await mkdtemp(join(tmpdir(), 'participations-'));
    const app = createApp(await openStore(join(dir, 'rows.json')));
    app.use(express.static('dist'));
    const server = app.listen(0, '127.0.0.1');
    try {
      await once(server, 'listening');
      const address = server.address();
      if (!address || typeof address === 'string') throw new Error('Could not start test server');
      await use('http://127.0.0.1:' + address.port);
    } finally {
      server.close();
      await rm(dir, { recursive: true, force: true });
    }
  },
});
export { expect } from '@playwright/test';
