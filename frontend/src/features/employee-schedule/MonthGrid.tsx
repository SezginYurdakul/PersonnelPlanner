import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { isoWeekNumber } from '../../lib/week';
import type { EmployeeScheduleWeekState } from '../../types/employee-schedule';
import { SLOT_STYLES, WEEK_STATE_DOT, dayBackground, type DayInfo } from './calendarModel';

const COLUMNS = 'grid grid-cols-[1.75rem_repeat(7,minmax(0,1fr))] gap-1 sm:grid-cols-[2.25rem_repeat(7,minmax(0,1fr))] sm:gap-2 lg:grid-cols-[2.75rem_repeat(7,minmax(0,1fr))] lg:gap-3';

/**
 * The month as rows of week cards: the ISO week number with a dot for the week's state
 * (published / being updated / not planned), then one card per day.
 */
export function MonthGrid({
  weeks,
  monthDate,
  today,
  dayLabels,
  infoFor,
  weekStateOf,
  showWeekStates,
  onSelect,
}: {
  weeks: string[];
  monthDate: string;
  today: string;
  dayLabels: string[];
  infoFor: (date: string) => DayInfo;
  weekStateOf: (weekStart: string) => EmployeeScheduleWeekState;
  showWeekStates: boolean;
  onSelect: (date: string) => void;
}) {
  const { t } = useTranslation();

  const weekStateLabel: Record<EmployeeScheduleWeekState, string> = {
    published: t('employee_schedule.week_published'),
    updating: t('employee_schedule.plan_updating'),
    unplanned: t('employee_schedule.not_planned'),
  };

  return (
    <div>
      <div className={`${COLUMNS} border-b border-x-border bg-x-cream px-2 py-2.5 sm:px-4 lg:px-6 print:py-1.5`}>
        <div className="text-center text-[9px] font-bold uppercase tracking-wider text-slate-400 sm:text-[10px]">{t('employee_schedule.week_col')}</div>
        {dayLabels.map((label, index) => (
          <div key={index} className="text-center text-[10px] font-bold uppercase tracking-wider text-slate-500 sm:text-xs">
            {label}
          </div>
        ))}
      </div>

      <div className="space-y-1 p-2 sm:space-y-2 sm:p-4 lg:space-y-3 lg:p-6 print:space-y-1.5 print:p-3">
        {weeks.map((weekStart) => {
          const weekState = weekStateOf(weekStart);

          return (
            <div key={weekStart} className={COLUMNS}>
              <div className="flex flex-col items-center justify-center gap-1.5" title={showWeekStates ? weekStateLabel[weekState] : undefined}>
                <span className={`text-xs font-bold lg:text-sm ${weekState === 'published' ? 'text-x-brown' : 'text-slate-400'}`}>
                  {isoWeekNumber(weekStart)}
                </span>
                {showWeekStates && <span className={`h-2 w-2 rounded-full ${WEEK_STATE_DOT[weekState]}`} />}
              </div>

              {Array.from({ length: 7 }, (_, i) => dayjs(weekStart).add(i, 'day').format('YYYY-MM-DD')).map((date) => (
                <DayCard
                  key={date}
                  date={date}
                  info={infoFor(date)}
                  inMonth={dayjs(date).isSame(dayjs(monthDate), 'month')}
                  isToday={date === today}
                  onSelect={() => onSelect(date)}
                />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function DayCard({
  date,
  info,
  inMonth,
  isToday,
  onSelect,
}: {
  date: string;
  info: DayInfo;
  inMonth: boolean;
  isToday: boolean;
  onSelect: () => void;
}) {
  const background = dayBackground(info);
  const muted = info.kind === 'unplanned';

  return (
    <button
      type="button"
      onClick={onSelect}
      aria-label={dayjs(date).format('dddd D MMMM')}
      style={background.style}
      className={`flex min-h-[4rem] min-w-0 flex-col items-center justify-start gap-1.5 rounded-lg border px-0.5 pb-2 pt-2.5 transition sm:pt-3 lg:pt-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-x-gold sm:min-h-[5.25rem] sm:rounded-xl lg:min-h-[6.25rem] print:min-h-[3.6rem] print:gap-1 print:py-1 ${
        muted ? '' : 'shadow-sm hover:-translate-y-px hover:shadow-md'
      } ${isToday ? 'border-2 border-x-gold ring-2 ring-x-gold/20' : background.className} ${inMonth ? '' : 'opacity-45'}`}
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold sm:h-8 sm:w-8 sm:text-base lg:h-9 lg:w-9 lg:text-lg print:h-6 print:w-6 print:text-sm ${
          isToday ? 'bg-x-gold text-x-brown shadow-sm' : muted ? 'text-slate-400' : 'text-x-brown'
        }`}
      >
        {dayjs(date).format('D')}
      </span>
      <DayChip info={info} />
    </button>
  );
}

const CHIP = 'inline-flex max-w-full items-center gap-1 whitespace-nowrap rounded-full px-1 py-0.5 text-[10px] font-semibold leading-none sm:px-2.5 sm:py-1 sm:text-xs';

export function DayChip({ info }: { info: DayInfo }) {
  const { t } = useTranslation();

  switch (info.kind) {
    case 'shift': {
      const first = info.mine[0];
      const style = first.shift_pattern ? SLOT_STYLES[first.shift_pattern.slot_type] : null;
      return (
        <span className="flex max-w-full items-center gap-0.5">
          <span className={`${CHIP} ${style?.chip ?? 'bg-slate-100 text-slate-700'}`}>
            {style && (
              <span className="hidden sm:inline">
                <i className={`fa-solid ${style.icon} text-[10px]`} />
              </span>
            )}
            {first.starts_at?.slice(0, 5) ?? first.line?.code}
          </span>
          {info.mine.length > 1 && <span className="text-[9px] font-bold text-slate-400 sm:text-[10px]">+{info.mine.length - 1}</span>}
        </span>
      );
    }
    case 'off':
      return <span className={`${CHIP} bg-slate-100 font-bold uppercase tracking-wide text-slate-500`}>{t('employee_schedule.off_short')}</span>;
    case 'leave':
      return (
        <span className={`${CHIP} bg-emerald-100 text-emerald-700`}>
          <i className="fa-solid fa-umbrella-beach" />
          <span className="hidden lg:inline">{t('employee_schedule.leave_short')}</span>
        </span>
      );
    case 'notice':
      return (
        <span className={`${CHIP} bg-rose-100 text-rose-700`}>
          <i className={`fa-solid ${info.notice?.type === 'sick' ? 'fa-notes-medical' : 'fa-clock'}`} />
          <span className="hidden lg:inline">
            {info.notice?.type === 'sick' ? t('employee_schedule.sick_short') : t('employee_schedule.late_short')}
          </span>
        </span>
      );
    case 'updating':
      return (
        <span className={`${CHIP} bg-amber-100 text-amber-700`}>
          <i className="fa-solid fa-arrows-rotate" />
          <span className="hidden lg:inline">{t('employee_schedule.updating_short')}</span>
        </span>
      );
    default:
      return null;
  }
}
