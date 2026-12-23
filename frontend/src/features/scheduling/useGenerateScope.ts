import { useEffect, useState } from 'react';
import type { SchedulingRole, SlotType } from '../../types/lines';
import type { GenerateSuggestionPayload, LineSlotExclusion, RoleSlotExclusion, Schedule } from '../../types/scheduling';
import { roleCellRuns, roleSlotKey, roleSlotRows } from './roleSlots';

// The order the backend's generate() fills slots in; the screen shows SLOT_ROWS' order.
const SLOT_TYPES: SlotType[] = ['day', 'afternoon', 'night'];

const ISO_DAYS = [1, 2, 3, 4, 5, 6, 7];

export const INDEPENDENT_SCOPE = 'independent';

// isoDayOfWeek(1-7) -> the slot types that run that day.
export type DaySlots = Record<number, SlotType[]>;

// A freshly selected line's grid: everything on.
function allDaySlots(): DaySlots {
  return Object.fromEntries(ISO_DAYS.map((iso) => [iso, [...SLOT_TYPES]]));
}

function withSlot(daySlots: DaySlots, isoDay: number, slotType: SlotType, included: boolean): DaySlots {
  const slots = daySlots[isoDay] ?? [];
  return { ...daySlots, [isoDay]: included ? [...slots, slotType] : slots.filter((s) => s !== slotType) };
}

// "19 of 21 shifts" for a line's (or the line-independent) grid.
export function shiftSummary(daySlots: DaySlots): string {
  const running = Object.values(daySlots).reduce((sum, slots) => sum + slots.length, 0);
  return `${running} of ${7 * SLOT_TYPES.length} shifts`;
}

/**
 * What the next generate run plans: the ticked lines with their days and shifts, the stations
 * and tasks left out, and the line-independent roles.
 */
