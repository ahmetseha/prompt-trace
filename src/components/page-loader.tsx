import { Loader2 } from "lucide-react";

export function PageLoader() {
  return (
    <div className="flex items-center justify-center py-32">
      <div className="flex items-center gap-3 text-sm text-zinc-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading...
      </div>
    </div>
  );
}

export function LoadError() {
  return (
    <div role="alert" className="space-y-3 py-24 text-center text-sm">
      <p>Unable to load this page. Check the PromptTrace server.</p>
      <button onClick={() => window.location.reload()} className="rounded-lg bg-indigo-600 px-4 py-2">Retry</button>
    </div>
  );
}
