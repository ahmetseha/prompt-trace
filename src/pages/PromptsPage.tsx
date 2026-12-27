import { PageLoader, LoadError } from "@/components/page-loader";
import { useQuery } from '@tanstack/react-query';
import { PromptsExplorer } from '@/features/prompts/prompts-explorer';
import { api } from '@/lib/api';

export function PromptsPage() {
  const { data: prompts, isLoading: promptsLoading } = useQuery({
    queryKey: ['prompts'],
    queryFn: () => api.getPrompts(),
  });

  const { data: sources, isLoading: sourcesLoading } = useQuery({
    queryKey: ['sources'],
    queryFn: api.getSources,
  });

  const { data: projects, isLoading: projectsLoading } = useQuery({
    queryKey: ['projects'],
    queryFn: api.getProjects,
  });

  const isLoading = promptsLoading || sourcesLoading || projectsLoading;

  if (isLoading) return <PageLoader />;
  if (!prompts || !projects || !sources) return <LoadError />;

  return (
    <div className="space-y-6">


      <PromptsExplorer
        prompts={prompts}
        sources={sources}
        projects={projects}
        promptFiles={[]}
      />
    </div>
  );
}
