// Run after npm run build with CHROME_PATH set to a Chromium executable.
import express from 'express';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import assert from 'node:assert/strict';

async function checkFlow() {
  const wait = async selector => {
    for (let i = 0; i < 100; i++) {
      const element = document.querySelector(selector);
      if (element) return element;
      await new Promise(resolve => setTimeout(resolve, 30));
    }
    throw Error(selector);
  };
  try {
    const favorite = await wait('article button[aria-label="Favorite"]');
    favorite.click();
    await wait('article [aria-pressed="true"]');
    (await wait('article a[href="/dashboard/optimizer"]')).click();
    const draft = await wait('#draft');
    if (!draft.value.includes('Beklenen:')) throw Error('Turkish draft missing');
    const savedPattern = draft.value;
    for (const field of document.querySelectorAll('main input')) {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(field,'sample');
      field.dispatchEvent(new Event('input',{bubbles:true}));
    }
    const copy = [...document.querySelectorAll('main button')].find(b=>b.textContent==='Copy');
    let copied;
    Object.defineProperty(navigator,'clipboard',{value:{writeText:value=>{copied=value}}});
    copy.click();
    if (!copied?.includes('Beklenen: sample')) throw Error('copy');
    [...document.querySelectorAll('main button')].find(b=>b.textContent==='Save as template').click();
    (await wait('main a[href="/dashboard/templates"]')).click();
    (await wait('article a[href="/dashboard/optimizer"]')).click();
    if ((await wait('#draft')).value !== savedPattern) throw Error('template');
    (await wait('aside a[href="/dashboard"]')).click();
    (await wait('main a[href*="quality=favorites"]')).click();
    await wait('main article [aria-pressed="true"]');
    document.body.dataset.test='passed';
  } catch (e) { document.body.dataset.test=String(e); }
}

const app = express();
app.get('/api/stats',(_,res)=>res.json({totalPrompts:1,totalSessions:1,totalProjects:1,promptsByDay:[]}));
app.get('/api/prompts',(_,res)=>res.json({prompts:[{id:'sample',promptText:'Giriş ekranındaki hatayı düzelt',qualityScore:35,timestamp:Date.now()}]}));
app.use('/api',(_,res)=>res.json([]));
app.get('/dashboard',(_,res)=>res.send(readFileSync('dist/index.html','utf8').replace('</body>','<script>('+checkFlow+')()</script></body>')));
app.use(express.static('dist'));
const server = app.listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const profile = mkdtempSync(join(tmpdir(),'prompttrace-test-'));
try {
  const {stdout} = await promisify(execFile)(process.env.CHROME_PATH ?? 'google-chrome',
    ['--headless','--disable-background-networking','--no-first-run','--user-data-dir='+profile,
      '--virtual-time-budget=9000','--dump-dom','http://127.0.0.1:'+server.address().port+'/dashboard'],
    {windowsHide:true,timeout:30000,maxBuffer:2e6});
  assert.equal(stdout.match(/data-test="([^"]+)"/)?.[1],'passed');
  console.log('Dashboard flow passed');
} finally {
  server.close();
  rmSync(profile,{recursive:true,force:true,maxRetries:3});
}
