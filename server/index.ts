import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import { config } from './config';
import { initSchema, getSettings } from './db';
import { seedDatabase } from './seed';
import { errorHandler, notFoundHandler } from './http';
import { authRouter } from './routes/auth';
import { directoryRouter } from './routes/directory';
import { meRouter } from './routes/me';
import { moduleStateRouter } from './routes/moduleState';
import { guruRouter } from './routes/guru';
import { adminRouter } from './routes/admin';
import { adminSystemRouter } from './routes/adminSystem';

initSchema();
seedDatabase();

const app = express();

app.use(cors({ origin: config.corsOrigin, credentials: false }));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    time: new Date().toISOString(),
    settings: getSettings(),
  });
});

app.use('/api/auth', authRouter);
app.use('/api/me', meRouter);
app.use('/api/directory', directoryRouter);
app.use('/api/module-state', moduleStateRouter);
app.use('/api/guru', guruRouter);
app.use('/api/admin', adminRouter);
app.use('/api/admin', adminSystemRouter);

// Sajikan hasil build frontend (production) bila folder dist tersedia.
const here = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(here, '..', 'dist');

if (fs.existsSync(path.join(distDir, 'index.html'))) {
  app.use(express.static(distDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(distDir, 'index.html'));
  });
  console.log('[api] Menyajikan frontend dari folder dist/');
}

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`[api] E-Modul ESD backend berjalan di http://localhost:${config.port}`);
  console.log('[api] Akun dummy tersedia — lihat halaman login aplikasi.');
});
