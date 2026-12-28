import express, { type ErrorRequestHandler } from 'express';
import { InvalidEdit } from '../shared/edit.ts';
import type { Store } from './store.ts';

export function createApp(store: Store) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/participations', (_req, res) => {
    res.json(store.list());
  });

  app.patch('/api/participations/:id', express.json({ limit: '16kb' }), async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Send changes as application/json.' });
      return;
    }
    const row = await store.patch(req.params.id, req.body);
    if (!row) {
      res.status(404).json({ error: 'Participation not found.' });
      return;
    }
    res.json(row);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Unknown API route.' });
  });
  const handleError: ErrorRequestHandler = (err, _req, res, _next) => {
    if (err instanceof InvalidEdit) {
      res.status(400).json({ error: err.message });
    } else if (err.type === 'entity.too.large') {
      res.status(413).json({ error: 'Edit exceeds the 16 KB limit.' });
    } else if (err.status >= 400 && err.status < 500) {
      res.status(err.status).json({ error: 'Invalid request. Send a JSON object.' });
    } else {
      console.error(err);
      res.status(500).json({ error: 'Unable to save changes. Please try again.' });
    }
  };
  app.use('/api', handleError);
  return app;
}
