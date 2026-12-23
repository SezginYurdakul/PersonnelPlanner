import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { LeaveConflict, UnfilledSlot } from '../../types/scheduling';
import { approveSchedule, rejectSchedule, submitScheduleForReview, unlockSchedule } from './api';

export interface ApprovalError {
  message: string;
  blockingSlots: UnfilledSlot[];
  leaveConflicts: LeaveConflict[];
}

/**
 * A plan's way through review: submit, approve, send back with a reason, unlock.
 */
export function usePlanReview(scheduleId: number) {
  const queryClient = useQueryClient();
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionNote, setRejectionNote] = useState('');
  const [approvalError, setApprovalError] = useState<ApprovalError | null>(null);

  const approveMutation = useMutation({
    mutationFn: approveSchedule,
    onSuccess: (updated) => {
      queryClient.setQueryData(['schedule-plan', scheduleId], updated);
      setApprovalError(null);
    },
    onError: (error: unknown) => {
      const axiosError = error as {
        response?: { data?: { message: string; blocking_slots?: UnfilledSlot[]; leave_conflicts?: LeaveConflict[] } };
      };
      if (axiosError.response?.data) {
        setApprovalError({
          message: axiosError.response.data.message,
          blockingSlots: axiosError.response.data.blocking_slots ?? [],
          leaveConflicts: axiosError.response.data.leave_conflicts ?? [],
        });
      }
    },
  });

  const submitMutation = useMutation({
    mutationFn: submitScheduleForReview,
    onSuccess: (updated) => queryClient.setQueryData(['schedule-plan', scheduleId], updated),
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, note }: { id: number; note: string }) => rejectSchedule(id, note),
    onSuccess: (updated) => {
      queryClient.setQueryData(['schedule-plan', scheduleId], updated);
      setIsRejecting(false);
      setRejectionNote('');
    },
  });

  const unlockMutation = useMutation({
    mutationFn: (id: number) => unlockSchedule(id),
    onSuccess: (updated) => queryClient.setQueryData(['schedule-plan', scheduleId], updated),
  });

  function startRejecting(note?: string) {
    if (note !== undefined) setRejectionNote(note);
    setIsRejecting(true);
  }

  return {
    submitMutation,
    approveMutation,
    rejectMutation,
    unlockMutation,
    approvalError,
    isRejecting,
    startRejecting,
    cancelRejecting: () => setIsRejecting(false),
    rejectionNote,
    setRejectionNote,
  };
}

export type PlanReview = ReturnType<typeof usePlanReview>;
