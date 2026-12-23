import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { RuleResult, Schedule, ShiftAssignment } from '../../types/scheduling';
import { createAssignment, deleteAssignment, moveAssignment, updateAssignment } from './api';

/**
 * Changing who works where in a plan. Every change answers with the work-time rules it breaks,
 * kept here per assignment until that assignment changes again or is removed.
 */
export function useAssignmentMutations(
  scheduleId: number,
  { onCreated, onDeleted }: { onCreated: () => void; onDeleted: () => void },
) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [violations, setViolations] = useState<{ employeeName: string; message: string; assignmentId: number }[]>([]);
  // Surfaced when dragging an unfilled/open slot onto a person fails backend validation
  // (e.g. "requires an overlapping station assignment") - unlike picking from the ranked
  // candidate list, a drag-drop assign has no pre-check, so this is the only feedback path.
  const [assignError, setAssignError] = useState<string | null>(null);

  function applyMutationResult(assignment: ShiftAssignment, ruleResults: RuleResult[]) {
    queryClient.setQueryData(['schedule-plan', scheduleId], (prev: Schedule | null | undefined) => {
      if (!prev) return prev;
      const others = (prev.assignments ?? []).filter((a) => a.id !== assignment.id);
      return { ...prev, assignments: [...others, assignment] };
    });

    const employeeName = `${assignment.employee.first_name} ${assignment.employee.last_name}`;
    const newViolations = ruleResults
      .filter((r) => r.status === 'violation')
      .map((r) => ({ employeeName, message: r.message ?? '', assignmentId: assignment.id }));

    setViolations((prev) => [...prev.filter((v) => v.assignmentId !== assignment.id), ...newViolations]);

    // `unfilled_slots` is a snapshot the backend only reconciles against current
    // assignments when it re-renders ScheduleResource (see ScheduleResource::
    // reconciledUnfilledSlots()) - the optimistic merge above updates `assignments` but not
    // that snapshot, so without a refetch a slot just filled by hand would keep showing its
    // stale "Unfilled" badge (and stay clickable, allowing a second person on top of it).
    queryClient.invalidateQueries({ queryKey: ['schedule-plan', scheduleId] });
  }

  const moveMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof moveAssignment>[1] }) =>
      moveAssignment(id, payload),
    onSuccess: (result) => applyMutationResult(result.assignment, result.rule_results),
  });

  const updateTimeMutation = useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Parameters<typeof updateAssignment>[1] }) =>
      updateAssignment(id, payload),
    onSuccess: (result) => applyMutationResult(result.assignment, result.rule_results),
  });

  const createMutation = useMutation({
    mutationFn: createAssignment,
    onSuccess: (result) => {
      applyMutationResult(result.assignment, result.rule_results);
      setAssignError(null);
      onCreated();
    },
    onError: (error: unknown) => {
      const axiosError = error as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } };
      const data = axiosError.response?.data;
      const firstFieldError = data?.errors ? Object.values(data.errors)[0]?.[0] : undefined;
      setAssignError(firstFieldError ?? data?.message ?? t('scheduling.assign_failed'));
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAssignment,
    onSuccess: (_data, id) => {
      queryClient.setQueryData(['schedule-plan', scheduleId], (prev: Schedule | null | undefined) => {
        if (!prev) return prev;
        return { ...prev, assignments: (prev.assignments ?? []).filter((a) => a.id !== id) };
      });
      setViolations((prev) => prev.filter((v) => v.assignmentId !== id));
      onDeleted();
      // Removing the sole person off a slot can turn it back into a genuinely unfilled
      // one - only the backend's reconciledUnfilledSlots() knows that, so refetch.
      queryClient.invalidateQueries({ queryKey: ['schedule-plan', scheduleId] });
    },
  });

  return {
    createMutation,
    moveMutation,
    updateTimeMutation,
    deleteMutation,
    violations,
    assignError,
    dismissAssignError: () => setAssignError(null),
  };
}
