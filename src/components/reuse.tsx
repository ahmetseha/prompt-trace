import { useState, useSyncExternalStore } from 'react';
import { Link } from 'react-router-dom';
import { Copy, Check, Star, ArrowUpRight } from 'lucide-react';

type Collection = { favorites:string[], templates:string[] };
const key = 'prompttrace.collection.v1';
function snapshot() {
  try { return localStorage.getItem(key) ?? ''; } catch { return ''; }
}
function subscribe(listener:()=>void) {
  window.addEventListener('storage',listener);
  window.addEventListener(key,listener);
  return () => {
    window.removeEventListener('storage',listener);
    window.removeEventListener(key,listener);
  };
}
let last = '';
let collection:Collection = { favorites:[], templates:[] };
function current() {
  const raw = snapshot();
  if (last !== raw) {
    last = raw;
    try {
      const data = JSON.parse(raw || '{}');
      const strings = (v:unknown) => Array.isArray(v) ? v.filter(item => typeof item === 'string') : [];
      collection = { favorites:strings(data.favorites), templates:strings(data.templates) };
    } catch { collection = {favorites:[],templates:[]}; }
  }
  return collection;
}
export function useCollection() {
  return useSyncExternalStore(subscribe,current);
}
export function toggleSaved(group:keyof Collection,value:string) {
  const previous = current();
  const items = previous[group];
  const next = items.includes(value) ? items.filter(item=>item!==value) : [value,...items];
  try {
    localStorage.setItem(key, JSON.stringify({...previous,[group]:next}));
    window.dispatchEvent(new Event(key));
  } catch { window.alert('Unable to save in this browser. Check available storage.'); }
}
export const action = 'inline-flex items-center justify-center gap-1.5 rounded-lg border border-zinc-700 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50';
export const primary = 'inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50';
export function CopyButton({text}:{text:string}) {
  const [status,setStatus] = useState('Copy');
  return <button className={action} disabled={!text.trim()} aria-live="polite" onClick={async()=>{
    try { await navigator.clipboard.writeText(text); setStatus('Copied'); }
    catch { setStatus('Copy failed'); }
    setTimeout(()=>setStatus('Copy'),2000);
  }}>{status === 'Copied' ? <Check size={14}/> : <Copy size={14}/>}{status}</button>;
}
export function OptimizeLink({text='',label='Optimize',template=false}:{text?:string,label?:string,template?:boolean}) {
  return <Link className={action} to="/dashboard/optimizer" state={{text,template}}>{label}<ArrowUpRight size={14}/></Link>;
}
export function PromptActions({id,text}:{id:string,text:string}) {
  const favorite = useCollection().favorites.includes(id);
  return <div className="flex flex-wrap gap-2">
    <button aria-pressed={favorite} aria-label="Favorite" title={favorite?'Remove favorite':'Add favorite'} className={action} onClick={()=>toggleSaved('favorites',id)}>
      <Star size={15} className={favorite?'fill-amber-300 text-amber-300':''}/>
    </button>
    <CopyButton text={text}/><OptimizeLink text={text}/>
  </div>;
}
export function SavedTemplates() {
  const {templates} = useCollection();
  return <section className="space-y-3">
    <h2 className="font-semibold">My templates · {templates.length}</h2>
    <p className="text-sm text-zinc-400">Saved in this browser. <Link className="text-indigo-300" to="/dashboard/optimizer">Create a template</Link></p>
    {templates.map(text=><article key={text} className="rounded-xl border border-zinc-800 p-4">
      <p className="mb-3 line-clamp-3 whitespace-pre-wrap break-words text-sm">{text}</p>
      <div className="flex flex-wrap gap-2"><OptimizeLink template text={text} label="Use template"/><CopyButton text={text}/>
      <button className={action} onClick={()=>{if(confirm('Remove this saved template?')) toggleSaved('templates',text)}}>Remove</button></div>
    </article>)}
  </section>;
}
