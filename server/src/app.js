import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { env } from './config/env.js';
import { authRoutes, userRoutes, sessionMiddleware } from './auth.js';
import { contentRoutes } from './content.js';

export function createApp(db, secret, options = {}) {
  const app = express();
  const origins = new Set(env.clientOrigin.split(',').map(x=>x.trim()).filter(Boolean));
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: (origin,cb)=>cb(null,!origin || origins.has(origin)), credentials:true }));
  app.use('/api', (req,res,next)=>{
    res.set('Cache-Control','no-store');
    if (!['GET','HEAD','OPTIONS'].includes(req.method)) {
      if(req.headers.origin && !origins.has(req.headers.origin)) return res.status(403).json({message:'Origin not allowed.'});
      if(!req.is('application/json')) return res.status(415).json({message:'Expected application/json.'});
    }
    next();
  });
  app.use(express.json({limit:'3mb'}));
  app.use(cookieParser());
  app.get('/api/health', async (_req,res)=>{
    await db.query('SELECT 1');
    res.json({status:'ok',database:db.kind});
  });
  app.use('/api',sessionMiddleware(db,secret));
  app.use('/api/auth',authRoutes(db,secret,options));
  app.use('/api/users',userRoutes(db));
  app.use('/api',contentRoutes(db));
  app.use((_req,res)=>res.status(404).json({message:'Route not found.'}));
  app.use((err,_req,res,_next)=>{
    const status = Number.isInteger(err.status) && err.status>=400 && err.status<500 ? err.status : 500;
    if(status===500) console.error(err);
    res.status(status).json({message:status===500?'Internal server error.':err.type==='entity.parse.failed'?'Invalid JSON body.':err.message});
  });
  return app;
}
