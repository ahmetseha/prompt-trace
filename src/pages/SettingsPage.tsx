import {
  Database,
  Download,
  Trash2,
  ExternalLink,
  Bug,
  RefreshCw,
  FolderOpen,
} from "lucide-react";
import { useState } from "react";
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useScan } from '@/components/auto-scan';
import { version } from '../../package.json';
import { Loader2 } from "lucide-react";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
      <h2 className="text-sm font-semibold text-zinc-100">{title}</h2>
      {description && (
        <p className="mt-1 text-xs text-zinc-500">{description}</p>
      )}
      <div className="mt-5 space-y-5">{children}</div>
    </div>
  );
}

function FieldRow({
  label,
  description,
  children,
}: {
  label: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="shrink-0">
        <p className="text-sm text-zinc-300">{label}</p>
        {description && (
          <p className="text-xs text-zinc-500">{description}</p>
        )}
      </div>
      <div className="sm:w-72">{children}</div>
    </div>
  );
}

function DataManagement() {
  const client = useQueryClient();
  const { data: dbInfo } = useQuery({ queryKey: ['database'], queryFn: api.getDataInfo });
  const { data: discovery } = useQuery({ queryKey: ['discovery'], queryFn: api.discoverSources });
  const [auto, setAuto] = useState(() => localStorage.getItem('autoScan') !== 'off');
  const [clearing, setClearing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [problem, setProblem] = useState('');
  const { mutate, busy: scanning, error, data: scanResult, reset } = useScan();
  function toggleAuto(enabled: boolean) {
    localStorage.setItem('autoScan', enabled ? 'on' : 'off');
    setAuto(enabled);
  }
  function handleScanAll() {
    setProblem('');
    mutate('all');
  }
  async function handleClear() {
    if (!confirm('Clear all imported data and pause automatic scans in this browser? Your original files, browser favorites and saved templates will be kept.')) return;
    setClearing(true);
    setProblem('');
    try {
      await api.clearData();
      toggleAuto(false);
      reset();
      await client.resetQueries();
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Clear failed');
    } finally {
      setClearing(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch("/api/prompts?limit=all");
      if (!res.ok) throw new Error('Export failed');
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `prompttrace-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setProblem('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <>
      <FieldRow label="Database" description="Local SQLite database.">
        <div className="flex items-center gap-2">
          <FolderOpen className="h-4 w-4 shrink-0 text-zinc-500" />
          <span className="break-all text-sm text-zinc-400">{dbInfo?.dbPath ?? '...'}</span>
        </div>
      </FieldRow>

      <FieldRow label="Size" description="Current database size.">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-zinc-500" />
          <span className="text-sm text-zinc-300">{dbInfo?.dbSizeFormatted ?? "..."}</span>
        </div>
      </FieldRow>

      {dbInfo && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {Object.entries(dbInfo.counts).map(([key, val]) => (
            <div key={key} className="rounded-lg bg-zinc-950 px-3 py-2 text-center">
              <p className="text-lg font-semibold text-zinc-200">{String(val)}</p>
              <p className="text-[11px] text-zinc-500 capitalize">{key}</p>
            </div>
          ))}
        </div>
      )}

      <FieldRow label="Automatic scans" description={discovery?.autoScan === false ? 'Disabled by --no-scan' : 'Every minute while this dashboard is visible'}>
        <input aria-label="Automatic scans" type="checkbox" className="h-4 w-4 accent-indigo-500"
          disabled={!discovery?.autoScan} checked={auto && !!discovery?.autoScan}
          onChange={event => toggleAuto(event.target.checked)} />
      </FieldRow>
      {(problem || error) && <p role="alert" className="text-sm text-red-400">{problem || error?.message}</p>}
      {scanResult && (
        <div className="rounded-lg bg-emerald-500/10 px-3 py-2 text-xs text-emerald-400">
          {scanResult}
        </div>
      )}

      <div className="flex flex-wrap gap-3 pt-2">
        <button type="button" onClick={handleScanAll} disabled={scanning || clearing}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 disabled:opacity-50">
          {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Scan All Sources
        </button>
        <button type="button" onClick={handleExport} disabled={exporting}
          className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-4 py-2 text-sm font-medium text-zinc-900 transition-colors hover:bg-white disabled:opacity-50">
          {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
          Export prompts as JSON
        </button>
        <button type="button" onClick={handleClear} disabled={clearing || scanning}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-800 bg-red-950 px-4 py-2 text-sm font-medium text-red-400 transition-colors hover:bg-red-900 disabled:opacity-50">
          {clearing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
          Clear imported data
        </button>
      </div>
    </>
  );
}

export function SettingsPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-lg font-semibold text-zinc-100">Settings</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage your data and application preferences.
        </p>
      </div>

      <Section
        title="Data Management"
        description="Scan sources, export data, or clear the database."
      >
        <DataManagement />
      </Section>

      <Section title="About" description="PromptTrace application info.">
        <FieldRow label="Version">
          <span className="text-sm text-zinc-400">{version}</span>
        </FieldRow>

        <FieldRow label="Classification">
          <span className="text-sm text-zinc-400">Rule-based (14 categories, 8 intents)</span>
        </FieldRow>

        <FieldRow label="Supported Sources">
          <span className="text-sm text-zinc-400">13 adapters (Claude Code, Cursor, Codex CLI, Gemini CLI, Copilot CLI, Goose, VS Code, Windsurf, Zed, Kiro, OpenCode, Antigravity, Command Code)</span>
        </FieldRow>

        <FieldRow label="License">
          <span className="text-sm text-zinc-400">MIT</span>
        </FieldRow>

        <div className="flex gap-3 pt-2">
          <a
            href="https://github.com/ahmetseha/prompt-trace"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            View on GitHub
          </a>
          <a
            href="https://github.com/ahmetseha/prompt-trace/issues/new"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-2 text-sm font-medium text-zinc-300 transition-colors hover:bg-zinc-700"
          >
            <Bug className="h-3.5 w-3.5" />
            Report an Issue
          </a>
        </div>
      </Section>
    </div>
  );
}
