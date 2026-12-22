import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { authRoutes, userRoutes, sessionMiddleware } from './auth.js';
import { webRoutes } from './web.js';
import cors from 'cors';
import { env } from './config/env.js';
import { UPLOAD_DIR } from './adapters/ImageStorage.js';
import { AppError } from './shared/errors.js';
import { createRoutes } from './routes.js';

/** Builds the Express app. `modules` is null when no database is configured: only /api/health answers then. */
export function createApp(modules, { authRateLimitEnabled = true } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Vercel overwrites X-Forwarded-For at its trusted edge. Never trust arbitrary proxies locally.
  if (process.env.VERCEL === '1') app.set('trust proxy', 1);
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: env.clientOrigins, credentials: true }));
  app.use(express.json({ limit: '3mb' }));
  app.use(cookieParser());
  app.use('/api', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (
      !['GET', 'HEAD', 'OPTIONS'].includes(req.method) &&
      req.headers.origin &&
      !env.clientOrigins.includes(req.headers.origin)
    )
      return res.status(403).json({ message: 'Origin not allowed.' });
    next();
  });

  // Process liveness only; this does not check the database or external services.
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));

  if (modules) {
    if (!env.cloudinaryUrl) app.use('/uploads', express.static(UPLOAD_DIR, { fallthrough: false }));
    app.use('/api', sessionMiddleware(modules.db, modules.sessionSecret, modules.tokenService));
    app.use(
      '/api/auth',
      authRoutes(modules.db, modules.sessionSecret, {
        tokenService: modules.tokenService,
        googleClient: modules.googleClient,
        rateLimitEnabled: process.env.NODE_ENV !== 'test' || authRateLimitEnabled,
      }),
    );
    app.use('/api/users', userRoutes(modules.db));
    app.use('/api/web', webRoutes(modules));
    app.use('/api', createRoutes(modules));
  }

  app.use((_req, res) => res.status(404).json({ message: 'Route not found' }));
  app.use((error, _req, res, _next) => {
    if (Number.isInteger(error.status) && error.status >= 400 && error.status < 500 && !(error instanceof AppError))
      return res.status(error.status).json({ message: error.message });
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
