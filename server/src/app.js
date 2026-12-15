import express from 'express';
import cors from 'cors';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './adapters/ImageStorage.js';
import { AppError } from './shared/errors.js';
import { createRoutes } from './routes.js';

/** Builds the Express app. `modules` is null when no database is configured: only /api/health answers then. */
export function createApp(modules) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: env.clientOrigins }));
  app.use(express.json());

  // Process liveness only; this does not check the database or external services.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  if (modules) {
    if (!env.cloudinaryUrl) app.use('/uploads', express.static(UPLOAD_DIR, { fallthrough: false }));
    app.use('/api', createRoutes(modules));
  }

  app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
  app.use((error, _req, res, _next) => {
    if (error instanceof AppError) {
      return res.status(error.status).json({ message: error.message, code: error.code, fields: error.fields });
    }
    if (error.status === 400 || error.type === 'entity.parse.failed') {
      return res.status(400).json({ message: 'Invalid request body' });
    }
    console.error(error);
    return res.status(500).json({ message: 'Something went wrong. Your data was not changed. Try again.' });
  });
  return app;
}
