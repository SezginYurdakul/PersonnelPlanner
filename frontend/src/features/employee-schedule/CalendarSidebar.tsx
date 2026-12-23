import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { SlotType } from '../../types/lines';
import { SLOT_STYLES, UNPLANNED_BACKGROUND, type DayCounts } from './calendarModel';

/**
 * The calendar's left panel: the period being shown with its navigation, the period's work
 * days / days off / leave, and (on wide screens) the legend. On a phone it sits above the
 * grid with the three counts side by side, and the legend moves below the grid.
 */
export function CalendarSidebar({
  eyebrow,
  title,
  subtitle,
  printName,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  counts,
  loading,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  printName: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
  counts: DayCounts;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const planned = counts.work + counts.off;

  return (
    <aside className="flex flex-col gap-4 bg-gradient-to-b from-x-brown to-x-brown-dark p-4 text-white sm:p-5 lg:w-80 lg:shrink-0 lg:gap-5 lg:p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-x-gold/80">{eyebrow}</p>
          <h1 className="mt-1 text-2xl font-extrabold leading-tight first-letter:uppercase lg:text-[1.4rem]">{title}</h1>
          {subtitle && <p className="mt-0.5 text-xs font-medium text-white/60">{subtitle}</p>}
          <p className="mt-1 hidden text-xs font-semibold text-white/70 print:block">{printName}</p>
        </div>
        <div className="flex shrink-0 gap-1.5 print:hidden">
          <NavButton icon="fa-chevron-left" label={previousLabel} onClick={onPrevious} />
          <NavButton icon="fa-chevron-right" label={nextLabel} onClick={onNext} />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-3">
        <StatCard
          icon="fa-briefcase"
          tone="bg-x-gold/25 text-amber-800"
          value={counts.work}
          label={t('employee_schedule.stats_work_days')}
          loading={loading}
          progress={planned > 0 ? counts.work / planned : 0}
        />
        <StatCard icon="fa-mug-hot" tone="bg-slate-100 text-slate-600" value={counts.off} label={t('employee_schedule.stats_days_off')} loading={loading} />
        <StatCard icon="fa-umbrella-beach" tone="bg-emerald-100 text-emerald-700" value={counts.leave} label={t('employee_schedule.stats_leave_days')} loading={loading} />
      </div>

      <div className="hidden border-t border-white/10 pt-5 lg:block print:hidden">
        <CalendarLegend dark />
      </div>
    </aside>
  );
}

function NavButton({ icon, label, onClick }: { icon: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="flex h-9 w-9 items-center justify-center rounded-lg bg-white text-x-brown shadow-sm transition hover:bg-x-warmbg focus:outline-none focus-visible:ring-2 focus-visible:ring-x-gold"
    >
      <i className={`fa-solid ${icon} text-xs`} />
    </button>
  );
}

function StatCard({
  icon,
  tone,
  value,
  label,
  loading,
  progress,
}: {
  icon: string;
  tone: string;
  value: number;
  label: string;
  loading: boolean;
  progress?: number;
}) {
  return (
    <div className="rounded-2xl bg-white p-3 text-x-brown shadow-sm lg:p-4">
      <div className="flex items-center gap-2 lg:gap-3">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs lg:h-9 lg:w-9 lg:text-sm ${tone}`}>
          <i className={`fa-solid ${icon}`} />
        </span>
        <span className="text-xl font-extrabold leading-none lg:text-2xl">{loading ? '–' : value}</span>
      </div>
      <p className="mt-2 truncate text-[10px] font-bold uppercase tracking-wide text-slate-500 lg:text-[11px]">{label}</p>
      {progress !== undefined && (
        <div className="mt-2 hidden h-1.5 overflow-hidden rounded-full bg-slate-100 lg:block">
          <div className="h-full rounded-full bg-x-gold transition-all" style={{ width: `${Math.round(progress * 100)}%` }} />
        </div>
      )}
    </div>
  );
}

export function CalendarLegend({ dark = false }: { dark?: boolean }) {
  const { t } = useTranslation();

  const items: { label: string; swatch: ReactNode }[] = [
    ...(Object.keys(SLOT_STYLES) as SlotType[]).map((slot) => ({
      label: t(`shift_pattern_groups.slot.${slot}`),
      swatch: (
        <Swatch className={SLOT_STYLES[slot].chip}>
          <i className={`fa-solid ${SLOT_STYLES[slot].icon}`} />
        </Swatch>
      ),
    })),
    {
      label: t('employee_schedule.day_off'),
      swatch: (
        <Swatch className="bg-slate-100 text-slate-500">
          <i className="fa-solid fa-mug-hot" />
        </Swatch>
      ),
    },
    {
      label: t('employee_schedule.on_leave'),
      swatch: (
        <Swatch className="bg-emerald-100 text-emerald-700">
          <i className="fa-solid fa-umbrella-beach" />
        </Swatch>
      ),
    },
    {
      label: t('employee_schedule.legend_notice'),
      swatch: (
        <Swatch className="bg-rose-100 text-rose-600">
          <i className="fa-solid fa-notes-medical" />
        </Swatch>
      ),
    },
    {
      label: t('employee_schedule.not_planned'),
      swatch: <span className="h-5 w-5 shrink-0 rounded-md border border-slate-200" style={UNPLANNED_BACKGROUND} />,
    },
    {
      label: t('employee_schedule.plan_updating'),
      swatch: (
        <Swatch className="bg-amber-100 text-amber-600">
          <i className="fa-solid fa-arrows-rotate" />
        </Swatch>
      ),
    },
  ];

  return (
    <div className={dark ? 'rounded-2xl border border-white/10 bg-white/5 p-4' : 'rounded-2xl border border-x-border bg-white p-4 shadow-sm'}>
      <p className={`mb-3 text-[10px] font-bold uppercase tracking-[0.2em] ${dark ? 'text-white/50' : 'text-slate-400'}`}>
        {t('employee_schedule.legend')}
      </p>
      <ul className={`grid gap-x-4 gap-y-2.5 text-xs font-medium ${dark ? 'grid-cols-1 text-white/85' : 'grid-cols-2 text-slate-600 sm:grid-cols-3 print:grid-cols-4'}`}>
        {items.map((item) => (
          <li key={item.label} className="flex min-w-0 items-center gap-2">
            {item.swatch}
            <span className="leading-tight">{item.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Swatch({ className, children }: { className: string; children: ReactNode }) {
  return <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[9px] ${className}`}>{children}</span>;
}
