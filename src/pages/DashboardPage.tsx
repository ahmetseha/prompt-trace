import { useQuery } from '@tanstack/react-query';
import { Link, useOutletContext } from 'react-router-dom';
import { Search, Sparkles, ArrowRight, Star } from 'lucide-react';
import { PageLoader, LoadError } from '@/components/page-loader';
import { action, primary, OptimizeLink, PromptActions, useCollection } from '@/components/reuse';
import { ActivityChart } from '@/features/dashboard/activity-chart';
import { CategoryChart } from '@/features/dashboard/category-chart';
import { api } from '@/lib/api';
import type { Prompt, TemplateCandidate } from '@/lib/types';
import { formatRelativeDate } from '@/lib/utils';

const panel = 'min-w-0 rounded-2xl border border-zinc-800 bg-zinc-900/30 p-5';
const link = 'text-sm text-indigo-300 hover:underline';

export function DashboardPage() {
  const {onSearch} = useOutletContext<{onSearch:()=>void}>();
  const saved = useCollection();
  const stats = useQuery({queryKey:['stats'],queryFn:api.getStats});
  const prompts = useQuery<Prompt[]>({queryKey:['prompts'],queryFn:()=>api.getPrompts()});
  const templates = useQuery<TemplateCandidate[]>({queryKey:['templates'],queryFn:api.getTemplates});
  const data = stats.data;
  const recent = prompts.data?.slice(0,4) ?? [];
  const patterns = [
    ...saved.templates.slice(0,3).map(text=>({title:text.split('\n')[0],text})),
    ...(templates.data ?? []).filter(t=>t.title?.trim() && (t.normalizedPattern?.length ?? 0)>=15 && t.reuseScore)
      .sort((a,b)=>(b.reuseScore??0)-(a.reuseScore??0)).map(t=>({title:t.title,text:t.normalizedPattern!}))
  ].slice(0,3);
  const candidate = prompts.data?.find(p=>p.promptText && (p.qualityScore??100)<40);
  const now = Date.now();
  const week = 7*86400000;
  const count = (end:number)=>prompts.data?.filter(p=>p.timestamp && p.timestamp>end-week && p.timestamp<=end).length ?? 0;
  const current = count(now);
  const delta = current-count(now-week);
  const categories = Object.entries<number>(data?.promptsByCategory ?? {}).filter(([key])=>key!=='unknown')
    .map(([category,count])=>({category,count})).sort((a,b)=>b.count-a.count);
  return <div className="mx-auto max-w-7xl space-y-5">
    <section className="rounded-2xl border border-indigo-400/20 bg-linear-to-br from-indigo-500/15 to-zinc-900/50 p-5 sm:p-7">
      <h2 className="text-2xl font-semibold tracking-tight">Find a prompt or write a better one</h2>
      <p className="mt-2 text-sm text-zinc-300">Search your local AI history, refine a prompt and save it for next time.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button onClick={onSearch} className="flex flex-1 basis-60 items-center gap-3 rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-left text-sm text-zinc-400 hover:border-indigo-400">
          <Search size={17}/>Search prompts, projects or sessions<kbd className="ml-auto hidden sm:block">/</kbd>
        </button>
        <Link className={primary} to="/dashboard/optimizer"><Sparkles size={16}/>Optimize a prompt</Link>
        <Link className={action} to="/dashboard/prompts?quality=favorites"><Star size={15}/>Favorites</Link>
      </div>
    </section>
    {stats.isLoading || prompts.isLoading ? <PageLoader/> : !data || !prompts.data ? <LoadError/> :
    !data.totalPrompts ? <section className={panel}>
      <h2 className="font-semibold">Build your library</h2>
      <p className="my-3 text-sm text-zinc-400">Open Sources, choose an AI tool and scan its local history. You can also try the optimizer without importing anything.</p>
      <Link className={primary} to="/dashboard/sources">Choose a source <ArrowRight size={15}/></Link>
    </section> : <>
      <div className="flex flex-wrap gap-x-6 gap-y-2 px-1 text-sm text-zinc-400">
        <Link to="/dashboard/prompts">{data.totalPrompts} prompts</Link>
        <Link to="/dashboard/sessions">{data.totalSessions} sessions</Link>
        <Link to="/dashboard/projects">{data.totalProjects} projects</Link>
        <span className="sm:ml-auto">{current} prompts in 7 days · {delta>0?'+':''}{delta} vs previous 7 days</span>
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[1.65fr_1fr]">
        <section className={panel}>
          <div className="mb-2 flex justify-between"><h2 className="font-semibold">Recent prompts</h2><Link className={link} to="/dashboard/prompts">View library</Link></div>
          <div className="divide-y divide-zinc-800">{recent.map(p=><article key={p.id} className="space-y-3 py-4 last:pb-0">
            <Link to={'/dashboard/prompts/'+p.id} className="line-clamp-2 break-words text-sm leading-relaxed text-zinc-200 hover:text-indigo-300">{p.promptText}</Link>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs text-zinc-400">{p.timestamp?formatRelativeDate(p.timestamp):p.category}</span>
              <PromptActions id={p.id} text={p.promptText??''}/>
            </div>
          </article>)}</div>
        </section>
        <div className="min-w-0 space-y-5">
          {candidate && <section className={panel}>
            <h2 className="font-semibold">Worth revisiting</h2>
            <p className="my-2 text-xs text-zinc-400">Writing score {candidate.qualityScore}/100 · Review the wording before reuse.</p>
            <p className="mb-4 line-clamp-2 break-words text-sm">{candidate.promptText}</p>
            <OptimizeLink text={candidate.promptText??''} label="Review suggestions"/>
          </section>}
          <section className={panel}>
            <div className="flex justify-between"><h2 className="font-semibold">Templates</h2><Link className={link} to="/dashboard/templates">View all</Link></div>
            {patterns.map(({title,text},i)=><div key={i} className="mt-4 flex flex-wrap items-center justify-between gap-2">
              <span className="line-clamp-2 min-w-0 flex-1 basis-32 break-words text-sm">{title}</span><OptimizeLink template text={text} label="Use"/>
            </div>)}
            {!patterns.length && <p className="mt-4 text-sm text-zinc-400">{templates.isError?'Could not load patterns.':templates.isLoading?'Loading patterns…':'Save a draft in the optimizer to reuse it here.'}</p>}
          </section>
        </div>
      </div>
      <details className={panel}><summary className="cursor-pointer font-medium">Activity and categories</summary>
        <div className="mt-4 grid gap-5 lg:grid-cols-2"><ActivityChart data={data.promptsByDay}/><CategoryChart data={categories}/></div>
      </details>
    </>}
  </div>;
}
