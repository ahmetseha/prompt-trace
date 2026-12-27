import path from "node:path";
import { createHash } from "crypto";
import { getAdapter, getAllAdapters, type ParsedPrompt } from "./index";
import { quality, scoringText } from "@/lib/analysis/coach";
import { classifyPrompt } from "@/lib/classification";
import { scorePrompt } from "@/lib/scoring";
import { generateId, estimateTokens, estimateCost } from "@/lib/utils";
import type {
  Source,
  Project,
  Session,
  Prompt,
  PromptFile,
  PromptTag,
} from "@/lib/types";

/** Deterministic ID from a string key - same input always gives same ID */
function stableId(prefix: string, key: string): string {
  const hash = createHash("sha256").update(key).digest("hex").slice(0, 16);
  return `${prefix}-${hash}`;
}

export interface IngestResult {
  sourceId: string;
  promptsIngested: number;
  sessionsCreated: number;
  projectsFound: number;
  unchanged?: boolean;
  errors: string[];
}

/**
 * Discover which adapters are available on this machine.
 */
export async function discoverSources(): Promise<
  { adapterId: string; name: string; available: boolean }[]
> {
  const all = getAllAdapters();
  const results: { adapterId: string; name: string; available: boolean }[] = [];

  for (const adapter of all) {
    let available = false;
    try {
      available = await adapter.detect();
    } catch {
      // detection failed, treat as unavailable
    }
    results.push({ adapterId: adapter.id, name: adapter.name, available });
  }

  return results;
}

/**
 * Run a single adapter, return parsed prompts.
 */
export async function parseSource(
  sourceType: string,
  basePath?: string
): Promise<ParsedPrompt[]> {
  const adapter = getAdapter(sourceType);
  if (!adapter) {
    throw new Error(`Unknown adapter type: ${sourceType}`);
  }

  const resolvedPath = basePath || adapter.getDefaultPath();
  return adapter.parse(resolvedPath);
}

/**
 * Extract common keyword tags from prompt text.
 */
function extractKeywordTags(text: string): string[] {
  const tags: string[] = [];
  const lower = text.toLowerCase();

  const keywords: Record<string, string> = {
    react: "react",
    nextjs: "nextjs",
    "next.js": "nextjs",
    typescript: "typescript",
    python: "python",
    rust: "rust",
    golang: "golang",
    docker: "docker",
    kubernetes: "kubernetes",
    database: "database",
    sql: "sql",
    api: "api",
    graphql: "graphql",
    css: "css",
    tailwind: "tailwind",
    testing: "testing",
    jest: "jest",
    vitest: "vitest",
    webpack: "webpack",
    vite: "vite",
    git: "git",
    ci: "ci-cd",
    deploy: "deployment",
    auth: "auth",
    security: "security",
    performance: "performance",
    migration: "migration",
  };

  for (const [keyword, tag] of Object.entries(keywords)) {
    if (lower.includes(keyword) && !tags.includes(tag)) {
      tags.push(tag);
    }
  }

  return tags.slice(0, 5); // Cap at 5 keyword tags
}

/**
 * Transform ParsedPrompt[] into database-ready entities.
 */
