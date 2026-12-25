import { Router } from 'express';
import { ingestSources, ingestSource } from '../../src/lib/adapters/ingest';
import { discoverSources } from '../../src/lib/adapters/runner';
import { getAdapter } from '../../src/lib/adapters';

export const ingestRouter = Router();
let scanning = false;
export const isScanning = () => scanning;

export async function scanAll(force = false) {
  const sources = (await discoverSources()).filter(s => s.available);
  const results = await ingestSources(sources.map(s => s.adapterId), force);
  const count = results.reduce((sum, r) => sum + r.promptsIngested, 0);
  const message = !sources.length ? 'No supported tools detected' :
    count ? count + ' prompts refreshed' : results.some(r => r.unchanged) ? 'Library up to date' : 'No history found';
  return { message, errors: results.flatMap(r => r.errors), results };
}

ingestRouter.get('/', async (_req, res) => {
  res.json({ sources: await discoverSources(), autoScan: process.env.PROMPTTRACE_AUTO_SCAN !== '0' });
});

ingestRouter.post('/', async (req, res) => {
  const { sourceType, basePath } = req.body ?? {};
  if (typeof sourceType !== 'string' || (sourceType !== 'all' && !getAdapter(sourceType))) {
    return res.status(400).json({ error: 'Invalid source type' });
  }
  if (scanning) return res.status(409).json({ error: 'A scan is already running' });
  scanning = true;
  try {
    const result = sourceType === 'all' ? await scanAll() : await ingestSource(sourceType, basePath);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error instanceof Error ? error.message : 'Scan failed' });
  } finally {
    scanning = false;
  }
});
