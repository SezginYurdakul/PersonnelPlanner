import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import type { Line, SchedulingRole, SlotType } from '../../types/lines';
import type { RankingMode } from '../../types/scheduling';
import { GenerateRoleShifts, GenerateScopeCard, GenerateSlotGrid } from './GenerateShiftGrids';
import { SLOT_ROWS, roleSlotKey } from './roleSlots';
import { INDEPENDENT_SCOPE, shiftSummary, type DaySlots, type GenerateScope } from './useGenerateScope';
import type { SuggestionRunState } from './useSuggestionRun';

interface GenerateSuggestionCardProps {
  days: string[];
  activeLines: Line[];
  scope: GenerateScope;
  run: SuggestionRunState;
  rankingMode: RankingMode;
  onRankingModeChange: (mode: RankingMode) => void;
  onGenerate: () => void;
}

/**
 * The generate form: which lines, days, shifts, stations and tasks the planner fills in.
 */
export function GenerateSuggestionCard({
  days,
  activeLines,
  scope,
  run,
  rankingMode,
  onRankingModeChange,
  onGenerate,
}: GenerateSuggestionCardProps) {
  const { t } = useTranslation();

  // One line, or the line-independent roles: its day x shift grid and its stations and tasks.
  function scopeCard(options: {
    key: number | typeof INDEPENDENT_SCOPE;
    title: string;
    daySlots: DaySlots;
    roles: SchedulingRole[];
    runs: (isoDay: number, slotType: SlotType) => boolean;
    onSlotChange: (isoDay: number, slotType: SlotType, included: boolean) => void;
  }) {
    const { key, title, daySlots, roles, runs, onSlotChange } = options;

    return (
      <GenerateScopeCard key={key} title={title} independent={key === INDEPENDENT_SCOPE} summary={shiftSummary(daySlots)}>
        <div className="overflow-x-auto px-4 py-3">
          <GenerateSlotGrid
            days={days}
            rows={SLOT_ROWS}
            isChecked={(isoDay, slotType) => slotType !== null && runs(isoDay, slotType)}
            onChange={(isoDay, slotType, checked) => slotType && onSlotChange(isoDay, slotType, checked)}
          />
        </div>
        <GenerateRoleShifts
          days={days}
          roles={roles}
          isRunning={runs}
          excludedKeys={scope.roleSlotExclusions}
          onChange={(roleId, isoDay, slotType, included) =>
            scope.setRoleSlotIncluded(roleSlotKey(roleId, isoDay, slotType), included)
          }
          expanded={scope.expandedScopes.includes(key)}
          onExpandedChange={(expanded) => scope.setScopeExpanded(key, expanded)}
        />
      </GenerateScopeCard>
    );
  }

  return (
    <Card>
      <h3 className="mb-3 text-sm font-extrabold text-x-brown">{t('scheduling.generate.title')}</h3>
      <div className="flex flex-wrap items-end gap-4">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">{t('nav.lines')}</label>
          {/* A native <select multiple> requires Ctrl/Cmd+click to pick more than one
              option, which most people never discover - a plain click just replaces
              the whole selection with one line. Checkboxes make "pick several" obvious. */}
          <div className="flex min-w-[160px] flex-col gap-1.5 rounded border border-slate-300 px-3 py-2 text-sm">
            {activeLines.map((line) => (
              <label key={line.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={scope.selectedLineIds.includes(line.id)}
                  onChange={(e) => scope.setLineSelected(line.id, e.target.checked)}
                />
                {line.name}
              </label>
            ))}
            {scope.independentRoles.length > 0 && (
              <label className="flex items-center gap-2 border-t border-slate-200 pt-1.5">
                <input
                  type="checkbox"
                  checked={scope.independentSelected}
                  onChange={(e) => scope.setIndependentIncluded(e.target.checked)}
                />
                {t('scheduling.line_independent')}
              </label>
            )}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-600">{t('scheduling.ranking')}</label>
          <select
            className="rounded border border-slate-300 px-2 py-1.5 text-sm"
            value={rankingMode}
            onChange={(e) => onRankingModeChange(e.target.value as RankingMode)}
          >
            <option value="fair">{t('scheduling.ranking_fair')}</option>
            <option value="cost">{t('scheduling.ranking_cost')}</option>
          </select>
        </div>
        <Button disabled={scope.selectedLineIds.length === 0 || run.isGenerating} onClick={onGenerate}>
          {run.isGenerating ? t('scheduling.generate.running') : t('scheduling.generate.title')}
        </Button>
      </div>

      {run.isGenerating && (
        <p className="mt-2 text-xs text-slate-500">
          {run.isRunning ? t('scheduling.generate.running_help') : t('scheduling.generate.waiting_help')}
        </p>
      )}

      {run.error !== null && <p className="mt-2 text-xs text-red-600">{run.error}</p>}

      {scope.selectedLineIds.length > 0 && (
        <div className="mt-4 space-y-4">
          <label className="block text-xs font-semibold text-slate-600">{t('scheduling.generate.days_shifts')}</label>
          {scope.selectedLineIds.map((lineId) =>
            scopeCard({
              key: lineId,
              title: activeLines.find((l) => l.id === lineId)?.name ?? `Line ${lineId}`,
              daySlots: scope.lineDaySlots[lineId] ?? {},
              roles: scope.scopeRoles(lineId),
              runs: (isoDay, slotType) => scope.lineRuns(lineId, isoDay, slotType),
              onSlotChange: (isoDay, slotType, included) => scope.setLineSlot(lineId, isoDay, slotType, included),
            }),
          )}

          {scope.independentSelected &&
            scope.independentRoles.length > 0 &&
            scopeCard({
              key: INDEPENDENT_SCOPE,
              title: t('scheduling.line_independent'),
              daySlots: scope.independentDaySlots,
              roles: scope.independentRoles,
              runs: scope.independentRuns,
              onSlotChange: scope.setIndependentSlot,
            })}
        </div>
      )}
    </Card>
  );
}
