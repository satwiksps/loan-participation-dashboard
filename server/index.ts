import { createServer } from 'node:http';
import { resolve } from 'node:path';
import express from 'express';
import { createApp } from './api.ts';
import { openStore } from './store.ts';

const file = resolve(process.env.DATA_FILE || 'data/participations.json');
const app = createApp(await openStore(file));
const server = createServer(app);

if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, hmr: { server } },
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static('dist'));
}

const port = Number(process.env.PORT || 3000);
server.listen(port, '127.0.0.1', () => console.log('Dashboard at http://127.0.0.1:' + port));
