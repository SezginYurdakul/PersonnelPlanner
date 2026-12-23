import { useTranslation } from 'react-i18next';
import type { ApprovalError } from './usePlanReview';

/**
 * Why a plan could not be approved: mandatory stations without anyone, or people who are on
 * leave or ill - the latter can be sent back with that as the reason.
 */
export function ApprovalErrorPanel({ error, onReject }: { error: ApprovalError; onReject: (note: string) => void }) {
  const { t } = useTranslation();

  return (
    <div className="rounded-2xl border border-rose-300 bg-rose-50 p-4">
      <h3 className="mb-2 text-sm font-extrabold text-rose-800">{error.message}</h3>
      <ul className="space-y-1 text-xs text-rose-700">
        {error.blockingSlots.map((slot, i) => (
          <li key={i}>
            {/* slot.line is null for a line-independent role (Shift Lead, or a
                company-wide secondary task) - it covers the whole shift, not one line. */}
            {slot.role.name} — {slot.line?.name ?? 'Cross-line'} — {slot.work_date}
          </li>
        ))}
      </ul>
      {error.leaveConflicts.length > 0 && (
        <div className="mt-3 border-t border-rose-200 pt-3">
          <ul className="space-y-1 text-xs text-rose-700">
            {error.leaveConflicts.map((conflict) => (
              <li key={conflict.assignment_id}>
                {conflict.employee.first_name} {conflict.employee.last_name} —{' '}
                {conflict.reason === 'sick_notice' ? t('scheduling.conflict.sick') : t('scheduling.conflict.leave')} —{' '}
                {conflict.role?.name ?? t('scheduling.cross_line')} — {conflict.work_date}
              </li>
            ))}
          </ul>
          <button
            type="button"
            className="mt-2 text-xs font-semibold text-rose-700 underline hover:text-rose-900"
            onClick={() => {
              const names = error.leaveConflicts
                .map(
                  (c) =>
                    `${c.employee.first_name} ${c.employee.last_name} (${c.work_date}, ${c.role?.name ?? t('scheduling.cross_line')})`,
                )
                .join(', ');
              onReject(t('scheduling.conflict.reject_note', { names }));
            }}
          >
            {t('scheduling.conflict.reject_with_reason')}
          </button>
        </div>
      )}
    </div>
  );
}