export function transformParsedData(
  parsed: ParsedPrompt[],
  sourceId: string
): {
  source: Source;
  projects: Project[];
  sessions: Session[];
  prompts: Prompt[];
  promptFiles: PromptFile[];
  promptTags: PromptTag[];
} {
  const now = Date.now();

  // -- Source entity --
  const source: Source = {
    id: sourceId,
    name: sourceId, // Will be overridden by caller if needed
    type: sourceId.includes("cursor") ? "cursor" : "claude-code",
    enabled: 1,
    status: "active",
    lastScannedAt: now,
    metadataJson: null,
    createdAt: now,
    updatedAt: now,
  };

  // -- Group by project --
  const projectMap = new Map<
    string,
    { name: string; path: string; firstSeen: number; lastSeen: number }
  >();
  const projectIdMap = new Map<string, string>(); // projectKey -> id

  for (const p of parsed) {
    const key = p.projectPath || p.projectName || "unknown";
    const existing = projectMap.get(key);
    if (existing) {
      existing.firstSeen = Math.min(existing.firstSeen, p.timestamp);
      existing.lastSeen = Math.max(existing.lastSeen, p.timestamp);
    } else {
      const id = stableId("proj", p.projectPath ? path.resolve(p.projectPath) : sourceId + ":" + key);
      projectMap.set(key, {
        name: p.projectName || "unknown",
        path: p.projectPath || key,
        firstSeen: p.timestamp,
        lastSeen: p.timestamp,
      });
      projectIdMap.set(key, id);
    }
  }

  const projects: Project[] = [];
  for (const [key, data] of projectMap.entries()) {
    projects.push({
      id: projectIdMap.get(key)!,
      name: data.name,
      path: data.path,
      firstSeenAt: data.firstSeen,
      lastSeenAt: data.lastSeen,
      createdAt: now,
      updatedAt: now,
    });
  }

  // -- Group by session --
  const sessionMap = new Map<
    string,
    {
      projectKey: string;
      startedAt: number;
      endedAt: number;
      promptCount: number;
      models: Map<string, number>;
      title: string | null;
    }
  >();
  const sessionIdMap = new Map<string, string>(); // externalSessionId -> internal id

  for (const p of parsed) {
    const sessKey = p.sessionId || "unknown:" + (p.projectPath || p.projectName || "");
    const existing = sessionMap.get(sessKey);
    if (existing) {
      existing.startedAt = Math.min(existing.startedAt, p.timestamp);
      existing.endedAt = Math.max(existing.endedAt, p.timestamp);
      existing.promptCount++;
      if (p.model) existing.models.set(p.model, (existing.models.get(p.model) ?? 0) + 1);
    } else {
      const id = stableId("sess", `${sourceId}:${sessKey}`);
      const sessionTitle = (p.rawMetadata?.sessionTitle as string) || null;
      sessionMap.set(sessKey, {
        projectKey: p.projectPath || p.projectName || "unknown",
        startedAt: p.timestamp,
        endedAt: p.timestamp,
        promptCount: 1,
        models: new Map(p.model ? [[p.model, 1]] : []),
        title: sessionTitle,
      });
      sessionIdMap.set(sessKey, id);
    }
  }

  // Generate fallback titles from first prompt text in each session
  for (const p of parsed) {
    const sessKey = p.sessionId || "unknown:" + (p.projectPath || p.projectName || "");
    const sess = sessionMap.get(sessKey);
    if (sess && !sess.title) {
      // Use first 60 chars of prompt as title
      const text = p.promptText.trim().replace(/\s+/g, " ");
      sess.title = text.length > 60 ? text.slice(0, 57) + "..." : text;
    }
  }

  const sessions: Session[] = [];
  for (const [extId, data] of sessionMap.entries()) {
    const projectId = projectIdMap.get(data.projectKey) || null;
    sessions.push({
      id: sessionIdMap.get(extId)!,
      sourceId,
      projectId,
      externalSessionId: extId,
      title: data.title,
      startedAt: data.startedAt,
      endedAt: data.endedAt,
      promptCount: data.promptCount,
      modelSummaryJson:
        data.models.size > 0
          ? JSON.stringify(Object.fromEntries(data.models))
          : null,
      metadataJson: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  // -- Prompts, files, tags --
  const prompts: Prompt[] = [];
  const promptFiles: PromptFile[] = [];
  const promptTags: PromptTag[] = [];

  const occurrences = new Map<string, number>();
  for (let idx = 0; idx < parsed.length; idx++) {
    const p = parsed[idx];
    const key = JSON.stringify([sourceId, p.sessionId, p.projectPath, p.externalId || [p.timestamp, p.promptText]]);
    const occurrence = occurrences.get(key) ?? 0;
    occurrences.set(key, occurrence + 1);
    const promptId = stableId("p", key + ":" + occurrence);
    const projectKey = p.projectPath || p.projectName || "unknown";
    const projectId = projectIdMap.get(projectKey) || null;
    const sessionInternalId = sessionIdMap.get(p.sessionId || "unknown:" + (p.projectPath || p.projectName || "")) || null;

    // Classify
    const { category, intent } = classifyPrompt(scoringText(p.promptText));

    // Score
    const { reuseScore, successScore } = scorePrompt({
      promptText: p.promptText,
      category,
      intent,
      filesCount: new Set(p.filesTouched?.filter(file =>
        !(p.rawMetadata?.fileActions as {filePath: string; action: string}[] | undefined)
          ?.some(f => f.filePath === file && ['read', 'grep', 'glob'].includes(f.action))
      )).size,
      responsePreview: p.responsePreview,
    });

    // Token estimate
    const rawUsage = p.rawMetadata?.totalTokens as number | undefined;
    const tokenEstimate =
      rawUsage && rawUsage > 0 ? rawUsage : estimateTokens(p.promptText);

    const model = p.model || "unknown";
    const costEstimate = estimateCost(tokenEstimate, model);

    prompts.push({
      id: promptId,
      sourceId,
      projectId,
      sessionId: sessionInternalId,
      timestamp: p.timestamp,
      promptText: p.promptText,
      responsePreview: p.responsePreview || null,
      model: p.model || null,
      promptLength: p.promptText.length,
      category,
      intent,
      tokenEstimate,
      costEstimate,
      successScore,
      reuseScore,
      metadataJson: JSON.stringify({ ...p.rawMetadata, writingScore: quality(p.promptText) }),
      createdAt: now,
      updatedAt: now,
    });

    // Prompt files
    if (p.filesTouched) {
      const fileActions = (p.rawMetadata?.fileActions as { filePath: string; action: string }[]) || [];
      const actionMap = new Map(fileActions.map((fa) => [fa.filePath, fa.action]));

      for (const fp of p.filesTouched) {
        promptFiles.push({
          id: generateId(),
          promptId,
          filePath: fp,
          actionType: actionMap.get(fp) || null,
          createdAt: now,
        });
      }
    }

    // Tags: category + keyword tags
    const tags = new Set<string>();
    if (category !== "unknown") tags.add(category);
    for (const kw of extractKeywordTags(p.promptText)) {
      tags.add(kw);
    }

    for (const tag of tags) {
      promptTags.push({
        id: generateId(),
        promptId,
        tag,
      });
    }
  }

  return { source, projects, sessions, prompts, promptFiles, promptTags };
}
