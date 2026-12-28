import { createServer } from 'node:http';
import { resolve } from 'node:path';
import express from 'express';
import { createApp } from './api.ts';
import { openStore } from './store.ts';

// Keep the working file outside the deployment directory on Linux App Service.
const onAzure = Boolean(process.env.WEBSITE_SITE_NAME);
const host = onAzure ? '0.0.0.0' : '127.0.0.1';
const file = resolve(
  process.env.DATA_FILE ||
    (onAzure ? '/home/data/participations.json' : 'data/participations.json'),
);
const app = createApp(await openStore(file));
const server = createServer(app);

if (process.argv.includes('--dev')) {
  const { createServer: createViteServer } = await import('vite');
  const vite = await createViteServer({
    server: { middlewareMode: true, ws: { server } },
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static('dist'));
}

const port = Number(process.env.PORT || 3000);
server.listen(port, host, () => console.log('Dashboard listening on ' + host + ':' + port));
