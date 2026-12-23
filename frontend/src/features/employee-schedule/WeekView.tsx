import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { SLOT_STYLES, dayBackground, type DayInfo } from './calendarModel';

/**
 * One week in detail as an agenda - one row per day, each with its shifts' hours, line and
 * role instead of just a start time (seven side-by-side columns would leave too little room
 * next to the sidebar).
 */
export function WeekView({
  weekStart,
  today,
  infoFor,
  onSelect,
}: {
  weekStart: string;
  today: string;
  infoFor: (date: string) => DayInfo;
  onSelect: (date: string) => void;
}) {
  const dates = Array.from({ length: 7 }, (_, i) => dayjs(weekStart).add(i, 'day').format('YYYY-MM-DD'));

  return (
    <div className="space-y-2 p-2 sm:space-y-3 sm:p-4 lg:p-6 print:space-y-1.5 print:p-3">
      {dates.map((date) => (
        <WeekDay key={date} date={date} info={infoFor(date)} isToday={date === today} onSelect={() => onSelect(date)} />
      ))}
    </div>
  );
}

function WeekDay({ date, info, isToday, onSelect }: { date: string; info: DayInfo; isToday: boolean; onSelect: () => void }) {
  const { t } = useTranslation();
  const background = dayBackground(info);
  const muted = info.kind === 'unplanned';

  return (
    <button
      type="button"
      onClick={onSelect}
      style={background.style}
      className={`flex w-full min-w-0 items-center gap-3 rounded-xl border p-3 text-left transition focus:outline-none focus-visible:ring-2 focus-visible:ring-x-gold sm:gap-5 sm:px-4 print:py-1.5 ${
        muted ? '' : 'shadow-sm hover:-translate-y-px hover:shadow-md'
      } ${isToday ? 'border-2 border-x-gold ring-2 ring-x-gold/20' : background.className}`}
    >
      <div className="flex w-12 shrink-0 flex-col items-center gap-1 sm:w-16">
        <span className={`text-[10px] font-bold uppercase tracking-wider ${muted ? 'text-slate-400' : 'text-slate-500'}`}>
          {dayjs(date).format('ddd')}
        </span>
        <span
          className={`flex h-9 w-9 items-center justify-center rounded-full text-lg font-bold ${
            isToday ? 'bg-x-gold text-x-brown shadow-sm' : muted ? 'text-slate-400' : 'text-x-brown'
          }`}
        >
          {dayjs(date).format('D')}
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:flex-wrap">
        {info.kind === 'shift' &&
          info.mine.map((assignment) => {
            const style = assignment.shift_pattern ? SLOT_STYLES[assignment.shift_pattern.slot_type] : null;
            return (
              <div key={assignment.id} className={`rounded-lg border-l-4 bg-x-cream px-3 py-2 sm:min-w-[13rem] ${style?.bar ?? 'border-l-slate-300'}`}>
                <p className="whitespace-nowrap text-[13px] font-bold text-x-brown">
                  {assignment.starts_at?.slice(0, 5)}–{assignment.ends_at?.slice(0, 5)}
                  {assignment.crosses_midnight && <span className="ml-0.5 text-[10px] font-semibold text-slate-400">+1</span>}
                </p>
                <p className="mt-0.5 break-words text-xs text-slate-500">
                  <span className="font-semibold text-slate-600">{assignment.line?.name}</span>
                  {assignment.role?.name ? ` · ${assignment.role.name}` : ''}
                </p>
              </div>
            );
          })}

        {info.kind === 'off' && (
          <StateLine icon="fa-mug-hot" className="bg-slate-100 text-slate-600" label={t('employee_schedule.day_off')} />
        )}
        {info.kind === 'leave' && (
          <StateLine icon="fa-umbrella-beach" className="bg-emerald-100 text-emerald-800" label={t('employee_schedule.on_leave')} />
        )}
        {info.kind === 'notice' && (
          <StateLine
            icon={info.notice?.type === 'sick' ? 'fa-notes-medical' : 'fa-clock'}
            className="bg-rose-100 text-rose-800"
            label={
              info.notice?.type === 'sick'
                ? t('employee_schedule.reported_sick')
                : t('employee_schedule.reported_late', { minutes: info.notice?.delay_minutes })
            }
          />
        )}
        {info.kind === 'updating' && (
          <StateLine icon="fa-arrows-rotate" className="bg-amber-100 text-amber-800" label={t('employee_schedule.plan_updating')} />
        )}
        {info.kind === 'unplanned' && (
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-400">
            <i className="fa-solid fa-hourglass-half" />
            {t('employee_schedule.not_planned')}
          </p>
        )}
      </div>
    </button>
  );
}

function StateLine({ icon, className, label }: { icon: string; className: string; label: string }) {
  return (
    <p className={`flex items-start gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold leading-snug sm:min-w-[13rem] ${className}`}>
      <i className={`fa-solid ${icon} mt-0.5`} />
      <span className="min-w-0 break-words">{label}</span>
    </p>
  );
}
