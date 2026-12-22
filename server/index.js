// Vercel Express zero-config entry point. No listener or persistent local disk.
import express from 'express';
import { initializeVercelApp } from './src/deployment/vercel-app.js';

export function createServerlessApp(initialize = initializeVercelApp) {
  const app = express();
  app.disable('x-powered-by');
  let boot;
  app.use(async (req, res, next) => {
    try {
      boot ??= Promise.resolve().then(initialize).catch(error => {
        boot = undefined; // a transient DB failure must not poison the warm instance
        throw error;
      });
      const handler = await boot;
      return handler(req, res, next);
    } catch {
      // Never return connection strings, provider credentials or stack traces.
      console.error('ImpactHub serverless initialization failed; check deployment configuration and database connectivity.');
      res.set('Cache-Control', 'no-store');
      return res.status(503).json({ message: 'Service temporarily unavailable.' });
    }
  });
  return app;
}

export default createServerlessApp();
