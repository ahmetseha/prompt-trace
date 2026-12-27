import { createHash } from 'node:crypto';
import { eq, inArray, sql } from 'drizzle-orm';
import { db } from '@/lib/db';
import * as schema from '@/lib/db/schema';
import { extractTemplates } from '@/lib/templates/extract';
import { inferPacks } from '@/lib/analysis/packs';
import { inferStandards } from '@/lib/analysis/standards';
import type { Prompt, Session } from '@/lib/types';
import { getAdapter } from './index';
import { parseSource, transformParsedData, type IngestResult } from './runner';

function refreshLibrary() {
  const prompts = db.select().from(schema.prompts).all() as Prompt[];
  const sessions = db.select().from(schema.sessions).all() as Session[];
  const now = Date.now();
  const identity = () => ({ id: crypto.randomUUID(), createdAt: now, updatedAt: now });
  const templates = extractTemplates(prompts).map(({ sourcePromptIds, ...template }) => ({
    ...identity(), ...template, sourcePromptIdsJson: JSON.stringify(sourcePromptIds),
  }));
  db.delete(schema.templateCandidates).run();
  db.delete(schema.promptPacks).run();
  db.delete(schema.standards).run();
  for (const template of templates) db.insert(schema.templateCandidates).values(template).run();
  for (const { steps, ...pack } of inferPacks(sessions, prompts)) {
    db.insert(schema.promptPacks).values({ ...identity(), ...pack, stepsJson: JSON.stringify(steps) }).run();
  }
  for (const { examples, notes, ...standard } of inferStandards(prompts, templates)) {
    db.insert(schema.standards).values({
      ...identity(), ...standard, examplesJson: JSON.stringify(examples), notesJson: JSON.stringify(notes),
    }).run();
  }
}

export function clearLibrary() {
  db.transaction(tx => {
    for (const table of [
      schema.promptAnalysis, schema.promptOutcomes, schema.promptFiles, schema.promptTags,
      schema.templateCandidates, schema.promptPacks, schema.standards, schema.prompts,
      schema.sessions, schema.projects, schema.sources,
    ]) tx.delete(table).run();
  });
}

export async function ingestSources(types: string[], force = false, basePath?: string) {
  const results: IngestResult[] = [];
  const changes: ReturnType<typeof transformParsedData>[] = [];
  for (const type of types) {
    const adapter = getAdapter(type);
    if (!adapter) throw new Error('Unknown adapter: ' + type);
    const sourceId = 'src-' + type;
    const result: IngestResult = { sourceId, promptsIngested: 0, projectsFound: 0, sessionsCreated: 0, errors: [] };
    results.push(result);
    try {
      const parsed = await parseSource(type, basePath);
      if (!parsed.length) continue;
      const fingerprint = createHash('sha256').update('2.1.0-coach1').update(JSON.stringify(parsed)).digest('hex');
      const metadataJson = JSON.stringify({ fingerprint });
      const old = db.select().from(schema.sources).where(eq(schema.sources.id, sourceId)).get();
      if (!force && old?.metadataJson === metadataJson) {
        result.unchanged = true;
        continue;
      }
      const data = transformParsedData(parsed, sourceId);
      Object.assign(data.source, { name: adapter.name, type: adapter.type, metadataJson });
      changes.push(data);
      result.promptsIngested = data.prompts.length;
      result.projectsFound = data.projects.length;
      result.sessionsCreated = data.sessions.length;
    } catch (error) {
      result.errors.push(adapter.name + ': ' + (error instanceof Error ? error.message : 'Scan failed'));
    }
  }

  db.transaction(tx => {
    for (const result of results) {
      if (result.unchanged) tx.update(schema.sources).set({ lastScannedAt: Date.now() })
        .where(eq(schema.sources.id, result.sourceId)).run();
    }
    for (const data of changes) {
      const sourceId = data.source.id;
      const oldIds = tx.select({ id: schema.prompts.id }).from(schema.prompts)
        .where(eq(schema.prompts.sourceId, sourceId));
      for (const table of [schema.promptAnalysis, schema.promptOutcomes, schema.promptFiles, schema.promptTags]) {
        tx.delete(table).where(inArray(table.promptId, oldIds)).run();
      }
      tx.delete(schema.prompts).where(eq(schema.prompts.sourceId, sourceId)).run();
      tx.delete(schema.sessions).where(eq(schema.sessions.sourceId, sourceId)).run();
      tx.delete(schema.sources).where(eq(schema.sources.id, sourceId)).run();
      tx.insert(schema.sources).values(data.source).run();
      for (const project of data.projects) tx.insert(schema.projects).values(project).onConflictDoNothing().run();
      for (const session of data.sessions) tx.insert(schema.sessions).values(session).run();
      for (const prompt of data.prompts) tx.insert(schema.prompts).values(prompt).run();
      for (const file of data.promptFiles) tx.insert(schema.promptFiles).values(file).run();
      for (const tag of data.promptTags) tx.insert(schema.promptTags).values(tag).run();
    }
    if (changes.length) {
      tx.run(sql`DELETE FROM projects WHERE NOT EXISTS (SELECT 1 FROM prompts WHERE project_id = projects.id)
        AND NOT EXISTS (SELECT 1 FROM sessions WHERE project_id = projects.id)`);
      tx.run(sql`UPDATE projects SET
        first_seen_at = (SELECT MIN(timestamp) FROM prompts WHERE project_id = projects.id),
        last_seen_at = (SELECT MAX(timestamp) FROM prompts WHERE project_id = projects.id)`);
      refreshLibrary();
    }
  });
  return results;
}

export async function ingestSource(type: string, basePath?: string) {
  return (await ingestSources([type], false, basePath))[0];
}
