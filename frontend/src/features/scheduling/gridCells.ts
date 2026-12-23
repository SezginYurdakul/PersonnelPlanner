import type { Line, ShiftPattern, SlotType } from '../../types/lines';
import type { Schedule, ShiftAssignment, UnfilledSlot } from '../../types/scheduling';
import { SLOT_ROWS } from './roleSlots';

/**
 * What belongs in each cell of the weekly grid: a line's own rows, the cross-line rows and the
 * flexible-hours row.
 */
export function gridCells(schedule: Schedule | undefined, activeLines: Line[], shiftPatterns: ShiftPattern[]) {
  // Computed live server-side (MandatoryCoverageChecker) every time this resource renders -
  // sourced straight from the schedule query so it survives navigating away and back.
  const unfilledSlots = schedule?.unfilled_slots ?? [];

  // Each line only shows the day/afternoon/night rows from its own shift_pattern_group -
  // "Day Shift" is the same concept everywhere, but the concrete row (and hours) a line
  // uses depends on which group it's assigned to (ProjectPlan.md's per-line shift hours).
  function shiftPatternsForLine(lineId: number): ShiftPattern[] {
    const line = activeLines.find((l) => l.id === lineId);
    if (!line?.shift_pattern_group_id) return [];
    const displayRank = (slotType: SlotType | null) =>
      slotType === null ? SLOT_ROWS.length : SLOT_ROWS.indexOf(slotType);
    return shiftPatterns
      .filter((sp) => sp.is_active && sp.shift_pattern_group_id === line.shift_pattern_group_id)
      .sort((a, b) => displayRank(a.slot_type) - displayRank(b.slot_type));
  }

  function assignmentsFor(lineId: number, shiftPatternId: number, workDate: string): ShiftAssignment[] {
    return (
      schedule?.assignments?.filter(
        (a) =>
          a.line.id === lineId &&
          a.shift_pattern?.id === shiftPatternId &&
          a.work_date === workDate &&
          // A line-independent role's assignment (e.g. Shift Lead) still carries a real,
          // concrete line_id/shift_pattern_id here - purely borrowed to resolve hours, not
          // a sign it belongs to this line. It gets its own cross-line row instead (see
          // crossLineAssignmentsFor()), so it's excluded here to avoid showing up twice.
          a.role?.line_id !== null,
      ) ?? []
    );
  }

  function unfilledFor(lineId: number, shiftPatternId: number, workDate: string): UnfilledSlot[] {
    return unfilledSlots.filter(
      (s) => s.line?.id === lineId && s.shift_pattern?.id === shiftPatternId && s.work_date === workDate,
    );
  }

  // A line-independent role (Shift Lead/Vardiya Sefi, or a company-wide secondary task like
  // Silo Takibi - role.line_id === null) covers the WHOLE shift, not any one line, so it gets
  // its own row per slot type instead of being nested under whichever line it happened to
  // borrow hours from. Matched by slot_type rather than an exact shift_pattern_id, since two
  // different lines' "night" patterns are different concrete ShiftPattern rows (different
  // hours per shift_pattern_group) even though they're the same slot type.
  function crossLineAssignmentsFor(slotType: SlotType, workDate: string): ShiftAssignment[] {
    return (
      schedule?.assignments?.filter(
        (a) => a.role?.line_id === null && a.shift_pattern?.slot_type === slotType && a.work_date === workDate,
      ) ?? []
    );
  }

  function crossLineUnfilledFor(slotType: SlotType, workDate: string): UnfilledSlot[] {
    return unfilledSlots.filter(
      (s) => s.line === null && s.shift_pattern?.slot_type === slotType && s.work_date === workDate,
    );
  }

  // A representative (line, shift_pattern) pair for a given slot type - only used to seed a
  // NEW assignment made from the cross-line row's "Unfilled" badge (ManualAssignmentFormModal's
  // own line picker, built for exactly this, then lets the admin correct it) or to give the
  // row's droppable cells a stable, real identity. Mirrors the same "borrow any one in-scope
  // line" convention the backend already uses for these roles.
  function representativeLineFor(slotType: SlotType): { lineId: number; shiftPatternId: number } | null {
    for (const line of activeLines) {
      const pattern = shiftPatternsForLine(line.id).find((sp) => sp.slot_type === slotType);
      if (pattern) return { lineId: line.id, shiftPatternId: pattern.id };
    }
    return null;
  }

  // Flexible-hours roles (e.g. Production Lead) have no fixed line/shift_pattern - they're
  // grouped by day only, in one single line-independent row rather than the (line,
  // shiftPattern) cell key every other row uses.
  function flexibleAssignmentsFor(workDate: string): ShiftAssignment[] {
    return (
      schedule?.assignments?.filter((a) => a.role?.attachment_type === 'flexible' && a.work_date === workDate) ?? []
    );
  }

  return {
    unfilledSlots,
    shiftPatternsForLine,
    assignmentsFor,
    unfilledFor,
    crossLineAssignmentsFor,
    crossLineUnfilledFor,
    representativeLineFor,
    flexibleAssignmentsFor,
  };
}

export type GridCells = ReturnType<typeof gridCells>;
