import { Confirmation } from './modules/transitions';
import { agenda } from './modules/agenda';
import { weekly } from './modules/weekly';
import express, { type ErrorRequestHandler } from 'express';
import { resolve } from 'node:path';
import { ValiError } from 'valibot';
import type { Database } from './db';
import { HttpError } from './http';
import { planning } from './modules/planning';
import { checklist } from './modules/checklist';
import { cycles } from './modules/cycles';
import { execution } from './modules/execution';

export function createApp(
  db: Database,
  config: { url: string; key: string },
  authenticate: (token: string) => Promise<string | undefined>,
): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', (_, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.get('/api/config', (_, res) => res.json(config));
  app.use('/api', (req, res, next) => {
    const token = /^Bearer (\S+)$/i.exec(req.get('authorization') ?? '')?.[1];
    if (!token) return next(new HttpError(401, 'Sign in required'));
    authenticate(token)
      .then((owner) => {
        if (!owner) throw new HttpError(401, 'Invalid session');
        res.locals.owner = owner;
        next();
      })
      .catch(next);
  });
  app.use(express.json({ limit: '32kb' }));
  app.use('/api/goals', planning(db));
  app.use('/api/working-units', checklist(db));
  app.use('/api/cycles', cycles(db));
  app.use('/api/agenda', agenda(db));
  app.use('/api/weeks', weekly(db));
  app.use('/api/focus-sessions', execution(db));
  app.use('/api', (_, res) => res.status(404).json({ message: 'Not found' }));
  app.use(
    '/remotes/planning',
    express.static(resolve(__dirname, '../../planning/dist')),
  );
  app.use(express.static(resolve(__dirname, '../../shell/dist')));

  const errors: ErrorRequestHandler = (error, _, res, _next) => {
    if (error instanceof HttpError) {
      res
        .status(error.status)
        .json({
          message: error.message,
          prompt: error instanceof Confirmation ? error.prompt : undefined,
        });
      return;
    }
    const code = error.cause?.code ?? error.code;
    const constraint = error.cause?.constraint ?? error.constraint;
    if (
      code === '23503' &&
      ['focus_unit_history', 'focus_checklist_history'].includes(constraint)
    )
      res
        .status(409)
        .json({
          message: 'This item has focus history and cannot be deleted.',
        });
    else if (code === '23505')
      res.status(409).json({ message: 'A timer is already active' });
    else if (code === '23503')
      res.status(404).json({ message: 'Goal not found' });
    else if (
      error instanceof ValiError ||
      error.status === 400 ||
      error.status === 413
    )
      res.status(400).json({ message: 'Invalid request' });
    else {
      console.error('Request failed:', code ?? error.name);
      res.status(500).json({ message: 'Request failed' });
    }
  };
  app.use(errors);
  return app;
}
