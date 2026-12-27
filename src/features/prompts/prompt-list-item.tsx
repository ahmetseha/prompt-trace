import { Link } from "react-router-dom";
import type { Prompt, SourceType } from "@/lib/types";
import { CategoryBadge } from "@/components/category-badge";
import { SourceIcon } from "@/components/source-icon";
import { formatRelativeDate } from "@/lib/utils";
import { PromptActions } from "@/components/reuse";

interface PromptListItemProps {
  prompt: Prompt;
  projectName: string;
  sourceType: SourceType;
  fileCount: number;
}

export function PromptListItem({
  prompt,
  projectName,
  sourceType,
  fileCount,
}: PromptListItemProps) {
  const text = prompt.promptText ?? "";
  return (
    <article className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700">
      <Link className="min-w-0 flex-1 basis-80 space-y-2" to={"/dashboard/prompts/" + prompt.id}>
        <p className="line-clamp-2 break-words text-sm leading-relaxed text-zinc-200 hover:text-indigo-300">{text}</p>
        <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-400">
          <SourceIcon type={sourceType} showLabel size="sm" />
          {prompt.category && <CategoryBadge category={prompt.category}/>}
          <span className="max-w-48 truncate">{projectName}</span>
          {prompt.timestamp ? formatRelativeDate(prompt.timestamp) : ''}
          {fileCount > 0 && <span>{fileCount} files</span>}
          {prompt.qualityScore != null && <span title="Estimated from wording, specificity, constraints, context and focus">Writing {prompt.qualityScore}/100</span>}
        </div>
      </Link>
      <PromptActions id={prompt.id} text={text}/>
    </article>
  );
}
