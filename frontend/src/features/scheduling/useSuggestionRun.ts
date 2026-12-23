import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { fetchSuggestionRun, startSuggestionRun } from './api';

/**
 * Starts a generate run for a plan and follows it; a completed run's plan replaces the one on
 * screen.
 */
export function useSuggestionRun(scheduleId: number) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();

  // Generate queues a run on the server (the planner takes minutes, longer than a proxied
  // request may stay open); the run is polled until it completes or fails.
  const [suggestionRunId, setSuggestionRunId] = useState<string | null>(null);

  const generateMutation = useMutation({
    mutationFn: startSuggestionRun,
    onMutate: () => setSuggestionRunId(null),
    onSuccess: (run) => setSuggestionRunId(run.id),
  });

  const suggestionRunQuery = useQuery({
    queryKey: ['suggestion-run', suggestionRunId],
    queryFn: async () => {
      const run = await fetchSuggestionRun(suggestionRunId as string);
      if (run.status === 'completed' && run.schedule) {
        queryClient.setQueryData(['schedule-plan', scheduleId], run.schedule);
        setSuggestionRunId(null);
      }
      return run;
    },
    enabled: suggestionRunId !== null,
    refetchInterval: (query) =>
      query.state.data?.status === 'completed' || query.state.data?.status === 'failed' ? false : 3000,
    refetchOnWindowFocus: false,
  });

  const isGenerating =
    generateMutation.isPending ||
    (suggestionRunId !== null &&
      !suggestionRunQuery.isError &&
      suggestionRunQuery.data?.status !== 'failed');

  const generateFailure = generateMutation.isError
    ? generateMutation.error
    : suggestionRunQuery.isError
      ? suggestionRunQuery.error
      : null;
  const generateError =
    generateFailure !== null
      ? ((generateFailure as { response?: { data?: { message?: string } } }).response?.data?.message ??
        t('scheduling.generate_failed'))
      : suggestionRunQuery.data?.status === 'failed'
        ? (suggestionRunQuery.data.message ?? t('scheduling.generate_failed'))
        : null;

  return {
    start: generateMutation.mutate,
    isGenerating,
    isRunning: suggestionRunQuery.data?.status === 'running',
    error: generateError,
  };
}

export type SuggestionRunState = ReturnType<typeof useSuggestionRun>;
