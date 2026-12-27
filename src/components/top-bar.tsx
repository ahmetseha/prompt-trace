import { useState } from "react";
import { useLocation } from "react-router-dom";
import { useScan } from './auto-scan';
import { RefreshCw, Share2, Check, Loader2 } from "lucide-react";

const pageTitles: Record<string, { title: string; description: string }> = {
  "/dashboard": {
    title: "Overview",
    description: "Find, improve and reuse your AI prompts",
  },
  "/dashboard/optimizer": { title: "Prompt Optimizer", description: "Review and refine a draft locally" },
  "/dashboard/prompts": {
    title: "Prompt Library",
    description: "Search your history or filter by favorites",
  },
  "/dashboard/sessions": {
    title: "Sessions",
    description: "Browse AI interaction sessions",
  },
  "/dashboard/projects": {
    title: "Projects",
    description: "Prompt activity by project",
  },
  "/dashboard/templates": {
    title: "Templates",
    description: "Saved drafts and patterns from your history",
  },
  "/dashboard/outcomes": {
    title: "Insights",
    description: "Prompt effectiveness and downstream impact",
  },
  "/dashboard/packs": {
    title: "Workflows",
    description: "Reusable prompt workflow sequences",
  },
  "/dashboard/standards": {
    title: "Standards",
    description: "Best-practice prompt structures",
  },
  "/dashboard/docs": {
    title: "Documentation",
    description: "How scoring, templates, workflows, and standards work",
  },
  "/dashboard/sources": {
    title: "Sources",
    description: "Connected AI tools and import sources",
  },
  "/dashboard/settings": {
    title: "Settings",
    description: "Configure PromptTrace preferences",
  },
};

export function TopBar() {
  const { pathname } = useLocation();
  const { mutate, busy: refreshing, error, data: message } = useScan();
  const [shared, setShared] = useState(false);

  const matchedKey = Object.keys(pageTitles)
    .sort((a, b) => b.length - a.length)
    .find((key) => pathname.startsWith(key));

  const page = matchedKey
    ? pageTitles[matchedKey]
    : { title: "PromptTrace", description: "" };

  async function handleShare() {
    try {
      const res = await fetch("/api/stats");
      const stats = await res.json();
      const text = [
        `PromptTrace Dashboard`,
        `${stats.totalPrompts} prompts | ${stats.totalSessions} sessions | ${stats.totalProjects} projects`,
        `Top category: ${Object.entries(stats.promptsByCategory || {}).sort(([,a],[,b]) => (b as number) - (a as number))[0]?.[0] || "-"}`,
        `https://github.com/ahmetseha/prompt-trace`,
      ].join("\n");

      if (navigator.share) {
        await navigator.share({ title: "PromptTrace", text });
      } else {
        await navigator.clipboard.writeText(text);
        setShared(true);
        setTimeout(() => setShared(false), 2000);
      }
    } catch {
      await navigator.clipboard.writeText("https://github.com/ahmetseha/prompt-trace");
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    }
  }

  return (
    <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-3 py-2 sm:px-6">
      <div>
        <h1 className="text-sm font-semibold">{page.title}</h1>
        {page.description && (
          <p className="hidden sm:block text-xs text-zinc-400">{page.description}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {!refreshing && (error || message) && (
          <span role="status" className={error ? 'text-xs text-red-400' : 'text-xs text-zinc-400'}>
            {error?.message || message}
          </span>
        )}
        <button
          onClick={() => mutate('all')}
          disabled={refreshing}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-700 px-3.5 py-1.5 text-xs font-medium text-zinc-200 transition-colors hover:bg-zinc-800 disabled:opacity-50"
        >
          {refreshing ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <RefreshCw className="h-3.5 w-3.5" />
          )}
          {refreshing ? "Scanning..." : "Sync"}
        </button>
        <button
          onClick={handleShare}
          className="flex items-center gap-1.5 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-xs text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-200"
        >
          {shared ? (
            <Check className="h-3 w-3 text-emerald-400" />
          ) : (
            <Share2 className="h-3 w-3" />
          )}
          {shared ? "Copied" : "Share"}
        </button>
      </div>
    </header>
  );
}
