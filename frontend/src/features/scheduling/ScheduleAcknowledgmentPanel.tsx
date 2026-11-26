import { useQuery } from '@tanstack/react-query';
import { fetchScheduleAcknowledgments } from '../schedule-acknowledgments/api';
import { useTranslation } from 'react-i18next';

/**
 * Who has confirmed seeing this schedule's current version (user-confirmed requirement) -
 * shown for any approved schedule, not just corrections (version 1 just shows nobody needed
 * to acknowledge anything yet, which is itself useful confirmation nothing is pending).
 */
export function ScheduleAcknowledgmentPanel({ scheduleId, version }: { scheduleId: number; version: number }) {
  const { t } = useTranslation();
  const { data: statuses } = useQuery({
    queryKey: ['schedule-acknowledgments', scheduleId, version],
    queryFn: () => fetchScheduleAcknowledgments(scheduleId),
  });

  if (!statuses || statuses.length === 0) {
    return null;
  }

  const acknowledgedCount = statuses.filter((s) => s.acknowledged).length;
  const notYet = statuses.filter((s) => !s.acknowledged);

  return (
    <div className="rounded-2xl border border-x-border bg-white p-4">
      <h3 className="mb-2 text-sm font-extrabold text-x-brown">
        {t('scheduling.ack.title', { version, confirmed: acknowledgedCount, total: statuses.length })}
      </h3>
      {notYet.length > 0 ? (
        <p className="text-xs text-slate-500">
          {t('scheduling.ack.not_yet', {
            names: notYet.map((s) => `${s.employee.first_name} ${s.employee.last_name}`).join(', '),
          })}
        </p>
      ) : (
        <p className="text-xs text-emerald-700">{t('scheduling.ack.everyone')}</p>
      )}
    </div>
  );
}
