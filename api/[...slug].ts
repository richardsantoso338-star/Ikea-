import type { NextFunction, Request, Response } from 'express';
import { createApiApp } from '../server/app.ts';

const app = createApiApp();

app.use('/api/*', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[vercel api error]', err.message);
  if (!res.headersSent) {
    res.status(500).json({ error: 'Terjadi kesalahan internal pada server.' });
  }
});

export default app;
