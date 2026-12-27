import { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import {
  MessageSquare,
  Clock,
  FolderOpen,
  FileText,
  Search,
  LayoutDashboard,
  Plug,
  Settings,
} from "lucide-react";
import { api } from "@/lib/api";
import { truncate } from "@/lib/utils";

export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const routerNavigate = useNavigate();
  useEffect(() => {
    if (!open) {
      setQuery('');
      setSearch('');
      return;
    }
    const timer = setTimeout(() => setSearch(query.trim()), 150);
    return () => clearTimeout(timer);
  }, [open, query]);
  const { data: results, isFetching, isError } = useQuery({
    queryKey: ['search', search], queryFn: () => api.search(search), enabled: open && !!search,
    gcTime: 30000,
  });
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: api.getStats, enabled: open && !search });
  const prompts = search ? results?.prompts ?? [] : stats?.recentPrompts?.slice(0, 5) ?? [];
  const sessions = results?.sessions ?? [];
  const projects = results?.projects ?? [];

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
      if (e.key === "/" && !e.ctrlKey && !e.metaKey) {
        const target = e.target as HTMLElement;
        if (target.tagName === "INPUT" || target.tagName === "TEXTAREA") return;
        e.preventDefault();
        setOpen(true);
      }
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen(true);
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [setOpen]);

  const navigate = useCallback(
    (path: string) => {
      setOpen(false);
      routerNavigate(path);
    },
    [routerNavigate, setOpen]
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm"
        onClick={() => setOpen(false)}
      />
      <div className="fixed left-1/2 top-[10%] w-[95%] max-w-lg -translate-x-1/2">
        <Command
          className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl"
          label="Search PromptTrace"
          filter={(value, text, keywords) => keywords?.includes("match") || value.toLowerCase().includes(text.trim().toLowerCase()) ? 1 : 0}
        >
          <div className="flex items-center border-b border-zinc-800 px-4">
            <Search className="mr-2 h-4 w-4 shrink-0 text-zinc-500" />
            <Command.Input
              autoFocus value={query} onValueChange={setQuery}
              placeholder="Search prompts, sessions, projects..."
              className="h-12 w-full bg-transparent text-sm text-zinc-200 outline-none placeholder:text-zinc-500"
            />
          </div>
          <Command.List className="max-h-[60dvh] overflow-y-auto p-2">
            <Command.Empty className="px-4 py-8 text-center text-sm text-zinc-500">
              {isFetching || query.trim() !== search ? 'Searching...' : isError ? 'Search failed' : 'No results found.'}
            </Command.Empty>

            <Command.Group
              heading="Navigation"
              className="px-2 py-1.5 text-xs font-medium text-zinc-500"
            >
              <Command.Item
                onSelect={() => navigate("/dashboard")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <LayoutDashboard className="h-4 w-4 text-zinc-500" />
                Overview
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/optimizer")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <MessageSquare className="h-4 w-4 text-zinc-500" />
                Prompt Optimizer
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/prompts")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <MessageSquare className="h-4 w-4 text-zinc-500" />
                Prompt Library
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/sessions")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <Clock className="h-4 w-4 text-zinc-500" />
                Sessions
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/projects")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <FolderOpen className="h-4 w-4 text-zinc-500" />
                Projects
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/templates")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <FileText className="h-4 w-4 text-zinc-500" />
                Templates
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/sources")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <Plug className="h-4 w-4 text-zinc-500" />
                Sources
              </Command.Item>
              <Command.Item
                onSelect={() => navigate("/dashboard/settings")}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
              >
                <Settings className="h-4 w-4 text-zinc-500" />
                Settings
              </Command.Item>
            </Command.Group>

            <Command.Separator className="my-1 h-px bg-zinc-800" />

            <Command.Group
              heading={search ? "Prompts" : "Recent Prompts"}
              className="px-2 py-1.5 text-xs font-medium text-zinc-500"
            >
              {prompts.map((prompt: any) => (
                  <Command.Item
                    key={prompt.id}
                    value={prompt.id} keywords={["match"]}
                    onSelect={() =>
                      navigate(`/dashboard/prompts/${prompt.id}`)
                    }
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
                  >
                    <MessageSquare className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="truncate">
                      {truncate(prompt.promptText ?? "", 60)}
                    </span>
                  </Command.Item>
                ))}
            </Command.Group>

            <Command.Separator className="my-1 h-px bg-zinc-800" />

            <Command.Group
              heading="Sessions"
              className="px-2 py-1.5 text-xs font-medium text-zinc-500"
            >
              {sessions.map((session: any) => (
                <Command.Item
                  key={session.id}
                  value={session.id} keywords={["match"]}
                  onSelect={() =>
                    navigate(`/dashboard/sessions/${session.id}`)
                  }
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
                >
                  <Clock className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <span className="truncate">{session.title}</span>
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Separator className="my-1 h-px bg-zinc-800" />

            <Command.Group
              heading="Projects"
              className="px-2 py-1.5 text-xs font-medium text-zinc-500"
            >
              {projects.map((project: any) => (
                <Command.Item
                  key={project.id}
                  value={project.id} keywords={["match"]}
                  onSelect={() =>
                    navigate(`/dashboard/projects/${project.id}`)
                  }
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm text-zinc-300 aria-selected:bg-zinc-800"
                >
                  <FolderOpen className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                  <span className="truncate">{project.name}</span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>

          <div className="border-t border-zinc-800 px-4 py-2">
            <div className="flex items-center justify-between text-[11px] text-zinc-600">
              <span>Navigate with arrow keys</span>
              <div className="flex items-center gap-2">
                <kbd className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5">
                  Enter
                </kbd>
                <span>to select</span>
                <kbd className="rounded border border-zinc-700 bg-zinc-800 px-1.5 py-0.5">
                  Esc
                </kbd>
                <span>to close</span>
              </div>
            </div>
          </div>
        </Command>
      </div>
    </div>
  );
}