export function useGenerateScope(scheduleId: number, schedule: Schedule | undefined, allRoles: SchedulingRole[] | undefined) {
  const [selectedLineIds, setSelectedLineIds] = useState<number[]>([]);
  // lineId -> isoDayOfWeek(1-7) -> included slot types. A freshly selected line defaults
  // every day to all three slot types (today's "everything on" behavior); unchecking a
  // cell there is what produces this one generate run's line_slot_exclusions.
  const [lineDaySlots, setLineDaySlots] = useState<Record<number, DaySlots>>({});
  // roleSlotKey()s of the station/task shifts unticked under a line's grid (or the
  // line-independent one) - this run's role_slot_exclusions. Ticking a line, or one of its
  // cells, ticks its stations and tasks there again.
  const [roleSlotExclusions, setRoleSlotExclusions] = useState<string[]>([]);
  // The line-independent roles (shift leading, company-wide tasks) as one more "line": on
  // by default, so a new week never loses its leads by accident. Its unchecked cells go out
  // as role_slot_exclusions for each of those roles.
  const [independentSelected, setIndependentSelected] = useState(true);
  const [independentDaySlots, setIndependentDaySlots] = useState<DaySlots>(allDaySlots);
  // Whose "Stations & tasks" list is open: a line id, or INDEPENDENT_SCOPE.
  const [expandedScopes, setExpandedScopes] = useState<(number | typeof INDEPENDENT_SCOPE)[]>([]);

  // Restores the "Lines" checkboxes and each line's day/shift grid from this schedule's
  // last "Generate Suggestion" run (generated_scope) - without this, reopening an already-
  // generated plan always came back with every line unchecked and, the moment you re-checked
  // one, every day/shift defaulted back to fully selected, silently discarding whichever
  // days you'd deliberately excluded last time (e.g. "don't generate Fri/Sat"). Keyed by
  // scheduleId (not the schedule object itself) so this only runs once per schedule opened,
  // not on every background refetch afterward - a manual change mid-session must never be
  // clobbered by a refetch triggered by, say, editing an assignment.
  const [restoredForScheduleId, setRestoredForScheduleId] = useState<number | null>(null);

  useEffect(() => {
    if (!schedule || restoredForScheduleId === scheduleId) return;

    const scope = schedule.generated_scope;
    // The line-independent grid is read back from its roles' exclusions, which needs them.
    if (scope?.role_slot_exclusions?.length && !allRoles) return;

    if (scope) {
      const roleExclusionKeys = (scope.role_slot_exclusions ?? []).map((e) =>
        roleSlotKey(e.role_id, e.day_of_week, e.slot_type),
      );
      setRoleSlotExclusions(roleExclusionKeys);

      // A cell of the line-independent grid was on when any of its roles ran there - the
      // shift-bound ones decide, or the flexible ones when there are no others.
      const independent = (allRoles ?? []).filter((r) => r.is_active && r.line === null);
      const shiftBound = independent.filter((r) => r.attachment_type !== 'flexible');
      const deciding = shiftBound.length > 0 ? shiftBound : independent;
      const independentSlots = Object.fromEntries(
        ISO_DAYS.map((iso) => [
          iso,
          SLOT_TYPES.filter((slotType) =>
            deciding.some(
              (r) =>
                !roleExclusionKeys.includes(
                  roleSlotKey(r.id, iso, r.attachment_type === 'flexible' ? null : slotType),
                ),
            ),
          ),
        ]),
      );
      const anyOn = Object.values(independentSlots).some((slots) => slots.length > 0);
      const nothingLeftOut = roleExclusionKeys.length === 0;
      setIndependentSelected(nothingLeftOut || anyOn);
      setIndependentDaySlots(!nothingLeftOut && anyOn ? independentSlots : allDaySlots());

      const exclusionSet = new Set(
        (scope.line_slot_exclusions ?? []).map((e) => `${e.line_id}|${e.day_of_week}|${e.slot_type}`),
      );

      setSelectedLineIds(scope.line_ids);
      setLineDaySlots(
        Object.fromEntries(
          scope.line_ids.map((lineId) => [
            lineId,
            Object.fromEntries(
              ISO_DAYS.map((iso) => [
                iso,
                SLOT_TYPES.filter((slotType) => !exclusionSet.has(`${lineId}|${iso}|${slotType}`)),
              ]),
            ),
          ]),
        ),
      );
    }

    setRestoredForScheduleId(scheduleId);
  }, [schedule, scheduleId, restoredForScheduleId, allRoles]);

  // The active stations, then tasks, of one line - or the line-independent ones (null).
  function scopeRoles(lineId: number | null) {
    return (allRoles ?? [])
      .filter((r) => r.is_active && (r.line?.id ?? null) === lineId)
      .sort((a, b) => Number(a.role_kind !== 'station') - Number(b.role_kind !== 'station'));
  }

  const independentRoles = scopeRoles(null);

  function independentRuns(isoDay: number, slotType: SlotType): boolean {
    return independentSelected && (independentDaySlots[isoDay] ?? []).includes(slotType);
  }

  function setRoleSlotIncluded(key: string, included: boolean) {
    setRoleSlotExclusions((prev) => (included ? prev.filter((k) => k !== key) : [...prev, key]));
  }

  // Ticks these roles again, on one day and shift (a flexible role's whole day) or (no
  // cell) everywhere.
  function includeRoles(roles: SchedulingRole[], cell?: { isoDay: number; slotType: SlotType }) {
    const prefixes = roles.map((r) =>
      cell ? roleSlotKey(r.id, cell.isoDay, r.attachment_type === 'flexible' ? null : cell.slotType) : `${r.id}|`,
    );
    setRoleSlotExclusions((prev) => prev.filter((key) => !prefixes.some((prefix) => key.startsWith(prefix))));
  }

  function setScopeExpanded(scope: number | typeof INDEPENDENT_SCOPE, expanded: boolean) {
    setExpandedScopes((prev) => (expanded ? [...prev, scope] : prev.filter((s) => s !== scope)));
  }

  function lineRuns(lineId: number, isoDay: number, slotType: SlotType): boolean {
    return (lineDaySlots[lineId]?.[isoDay] ?? []).includes(slotType);
  }

  function setLineSelected(lineId: number, selected: boolean) {
    const nextIds = selected ? [...selectedLineIds, lineId] : selectedLineIds.filter((id) => id !== lineId);
    setSelectedLineIds(nextIds);
    setLineDaySlots((prev) => Object.fromEntries(nextIds.map((id) => [id, prev[id] ?? allDaySlots()])));
    if (selected) includeRoles(scopeRoles(lineId));
  }

  function setLineSlot(lineId: number, isoDay: number, slotType: SlotType, included: boolean) {
    setLineDaySlots((prev) => ({ ...prev, [lineId]: withSlot(prev[lineId] ?? {}, isoDay, slotType, included) }));
    if (included) includeRoles(scopeRoles(lineId), { isoDay, slotType });
  }

  function setIndependentIncluded(included: boolean) {
    setIndependentSelected(included);
    if (included) {
      setIndependentDaySlots(allDaySlots());
      includeRoles(independentRoles);
    }
  }

  function setIndependentSlot(isoDay: number, slotType: SlotType, included: boolean) {
    setIndependentDaySlots((prev) => withSlot(prev, isoDay, slotType, included));
    if (included) includeRoles(independentRoles, { isoDay, slotType });
  }

  /** The scope as the API takes it: what runs, and every shift, station and task left out. */
  function toRequest(): Pick<GenerateSuggestionPayload, 'line_ids' | 'slot_types' | 'line_slot_exclusions' | 'role_slot_exclusions'> {
    const slotTypesInScope = new Set<SlotType>();
    const lineSlotExclusions: LineSlotExclusion[] = [];
    for (const lineId of selectedLineIds) {
      for (const isoDay of ISO_DAYS) {
        for (const slotType of SLOT_TYPES) {
          if (lineRuns(lineId, isoDay, slotType)) {
            slotTypesInScope.add(slotType);
          } else {
            lineSlotExclusions.push({ line_id: lineId, day_of_week: isoDay, slot_type: slotType });
          }
        }
      }
    }
    // A line's unticked station/task shifts where the line runs (the line's own
    // exclusions cover the rest); every unticked shift of the line-independent
    // roles, since they have no line of their own to exclude.
    const roleExclusions: RoleSlotExclusion[] = [];
    const addRoleExclusions = (
      roles: SchedulingRole[],
      runs: (isoDay: number, slotType: SlotType) => boolean,
      includeOffCells: boolean,
    ) => {
      for (const role of roles) {
        for (const isoDay of ISO_DAYS) {
          for (const slotType of roleSlotRows(role)) {
            const left = roleCellRuns(runs, isoDay, slotType)
              ? roleSlotExclusions.includes(roleSlotKey(role.id, isoDay, slotType))
              : includeOffCells;
            if (left) roleExclusions.push({ role_id: role.id, day_of_week: isoDay, slot_type: slotType });
          }
        }
      }
    };
    for (const lineId of selectedLineIds) {
      addRoleExclusions(
        scopeRoles(lineId),
        (isoDay, slotType) => lineRuns(lineId, isoDay, slotType),
        false,
      );
    }
    addRoleExclusions(independentRoles, independentRuns, true);

    return {
      line_ids: selectedLineIds,
      slot_types: Array.from(slotTypesInScope),
      line_slot_exclusions: lineSlotExclusions,
      role_slot_exclusions: roleExclusions,
    };
  }

  return {
    selectedLineIds,
    lineDaySlots,
    roleSlotExclusions,
    independentSelected,
    independentDaySlots,
    independentRoles,
    expandedScopes,
    scopeRoles,
    lineRuns,
    independentRuns,
    setLineSelected,
    setLineSlot,
    setIndependentIncluded,
    setIndependentSlot,
    setRoleSlotIncluded,
    setScopeExpanded,
    toRequest,
  };
}

export type GenerateScope = ReturnType<typeof useGenerateScope>;
