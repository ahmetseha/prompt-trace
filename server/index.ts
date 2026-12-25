import express from 'express';
import path from 'path';
import fs from 'fs';
import { statsRouter } from './routes/stats';
import { promptsRouter } from './routes/prompts';
import { sessionsRouter } from './routes/sessions';
import { projectsRouter } from './routes/projects';
import { templatesRouter } from './routes/templates';
import { sourcesRouter } from './routes/sources';
import { searchRouter } from './routes/search';
import { dataRouter } from './routes/data';
import { ingestRouter } from './routes/ingest';
import { analysisRouter } from './routes/analysis';
import { packsRouter } from './routes/packs';
import { standardsRouter } from './routes/standards';
import { overviewRouter } from './routes/overview';

const app = express();
app.use(express.json());
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

// API routes
app.use('/api/stats', statsRouter);
app.use('/api/prompts', promptsRouter);
app.use('/api/sessions', sessionsRouter);
app.use('/api/projects', projectsRouter);
app.use('/api/templates', templatesRouter);
app.use('/api/sources', sourcesRouter);
app.use('/api/search', searchRouter);
app.use('/api/data', dataRouter);
app.use('/api/ingest', ingestRouter);
app.use('/api/prompts', analysisRouter);
app.use('/api/packs', packsRouter);
app.use('/api/standards', standardsRouter);
app.use('/api/overview', overviewRouter);

// Serve static files from Vite build
const distPath = path.resolve(__dirname, '../dist');
app.use(express.static(distPath));

// SPA fallback - serve index.html for all non-API routes
const indexFile = path.join(distPath, 'index.html');
let indexHtml = '';
try { indexHtml = fs.readFileSync(indexFile, 'utf-8'); } catch { /* will retry */ }

app.use((req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  if (!indexHtml) {
    try { indexHtml = fs.readFileSync(indexFile, 'utf-8'); } catch { /* still building */ }
  }
  if (indexHtml) {
    res.setHeader('Content-Type', 'text/html');
    res.send(indexHtml);
  } else {
    res.status(200).send('<html><body style="background:#09090b;color:#a1a1aa;display:flex;align-items:center;justify-content:center;height:100vh;font-family:system-ui">Building dashboard... please refresh.</body></html>');
  }
});

export async function startServer(port: number, findFree = false) {
  for (let candidate = port; candidate <= 65535; candidate++) {
    try {
      const server = app.listen(candidate, '127.0.0.1');
      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.once('listening', resolve);
      });
      return server;
    } catch (error) {
      if (!findFree || (error as NodeJS.ErrnoException).code !== 'EADDRINUSE') throw error;
    }
  }
  throw new Error('No available port');
}

if (require.main === module) {
  const port = Number(process.env.PORT || 3001);
  startServer(port).then(() => console.log('PromptTrace API at http://127.0.0.1:' + port));
}

export { scanAll } from './routes/ingest';
export default app;
