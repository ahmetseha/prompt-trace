import { Link, useLocation } from "react-router-dom";
import {
  LayoutDashboard,
  MessageSquare,
  Clock,
  FolderOpen,
  FileText,
  Plug,
  Settings,
  Search,
  Zap,
  BarChart3,
  Layers,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navigation = [
  { group: "Workspace", name: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { name: "Prompt Library", href: "/dashboard/prompts", icon: MessageSquare },
  { name: "Sessions", href: "/dashboard/sessions", icon: Clock },
  { name: "Projects", href: "/dashboard/projects", icon: FolderOpen },
  { group: "Improve", name: "Prompt Optimizer", href: "/dashboard/optimizer", icon: Sparkles },
  { name: "Insights", href: "/dashboard/outcomes", icon: BarChart3 },
  { group: "Reuse", name: "Templates", href: "/dashboard/templates", icon: FileText },
  { name: "Workflows", href: "/dashboard/packs", icon: Layers },
  { group: "Manage", name: "Sources", href: "/dashboard/sources", icon: Plug },
  { name: "Settings", href: "/dashboard/settings", icon: Settings },
  { name: "Help", href: "/dashboard/docs", icon: BookOpen },
];

export function AppSidebar({ onSearch }: { onSearch: () => void }) {
  const { pathname } = useLocation();

  return (
    <aside className="flex shrink-0 items-center md:h-dvh md:w-60 md:flex-col md:items-stretch border-r border-zinc-800 bg-zinc-950">
      <div className="hidden h-14 md:flex items-center gap-2 border-b border-zinc-800 px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600">
          <Zap className="h-4 w-4 text-white" />
        </div>
        <span className="text-sm font-semibold tracking-tight">
          PromptTrace
        </span>
      </div>

      <div className="px-3 py-3">
        <button onClick={onSearch} aria-label="Search prompts, projects and sessions" className="flex w-full items-center gap-2 rounded-lg border border-zinc-800 bg-zinc-900 px-3 py-1.5 text-sm text-zinc-400 transition-colors hover:border-zinc-700 hover:text-zinc-300">
          <Search className="h-3.5 w-3.5" />
          <span className="hidden md:block">Search prompts...</span>
          <kbd className="ml-auto hidden md:block rounded border border-zinc-700 bg-zinc-800 px-1 py-0.5 text-[10px] font-medium text-zinc-500">
            /
          </kbd>
        </button>
      </div>

      <nav className="flex min-w-0 flex-1 overflow-auto px-2 md:block md:space-y-0.5 md:px-3">
        {navigation.map((item) => {
          const isActive =
            item.href === "/dashboard"
              ? pathname === "/dashboard"
              : pathname.startsWith(item.href) || (item.name === "Insights" && pathname === "/dashboard/standards");
          return (
            <div key={item.name} className="contents">
            {item.group && <div className="hidden md:block px-3 pb-1 pt-4 text-[10px] uppercase tracking-widest text-zinc-500">{item.group}</div>}
            <Link
              to={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-zinc-800 text-white"
                  : "text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200"
              )}
            >
              <item.icon className="h-4 w-4" />
              {item.name}
            </Link></div>
          );
        })}
      </nav>
    </aside>
  );
}
