import { useScan } from '@/components/auto-scan';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { RefreshCw, Loader2, Check, Terminal, Code, Code2, Cpu, Wind, Zap, Bot, Sparkles, Globe, Bird, Compass, SquareTerminal, Braces } from "lucide-react";

interface DetectedSource {
  adapterId: string;
  name: string;
  available: boolean;
}

export function DiscoverSources({ hasExistingSources }: { hasExistingSources: boolean }) {
  const { data, isLoading: loading, error: discoveryError } = useQuery({
    queryKey: ['discovery'], queryFn: api.discoverSources,
  });
  const sources: DetectedSource[] = data?.sources ?? [];
  const { busy, variables, mutate, error, data: message } = useScan();
  const scanning = busy ? variables ?? 'busy' : null;
  const results: Record<string, string> = variables && message ? { [variables]: message } : {};
  const handleScan = (id: string) => mutate(id);
  const handleScanAll = () => mutate('all');

  const iconMap: Record<string, React.ElementType> = {
    "claude-code": Terminal,
    cursor: Code,
    "cursor-agent": Code,
    "codex-cli": Cpu,
    vscode: Code2,
    "vscode-insiders": Code2,
    windsurf: Wind,
    "windsurf-next": Wind,
    zed: Zap,
    "gemini-cli": Bot,
    "copilot-cli": Sparkles,
    antigravity: Globe,
    opencode: Braces,
    goose: Bird,
    kiro: Compass,
    "command-code": SquareTerminal,
  };

  const available = sources.filter((s) => s.available);
  const unavailable = sources.filter((s) => !s.available);

  if (loading) return null;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-100">
            {hasExistingSources ? "Rescan Sources" : "Detected AI Tools"}
          </h2>
          <p className="mt-1 text-xs text-zinc-500">
            {available.length > 0
              ? `${available.length} AI tool${available.length !== 1 ? "s" : ""} detected on this machine.`
              : "No supported AI tools detected."}
          </p>
        </div>
        {available.length > 1 && (
          <button
            onClick={handleScanAll}
            disabled={scanning !== null}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors"
          >
            {scanning === "all" ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
            Scan All
          </button>
        )}
      </div>

      {(error || discoveryError) && <p role="alert" className="text-sm text-red-400">{(error || discoveryError)?.message}</p>}
      {results.all && (
        <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400 flex items-center gap-2">
          <Check className="h-3.5 w-3.5" />
          {results.all}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 max-h-[28rem] overflow-y-auto">
        {available.map((src) => {
          const Icon = iconMap[src.adapterId] || Terminal;
          return (
            <div key={src.adapterId} className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900 px-4 py-3">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10">
                  <Icon className="h-4 w-4 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-medium text-zinc-200 truncate">{src.name}</p>
                  {results[src.adapterId] && (
                    <p className="text-[11px] text-emerald-400">{results[src.adapterId]}</p>
                  )}
                </div>
              </div>
              <button
                onClick={() => handleScan(src.adapterId)}
                disabled={scanning !== null}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:bg-zinc-700 disabled:opacity-50 transition-colors"
              >
                {scanning === src.adapterId ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                Scan
              </button>
            </div>
          );
        })}

        {unavailable.map((src) => {
          const Icon = iconMap[src.adapterId] || Terminal;
          return (
            <div key={src.adapterId} className="flex items-center justify-between rounded-xl border border-zinc-800/50 bg-zinc-900/50 px-4 py-3 opacity-50">
              <div className="flex items-center gap-3">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-800">
                  <Icon className="h-4 w-4 text-zinc-500" />
                </div>
                <div>
                  <p className="text-sm text-zinc-400 truncate">{src.name}</p>
                  <p className="text-[11px] text-zinc-600">No history detected</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
