import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import i18n from '../../lib/i18n';
import { formatWeekLabel } from '../../lib/week';
import type { Schedule } from '../../types/scheduling';
import { downloadScheduleExcel, downloadSchedulePdf } from './api';
import { PlanNoteEditor } from './PlanNoteEditor';
import type { PlanReview } from './usePlanReview';

interface PlanHeaderCardProps {
  schedule: Schedule | undefined;
  review: PlanReview;
  isSuperAdmin: boolean;
  blockingCount: number;
  onApprove: () => void;
}

/**
 * The plan's name, week and status, its PDF and Excel, and the review step that comes next for
 * this user.
 */
export function PlanHeaderCard({ schedule, review, isSuperAdmin, blockingCount, onApprove }: PlanHeaderCardProps) {
  const { t } = useTranslation();

  // The plan to print, one row per person, in the UI's language.
  const pdfMutation = useMutation({ mutationFn: (id: number) => downloadSchedulePdf(id, i18n.language) });
  const excelMutation = useMutation({ mutationFn: (id: number) => downloadScheduleExcel(id, i18n.language) });

  const isEditable = schedule?.status === 'draft';
  const canSubmit = schedule?.status === 'draft' && blockingCount === 0;
  const canApprove = isSuperAdmin && schedule?.status === 'proposed' && blockingCount === 0;
  const canReject = isSuperAdmin && schedule?.status === 'proposed';
  const canUnlock = isSuperAdmin && schedule?.status === 'approved';

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          {schedule ? (
            <PlanNoteEditor schedule={schedule} />
          ) : (
            <h2 className="text-base font-extrabold text-x-brown">{t('common.loading')}</h2>
          )}
          {schedule && (
            <div className="mt-1 flex items-center gap-2">
              <span className="text-xs text-slate-400">{formatWeekLabel(schedule.week_start_date)}</span>
              <Badge tone={schedule.status === 'approved' ? 'success' : schedule.status === 'proposed' ? 'info' : 'neutral'}>
                {schedule.status}
              </Badge>
              {!isEditable && schedule.status !== 'proposed' && (
                <span className="text-xs text-slate-400">
                  <i className="fa-solid fa-lock mr-1" />
                  {t('scheduling.locked')}
                </span>
              )}
            </div>
          )}
          {schedule?.rejection_note && (
            <p className="mt-2 max-w-md rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800">
              <strong>{t('scheduling.sent_back')}</strong> {schedule.rejection_note}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {schedule && (
            <div className="flex gap-1.5">
              <Button
                variant="secondary"
                className="px-3 py-1.5 text-xs"
                title={t('scheduling.print.pdf_title')}
                disabled={pdfMutation.isPending}
                onClick={() => pdfMutation.mutate(schedule.id)}
              >
                <i className="fa-solid fa-file-pdf mr-1.5" />
                PDF
              </Button>
              <Button
                variant="secondary"
                className="px-3 py-1.5 text-xs"
                title={t('scheduling.print.excel_title')}
                disabled={excelMutation.isPending}
                onClick={() => excelMutation.mutate(schedule.id)}
              >
                <i className="fa-solid fa-file-excel mr-1.5" />
                Excel
              </Button>
            </div>
          )}
          {blockingCount > 0 && (
            <span className="text-xs font-semibold text-rose-600">
              {t('scheduling.mandatory_unfilled', { count: blockingCount })}
            </span>
          )}
          {schedule?.status === 'draft' && (
            <Button
              disabled={!canSubmit || review.submitMutation.isPending}
              onClick={() => schedule && review.submitMutation.mutate(schedule.id)}
            >
              {t('scheduling.submit')}
            </Button>
          )}
          {canReject && (
            <Button variant="secondary" disabled={review.rejectMutation.isPending} onClick={() => review.startRejecting()}>
              {t('scheduling.reject')}
            </Button>
          )}
          {isSuperAdmin && schedule?.status === 'proposed' && (
            <Button
              disabled={!canApprove || review.approveMutation.isPending}
              onClick={onApprove}
            >
              {t('scheduling.approve')}
            </Button>
          )}
          {canUnlock && (
            <Button
              variant="secondary"
              disabled={review.unlockMutation.isPending}
              onClick={() => schedule && review.unlockMutation.mutate(schedule.id)}
            >
              {t('scheduling.unlock')}
            </Button>
          )}
        </div>
      </div>
      {review.isRejecting && (
        <div className="mt-4 border-t border-x-border pt-4">
          <label className="mb-1 block text-xs font-semibold text-slate-600">
            {t('scheduling.reject_reason_label')}
          </label>
          <textarea
            rows={2}
            className="w-full max-w-md rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={review.rejectionNote}
            onChange={(e) => review.setRejectionNote(e.target.value)}
          />
          <div className="mt-2 flex gap-2">
            <Button
              variant="danger"
              disabled={!review.rejectionNote.trim() || review.rejectMutation.isPending}
              onClick={() => schedule && review.rejectMutation.mutate({ id: schedule.id, note: review.rejectionNote.trim() })}
            >
              {t('scheduling.send_back')}
            </Button>
            <Button variant="secondary" onClick={review.cancelRejecting}>
              {t('common.cancel')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}
