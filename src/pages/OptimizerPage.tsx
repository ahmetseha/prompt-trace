import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Bookmark } from 'lucide-react';
import { fieldPattern, fillFields, reviewPrompt, scoringText, languageOf, type Language } from '@/lib/analysis/coach';
import { calculateOptimizationScore } from '@/lib/analysis/optimization';
import { action, primary, CopyButton, toggleSaved, useCollection } from '@/components/reuse';

const panel = 'min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5 space-y-4';
const input = 'w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3 text-sm leading-relaxed focus:outline-2 focus:outline-indigo-500';
const dimensions = {clarity:'Clarity', specificity:'Specificity', constraints:'Constraints', contextEfficiency:'Context efficiency', ambiguity:'Focus'};

export default function OptimizerPage() {
  const {state} = useLocation();
  const [original,setOriginal] = useState<string>(state?.text ?? '');
  const [language,setLanguage] = useState<Language>('auto');
  const [custom,setCustom] = useState<string|null>(null);
  const [values,setValues] = useState<Record<string,string>>({});
  const {templates} = useCollection();
  const review = useMemo(()=>reviewPrompt(original,language),[original,language]);
  const suggested = state?.template ? original : review.improvedVersion ?? original;
  const draft = custom ?? suggested;
  const fields = [...new Set(draft.match(fieldPattern) ?? [])];
  const output = fillFields(draft,values);
  const ready = !!output.trim() && !output.match(fieldPattern);
  const saved = templates.includes(draft.trim());
  const lang = language === 'auto' ? languageOf(original) : language;
  const score = useMemo(()=>ready ? calculateOptimizationScore(scoringText(output,lang)).score : null,[output,lang,ready]);
  const active = !!original.trim();
  function reset() { setCustom(null); setValues({}); }
  const locked = custom !== null || Object.values(values).some(Boolean);

  return <div className="mx-auto max-w-6xl space-y-5">
    <p className="text-sm text-zinc-400">Local rules check your wording. No AI service receives your draft. Scores are estimates of writing structure.</p>
    <div className="grid gap-5 lg:grid-cols-[3fr_2fr]">
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="original" className="font-semibold">Original prompt</label>
          <select aria-label="Review language" className={action+' bg-zinc-900'} disabled={locked} value={language} onChange={e=>setLanguage(e.target.value as Language)}>
            <option value="auto">Auto {active && '· '+lang.toUpperCase()}</option>
            <option value="tr">Türkçe</option><option value="en">English</option>
          </select>
        </div>
        <textarea id="original" readOnly={locked} rows={8} className={input} placeholder="Paste a prompt or describe your task…" value={original} onChange={e=>setOriginal(e.target.value)}/>
        <div className="flex flex-wrap items-center gap-3 text-sm text-indigo-300">
          {locked ? <button className={action} onClick={()=>{if(confirm('Discard draft edits and filled fields to edit the original?')) reset()}}>Reset draft to edit original</button> :
          <><Link to="/dashboard/prompts">Choose from library</Link>
          {!active && <button onClick={()=>setOriginal(language==='en'?'Fix the login bug':'Giriş ekranındaki hatayı düzelt')}>Try an example</button>}</>}
        </div>
      </section>
      <section className={panel}>
        <h2 className="flex justify-between font-semibold">Writing score <span className="text-indigo-300">{active ? review.scores.optimization.score+'/100' : '—'}</span></h2>
        {Object.entries(dimensions).map(([key,label])=>{
          const value = review.scores[key as keyof typeof dimensions].score;
          return <div key={key} className="grid grid-cols-[9rem_1fr_2rem] items-center gap-2 text-xs text-zinc-300">
            {label}<div className="rounded bg-zinc-800"><div className="h-1.5 rounded bg-indigo-400" style={{width:(active?value:0)+'%'}}/></div><span className="text-right">{active?value:'—'}</span>
          </div>;
        })}
        {active && <ul className="list-disc space-y-1 pl-4 text-sm text-zinc-400">{review.suggestions.map(tip=><li key={tip}>{tip}</li>)}</ul>}
      </section>
    </div>
    {active && <section className={panel}>
      <div className="flex flex-wrap justify-between gap-2">
        <label htmlFor="draft" className="font-semibold">Editable draft</label>
        <span className="flex items-center gap-2 text-sm text-indigo-300" aria-live="polite">{review.scores.optimization.score} <ArrowRight size={14}/> {score ?? 'Fill the fields to compare'}</span>
      </div>
      {state?.template && review.improvedVersion && !locked && <button className={action} onClick={()=>setCustom(review.improvedVersion)}>Apply suggestions</button>}
      <textarea id="draft" className={input} rows={7} value={draft} onChange={e=>setCustom(e.target.value)}/>
      {fields.length>0 && <div className="grid gap-3 sm:grid-cols-2">
        {fields.map(field=><label key={field} className="break-words text-xs text-zinc-400">{field}
          <input className={input+' mt-1'} value={values[field]??''} onChange={e=>setValues({...values,[field]:e.target.value})}/>
        </label>)}
      </div>}
      {fields.length>0 && <pre className="whitespace-pre-wrap break-words rounded-lg bg-zinc-950 p-4 text-sm text-zinc-300">{output}</pre>}
      <div className="flex flex-wrap items-center gap-3">
        <CopyButton text={output}/>
        <button disabled={saved || !draft.trim()} className={primary} onClick={()=>toggleSaved('templates',draft.trim())}><Bookmark size={15}/>{saved?'Saved':'Save as template'}</button>
        <Link className="text-sm text-indigo-300" to="/dashboard/templates">My templates</Link>
      </div>
      <p className="text-xs text-zinc-400">Copy includes filled values. Saving keeps placeholders in this browser. Add your own with {'{{name}}'}.</p>
    </section>}
  </div>;
}
