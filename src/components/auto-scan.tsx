import { useEffect } from 'react';
import { useIsMutating, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

export function useScan() {
  const client = useQueryClient();
  const busy = useIsMutating({ mutationKey: ['scan'] }) > 0;
  const mutation = useMutation({
    mutationKey: ['scan'],
    mutationFn: async (type: string) => {
      const result = await api.ingestSource(type);
      if (result.errors?.length) throw new Error(result.errors.join(' ? '));
      return result.message ?? (result.unchanged ? 'Library up to date' :
        result.promptsIngested ? result.promptsIngested + ' prompts refreshed' : 'No history found');
    },
    onSettled: () => client.invalidateQueries(),
  });
  return { ...mutation, busy };
}

export function AutoScan() {
  const { data } = useQuery({ queryKey: ['discovery'], queryFn: api.discoverSources });
  const { mutate, busy, error } = useScan();
  useEffect(() => {
    if (!data?.autoScan || busy) return;
    const timer = setInterval(() => {
      if (!document.hidden && localStorage.getItem('autoScan') !== 'off') mutate('all');
    }, 60000);
    return () => clearInterval(timer);
  }, [data?.autoScan, busy, mutate]);
  return error ? <div role="alert" className="fixed bottom-4 right-4 max-w-sm rounded-lg bg-red-950 p-3 text-sm text-red-200">Background scan failed. {error.message}</div> : null;
}
