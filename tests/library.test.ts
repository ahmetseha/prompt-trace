import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { transformParsedData } from '../src/lib/adapters/runner';
import { findRepeats } from '../src/lib/analysis/outcomes';
import { inferPacks } from '../src/lib/analysis/packs';

const sample = {
  projectPath: '/one/app', projectName: 'app', sessionId: 'one',
  timestamp: 1000, promptText: 'Write tests covering errors in the login form',
};

test('project paths, stable prompt IDs, model counts and later repeats', () => {
  const other = { ...sample, sessionId: 'two', timestamp: 2000 };
  const data = transformParsedData([
    { ...sample, model: 'example' }, { ...sample, model: 'example', timestamp: 1200 },
    other, { ...other, sessionId: 'three', projectPath: '/two/app', timestamp: 3000 },
  ], 'src-codex-cli');
  assert.equal(new Set(data.projects.map(p => p.id)).size, 2);
  assert.equal(JSON.parse(data.sessions[0].modelSummaryJson!).example, 2);
  assert.equal(data.prompts[2].id, transformParsedData([other], 'src-codex-cli').prompts[0].id);
  const repeats = findRepeats(data.prompts);
  assert.deepEqual(repeats, new Set(data.prompts.slice(0, 2).map(p => p.id)));
});

test('workflow confidence uses scores in the range 0 to 100', () => {
  const data = transformParsedData(['a', 'b'].flatMap(sessionId => [
    { ...sample, sessionId, promptText: 'Debug the login form' },
    { ...sample, sessionId, promptText: 'Fix the broken login form', timestamp: 2000 },
  ]), 'src-cursor');
  for (const p of data.prompts) p.successScore = 50;
  assert.equal(inferPacks(data.sessions, data.prompts)[0].score, 45);
});

test('isolated API scans, skips unchanged data, rolls back failed writes and clears derived rows', async t => {
  const original = process.cwd();
  const root = mkdtempSync(join(tmpdir(), 'prompttrace-test-'));
  process.chdir(root);
  t.after(() => process.chdir(original));
  const { startServer } = await import('../server/index');
  const { db } = await import('../src/lib/db');
  const server = await startServer(0);
  t.after(() => { server.close(); db.$client.close(); });
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const url = 'http://127.0.0.1:' + address.port + '/api/';
  const get = async (route: string) => {
    const res = await fetch(url + route);
    assert.equal(res.status, 200);
    return res.json() as Promise<any>;
  };
  const scan = (sourceType: string) => fetch(url + 'ingest', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sourceType, basePath: root }),
  });
  const log = join(root, 'rollout-test.jsonl');
  const lines = [
    { type: 'session_meta', payload: { id: 'one', cwd: root } },
    { type: 'response_item', payload: { role: 'user', content: [{ type: 'input_text', text: sample.promptText }] } },
    { type: 'event_msg', payload: { type: 'user_message', message: sample.promptText } },
    { type: 'event_msg', payload: { type: 'agent_message', message: 'First' } },
    { type: 'event_msg', payload: { type: 'agent_message', message: 'Final' } },
  ];
  const save = () => writeFileSync(log, lines.map((line, i) =>
    JSON.stringify({ ...line, timestamp: new Date(1000 * (i + 1)) })).join('\n'));
  save();
  assert.equal((await scan('codex-cli')).status, 200);
  assert.equal((await (await scan('codex-cli')).json() as any).unchanged, true);
  const list = await get('prompts');
  assert.equal(list.total, 1);
  assert.equal(list.prompts[0].responsePreview, 'Final');
  const route = 'prompts/' + list.prompts[0].id;
  const { analysis } = await get(route + '/analysis');
  assert.ok(analysis.scores.optimization.score > 0);
  assert.equal(Object.keys(analysis.scores).length, 6);
  db.$client.exec("CREATE TRIGGER fail BEFORE INSERT ON prompts BEGIN SELECT RAISE(ABORT, 'test failure'); END");
  lines.push(lines[2]);
  save();
  assert.equal((await scan('codex-cli')).status, 500);
  assert.equal((await get('prompts')).total, 1);
  db.$client.exec('DROP TRIGGER fail');
  assert.equal((await scan('codex-cli')).status, 200);
  assert.equal((await get('templates')).templates.length, 1);
  mkdirSync(join(root, 'project'));
  writeFileSync(join(root, 'project', 'session.jsonl'), [
    { type: 'user', timestamp: 1000, message: { content: 'Fix the issue with sign in' } },
    { type: 'assistant', message: { content: ['Read', 'Edit'].map(name =>
      ({ type: 'tool_use', name, input: { file_path: name + '.ts' } })) } },
  ].map(row => JSON.stringify(row)).join('\n'));
  assert.equal((await scan('claude-code')).status, 200);
  const claude = (await get('prompts?source=src-claude-code')).prompts[0];
  assert.equal(claude.fileChangeCount, 1);
  assert.equal((await get('prompts/' + claude.id + '/outcomes')).outcomes.fileChangeCount, 1);
  assert.equal((await fetch(url + 'data', { method: 'DELETE' })).status, 200);
  assert.equal((await get('stats')).totalPrompts, 0);
  assert.deepEqual((await get('templates')).templates, []);
  assert.deepEqual(db.$client.pragma('foreign_key_check'), []);
});
