import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import type { Schedule } from '../../types/scheduling';
import { updateSchedule } from './api';

export function PlanNoteEditor({ schedule }: { schedule: Schedule }) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [label, setLabel] = useState(schedule.label ?? '');
  const [note, setNote] = useState(schedule.note ?? '');

  const updateMutation = useMutation({
    mutationFn: () => updateSchedule(schedule.id, { label: label || undefined, note: note || undefined }),
    onSuccess: (updated) => {
      queryClient.setQueryData(['schedule-plan', schedule.id], updated);
      setIsEditing(false);
    },
  });

  if (!isEditing) {
    return (
      <button type="button" onClick={() => setIsEditing(true)} className="text-left">
        <h2 className="text-base font-extrabold text-x-brown hover:underline">{schedule.label || 'Untitled plan'}</h2>
        {schedule.note && <p className="mt-0.5 max-w-md text-xs text-slate-500">{schedule.note}</p>}
      </button>
    );
  }

  return (
    <div className="max-w-sm space-y-2">
      <input
        type="text"
        placeholder={t('scheduling.new_plan.label')}
        className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
        value={label}
        onChange={(e) => setLabel(e.target.value)}
      />
      <textarea
        rows={2}
        placeholder={t('scheduling.note')}
        className="w-full rounded border border-slate-300 px-2 py-1 text-sm"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <div className="flex gap-2">
        <Button className="px-3 py-1 text-xs" disabled={updateMutation.isPending} onClick={() => updateMutation.mutate()}>
          {t('common.save')}
        </Button>
        <Button variant="secondary" className="px-3 py-1 text-xs" onClick={() => setIsEditing(false)}>
          {t('common.cancel')}
        </Button>
      </div>
    </div>
  );
}
