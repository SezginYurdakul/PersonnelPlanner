import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import type { EmployeeScheduleAssignment } from '../../types/employee-schedule';
import type { DayInfo } from './calendarModel';
import { DayStatus } from './DayStatus';

/**
 * A day's detail: its status, and for each of the employee's own shifts who leads that shift
 * and who else works it (a shift lead's assignment carries a real line_id purely to resolve
 * hours, so leads are matched on work_date + shift_pattern only, never on line).
 */
export function DayDetailModal({
  date,
  info,
  dayAssignments,
  myEmployeeId,
  isToday,
  onClose,
}: {
  date: string;
  info: DayInfo;
  dayAssignments: EmployeeScheduleAssignment[];
  myEmployeeId: number | undefined;
  isToday: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation();

  const shiftGroups = info.mine
    .filter((mine) => mine.shift_pattern)
    .map((mine) => {
      const coworkers = dayAssignments.filter(
        (a) =>
          a.employee.id !== myEmployeeId &&
          a.role?.attachment_type !== 'shift_lead' &&
          a.line?.id === mine.line?.id &&
          a.shift_pattern?.id === mine.shift_pattern?.id,
      );
      const leadsById = new Map<number, EmployeeScheduleAssignment>();
      for (const a of dayAssignments) {
        if (a.role?.attachment_type === 'shift_lead' && a.shift_pattern?.id === mine.shift_pattern?.id) {
          leadsById.set(a.employee.id, a);
        }
      }
      return { mine, coworkers, leads: Array.from(leadsById.values()) };
    });

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-4 sm:items-center print:hidden" onClick={onClose}>
      <div
        className="max-h-[80vh] w-full max-w-sm overflow-y-auto rounded-2xl border border-x-border bg-white p-4 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-x-brown first-letter:uppercase">
            {dayjs(date).format('dddd D MMMM')}
            {isToday && (
              <span className="ml-2 rounded-full bg-x-gold px-2 py-0.5 text-[10px] font-bold text-x-brown">{t('employee_schedule.today')}</span>
            )}
          </h3>
          <button type="button" onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <DayStatus assignments={info.mine} onLeave={info.onLeave} notice={info.notice} weekState={info.weekState} />

        {shiftGroups.map((group, index) => (
          <div key={group.mine.id} className={index === 0 ? 'mt-4 border-t border-x-border pt-3' : 'mt-3 border-t border-x-border pt-3'}>
            {group.mine.shift_pattern && (
              <p className="mb-2 text-[10px] font-bold uppercase tracking-wide text-slate-400">
                {group.mine.line?.name} · {t(`shift_pattern_groups.slot.${group.mine.shift_pattern.slot_type}`)}
              </p>
            )}

            <div className="mb-2">
              <p className="mb-1 text-xs font-bold text-slate-500">{t('employee_schedule.shift_leads')}</p>
              {group.leads.length > 0 ? (
                <ul className="space-y-0.5">
                  {group.leads.map((lead) => (
                    <li key={lead.employee.id} className="text-sm text-x-brown">
                      <i className="fa-solid fa-star mr-1.5 text-x-gold-dark" />
                      {lead.employee.first_name} {lead.employee.last_name}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">{t('employee_schedule.no_data')}</p>
              )}
            </div>

            <div>
              <p className="mb-1 text-xs font-bold text-slate-500">{t('employee_schedule.also_working')}</p>
              {group.coworkers.length > 0 ? (
                <ul className="space-y-0.5">
                  {group.coworkers.map((coworker) => (
                    <li key={coworker.id} className="flex items-center justify-between text-sm text-slate-600">
                      <span>
                        {coworker.employee.first_name} {coworker.employee.last_name}
                      </span>
                      <span className="text-slate-400">{coworker.role?.name}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-400">{t('employee_schedule.no_data')}</p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
