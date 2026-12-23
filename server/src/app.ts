import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { config } from './config/env.js';
import { apiLimiter } from './middleware/rateLimits.js';
import { adminRouter } from './routes/admin.js';
import { crmRouter } from './routes/crm.js';
import { customerRouter } from './routes/customer.js';
import { reservationsRouter } from './routes/reservations.js';
import { errorHandler } from './utils/errors.js';
import { getStore } from './store/index.js';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');

  if (config.isProduction) {
    app.set('trust proxy', 1);
  }

  app.use(
    helmet({
      contentSecurityPolicy: config.isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              baseUri: ["'self'"],
              fontSrc: ["'self'"],
              formAction: ["'self'"],
              frameAncestors: ["'none'"],
              imgSrc: ["'self'", 'data:'],
              objectSrc: ["'none'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'"],
              connectSrc: ["'self'"],
              upgradeInsecureRequests: null,
            },
          }
        : false,
      crossOriginEmbedderPolicy: false,
    }),
  );

  app.use(
    cors({
      origin: config.clientOrigin,
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
    }),
  );
  // The public routes stay effectively tiny; the larger limit only allows a
  // small resized profile photo on authenticated account updates.
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', apiLimiter);

  app.get('/api/health', (_req, res) => {
    res.json({
      success: true,
      data: {
        status: 'ok',
        database: getStore().mode,
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use('/api/reservations', reservationsRouter);
  app.use('/api/admin/crm', crmRouter);
  app.use('/api/admin', adminRouter);
  app.use('/api/customer', customerRouter);

  app.use('/api', (_req, res) => {
    res.status(404).json({
      success: false,
      message: 'API route not found.',
      code: 'not_found',
    });
  });

  if (config.isProduction && fs.existsSync(config.clientDistPath)) {
    app.use(
      express.static(config.clientDistPath, {
        index: false,
        maxAge: '1y',
        immutable: true,
        setHeaders(res, filePath) {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(config.clientDistPath, 'index.html'));
    });
  }

  app.use(errorHandler);

  return app;
}
