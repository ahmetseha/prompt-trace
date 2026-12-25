import { isScanning } from './ingest';
import { clearLibrary } from '../../src/lib/adapters/ingest';
import { Router } from 'express';
import { db } from '../../src/lib/db';
import * as schema from '../../src/lib/db/schema';
import { sql } from 'drizzle-orm';
import fs from 'fs';
import path from 'path';

export const dataRouter = Router();

dataRouter.get('/', async (req, res) => {
  try {
    const dbPath = path.join(process.cwd(), 'data', 'prompttrace.db');
    let dbSize = 0;
    try {
      const stat = fs.statSync(dbPath);
      dbSize = stat.size;
    } catch {
      // DB file may not exist yet
    }

    const promptCount =
      db.select({ count: sql<number>`count(*)` }).from(schema.prompts).get()
        ?.count ?? 0;
    const sessionCount =
      db.select({ count: sql<number>`count(*)` }).from(schema.sessions).get()
        ?.count ?? 0;
    const projectCount =
      db.select({ count: sql<number>`count(*)` }).from(schema.projects).get()
        ?.count ?? 0;
    const sourceCount =
      db.select({ count: sql<number>`count(*)` }).from(schema.sources).get()
        ?.count ?? 0;

    res.json({
      dbPath,
      dbSize,
      dbSizeFormatted:
        dbSize > 1024 * 1024
          ? `${(dbSize / (1024 * 1024)).toFixed(1)} MB`
          : `${(dbSize / 1024).toFixed(1)} KB`,
      counts: {
        prompts: promptCount,
        sessions: sessionCount,
        projects: projectCount,
        sources: sourceCount,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Failed to get data info: ${message}` });
  }
});

dataRouter.delete('/', async (req, res) => {
  try {
    if (isScanning()) return res.status(409).json({ error: 'Wait for the scan to finish' });
    clearLibrary();
    res.json({ success: true, message: 'All data cleared' });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    res.status(500).json({ error: `Failed to clear data: ${message}` });
  }
});
