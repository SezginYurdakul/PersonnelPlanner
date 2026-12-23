import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import dayjs from 'dayjs';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { EmployeeAppLayout } from '../components/layout/EmployeeAppLayout';
import { useAuth } from '../features/auth/AuthContext';
import { fetchMySchedule } from '../features/employee-schedule/api';
import { fetchMyCompanySettings } from '../features/company-settings/api';
import { NotificationPermissionPrompt } from '../features/notifications/NotificationPermissionPrompt';
import { weekStateFor } from '../features/employee-schedule/DayStatus';
import { buildDayInfo, countDays } from '../features/employee-schedule/calendarModel';
import { CalendarLegend, CalendarSidebar } from '../features/employee-schedule/CalendarSidebar';
import { MonthGrid } from '../features/employee-schedule/MonthGrid';
import { WeekView } from '../features/employee-schedule/WeekView';
import { DayDetailModal } from '../features/employee-schedule/DayDetailModal';
import type { EmployeeScheduleAssignment } from '../types/employee-schedule';
import { getMonthGridWeeks, getWeekStart, isoWeekNumber } from '../lib/week';

type CalendarView = 'month' | 'week';

const VIEW_STORAGE_KEY = 'employee-calendar-view';

// Backgrounds (week stripes, chips) are part of the information, so they print too.
const PRINT_COLORS = { printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as CSSProperties;

export function EmployeeSchedulePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const myEmployeeId = user?.employee?.id;
  const employeeName = [user?.employee?.first_name, user?.employee?.last_name].filter(Boolean).join(' ') || user?.name || '';

  const { data: companySettings } = useQuery({
    queryKey: ['my-company-settings'],
    queryFn: fetchMyCompanySettings,
  });

  const [view, setView] = useState<CalendarView>(() => (localStorage.getItem(VIEW_STORAGE_KEY) === 'week' ? 'week' : 'month'));
  // The month view moves by whole months, the week view by weeks; each keeps its own anchor.
  const [monthDate, setMonthDate] = useState<string | null>(null);
  const [weekStart, setWeekStart] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  useEffect(() => {
    if (companySettings && monthDate === null) {
      setMonthDate(dayjs().startOf('month').format('YYYY-MM-DD'));
      setWeekStart(getWeekStart(companySettings.week_start_day));
    }
  }, [companySettings, monthDate]);

  const monthWeeks = useMemo(
    () => (companySettings && monthDate ? getMonthGridWeeks(companySettings.week_start_day, dayjs(monthDate)) : []),
    [companySettings, monthDate],
  );

  const rangeStart = view === 'month' ? monthWeeks[0] : (weekStart ?? undefined);
  const rangeWeeks = view === 'month' ? monthWeeks.length : 1;

  const { data: schedule, isLoading } = useQuery({
    queryKey: ['my-schedule', rangeStart, rangeWeeks],
    queryFn: () => fetchMySchedule(rangeStart as string, rangeWeeks),
    enabled: Boolean(rangeStart),
  });

  const dayLabels = useMemo(
    () => (monthWeeks[0] ? Array.from({ length: 7 }, (_, i) => dayjs(monthWeeks[0]).add(i, 'day').format('dd')) : []),
    [monthWeeks],
  );

  // Every assignment visible to this account for the range - for a `line` or `company`
  // visibility scope this includes coworkers, so it is filtered down to "mine" before it
  // drives the calendar, and kept whole for the day popup's "who else is on this shift".
  const assignmentsByDate = useMemo(() => {
    const map = new Map<string, EmployeeScheduleAssignment[]>();
    for (const assignment of schedule?.assignments ?? []) {
      const list = map.get(assignment.work_date) ?? [];
      list.push(assignment);
      map.set(assignment.work_date, list);
    }
    return map;
  }, [schedule]);

  const myAssignmentsByDate = useMemo(() => {
    const map = new Map<string, EmployeeScheduleAssignment[]>();
    for (const [date, assignments] of assignmentsByDate) {
      map.set(
        date,
        assignments.filter((a) => a.employee.id === myEmployeeId),
      );
    }
    return map;
  }, [assignmentsByDate, myEmployeeId]);

  const infoFor = (date: string) => buildDayInfo(schedule, myAssignmentsByDate, date);
  const today = dayjs().format('YYYY-MM-DD');

  // The counts cover the period on screen: the month's own days (not the neighbouring days
  // the grid spills into), or the week's seven.
  const periodDates =
    view === 'month' && monthDate
      ? Array.from({ length: dayjs(monthDate).daysInMonth() }, (_, i) => dayjs(monthDate).add(i, 'day').format('YYYY-MM-DD'))
      : weekStart
        ? Array.from({ length: 7 }, (_, i) => dayjs(weekStart).add(i, 'day').format('YYYY-MM-DD'))
        : [];
  const counts = countDays(schedule ? periodDates : [], infoFor);

  const periodTitle =
    view === 'month'
      ? monthDate
        ? dayjs(monthDate).format('MMMM YYYY')
        : ''
      : weekStart
        ? t('dashboard.planning_calendar.week', { week: isoWeekNumber(weekStart) })
        : '';
  const periodSubtitle =
    view === 'week' && weekStart
      ? `${dayjs(weekStart).format('D MMM')} – ${dayjs(weekStart).add(6, 'day').format('D MMM YYYY')}`
      : undefined;

  function move(direction: 1 | -1) {
    if (view === 'month') {
      setMonthDate((current) => (current ? dayjs(current).add(direction, 'month').format('YYYY-MM-DD') : current));
    } else {
      setWeekStart((current) => (current ? dayjs(current).add(direction * 7, 'day').format('YYYY-MM-DD') : current));
    }
  }

  function goToToday() {
    if (!companySettings) return;
    setMonthDate(dayjs().startOf('month').format('YYYY-MM-DD'));
    setWeekStart(getWeekStart(companySettings.week_start_day));
  }

  function switchView(next: CalendarView) {
    if (next === view || !companySettings) return;
    if (next === 'week' && monthDate) {
      // The week to open: this week while looking at this month, else the month's first week.
      setWeekStart(
        dayjs(monthDate).isSame(dayjs(), 'month')
          ? getWeekStart(companySettings.week_start_day)
          : getWeekStart(companySettings.week_start_day, dayjs(monthDate)),
      );
    }
    if (next === 'month' && weekStart) {
      // A week belongs to the month its Thursday falls in, as ISO week numbering has it.
      setMonthDate(dayjs(weekStart).add(3, 'day').startOf('month').format('YYYY-MM-DD'));
    }
    localStorage.setItem(VIEW_STORAGE_KEY, next);
    setView(next);
  }

  // Through the browser's print dialog ("Save as PDF"): one landscape A4 page with just the
  // calendar, named after the employee and the period.
  function exportPdf() {
    setSelectedDate(null);
    const previousTitle = document.title;
    document.title = `${employeeName} - ${periodTitle}`;
    const pageStyle = document.createElement('style');
    pageStyle.textContent = '@page { size: A4 landscape; margin: 10mm; }';
    document.head.appendChild(pageStyle);
    const restore = () => {
      document.title = previousTitle;
      pageStyle.remove();
      window.removeEventListener('afterprint', restore);
    };
    window.addEventListener('afterprint', restore);
    window.print();
  }

  const selected = selectedDate ? infoFor(selectedDate) : null;

  return (
    <EmployeeAppLayout>
      <NotificationPermissionPrompt />

      <div
        className="mx-auto max-w-6xl overflow-hidden rounded-2xl border border-x-border bg-white shadow-sm lg:flex lg:rounded-3xl print:max-w-none print:shadow-none"
        style={PRINT_COLORS}
      >
        <CalendarSidebar
          eyebrow={t('employee_schedule.my_schedule')}
          title={periodTitle}
          subtitle={periodSubtitle}
          printName={employeeName}
          previousLabel={view === 'month' ? t('employee_schedule.previous_month') : t('employee_schedule.previous_week')}
          nextLabel={view === 'month' ? t('employee_schedule.next_month') : t('employee_schedule.next_week')}
          onPrevious={() => move(-1)}
          onNext={() => move(1)}
          counts={counts}
          loading={isLoading || !schedule}
        />

        <section className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-end gap-2 border-b border-x-border px-3 py-3 sm:justify-between sm:px-5 lg:px-6 lg:py-4 print:py-2">
            <p className="hidden text-sm text-slate-500 sm:block">
              {t('employee_nav.schedule')}
              <span className="mx-2 text-slate-300">/</span>
              <span className="font-bold text-x-brown">{t('employee_schedule.calendar_title')}</span>
            </p>
            <div className="flex items-center gap-2 print:hidden">
              <ToolbarButton onClick={goToToday}>{t('employee_schedule.today')}</ToolbarButton>
              <div className="flex overflow-hidden rounded-xl border border-x-border bg-white shadow-sm">
                {(['month', 'week'] as const).map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => switchView(option)}
                    aria-pressed={view === option}
                    className={`px-3 py-2 text-xs font-bold transition first:border-r first:border-x-border sm:px-4 ${
                      view === option ? 'bg-x-warmbg text-x-brown' : 'text-slate-500 hover:bg-x-cream hover:text-x-brown'
                    }`}
                  >
                    {option === 'month' ? t('employee_schedule.view_month') : t('employee_schedule.view_week')}
                  </button>
                ))}
              </div>
              <ToolbarButton onClick={exportPdf} title={t('employee_schedule.export_pdf')}>
                <i className="fa-solid fa-file-pdf sm:mr-1.5" />
                <span className="hidden sm:inline">{t('employee_schedule.export_pdf')}</span>
              </ToolbarButton>
            </div>
          </div>

          {view === 'month' && monthDate ? (
            <MonthGrid
              weeks={monthWeeks}
              monthDate={monthDate}
              today={today}
              dayLabels={dayLabels}
              infoFor={infoFor}
              weekStateOf={(start) => weekStateFor(schedule?.weeks ?? [], start)}
              showWeekStates={Boolean(schedule)}
              onSelect={setSelectedDate}
            />
          ) : view === 'week' && weekStart ? (
            <WeekView weekStart={weekStart} today={today} infoFor={infoFor} onSelect={setSelectedDate} />
          ) : null}

          {/* On paper the sidebar has no room for the legend, so it goes under the calendar. */}
          <div className="hidden px-3 pb-3 print:block">
            <CalendarLegend />
          </div>
        </section>
      </div>

      <div className="mx-auto mt-4 max-w-6xl lg:hidden print:hidden">
        <CalendarLegend />
      </div>

      {selectedDate && selected && (
        <DayDetailModal
          date={selectedDate}
          info={selected}
          dayAssignments={assignmentsByDate.get(selectedDate) ?? []}
          myEmployeeId={myEmployeeId}
          isToday={selectedDate === today}
          onClose={() => setSelectedDate(null)}
        />
      )}
    </EmployeeAppLayout>
  );
}

function ToolbarButton({ onClick, title, children }: { onClick: () => void; title?: string; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="rounded-xl border border-x-border bg-white px-3 py-2 text-xs font-bold text-x-brown shadow-sm transition hover:bg-x-warmbg sm:px-4"
    >
      {children}
    </button>
  );
}
