import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui/Card';
import type { Line, SchedulingRole } from '../../types/lines';
import type { ShiftAssignment } from '../../types/scheduling';
import type { GridCells } from './gridCells';
import { SLOT_ROWS } from './roleSlots';
import { ScheduleAssignmentCard } from './ScheduleAssignmentCard';
import { ScheduleGridCell } from './ScheduleGridCell';

/** The place in the grid a new assignment is made for. */
export interface PendingSlot {
  lineId: number;
  shiftPatternId: number | null;
  workDate: string;
  roleId?: number;
}

interface WeeklyScheduleTableProps {
  days: string[];
  activeLines: Line[];
  cells: GridCells;
  hasCrossLineRoles: boolean;
  flexibleRoles: SchedulingRole[];
  isEditable: boolean;
  onSlotClick: (slot: PendingSlot) => void;
  onAssignmentClick: (assignment: ShiftAssignment) => void;
}

/**
 * The week as a table: the cross-line roles per shift, then every line's shifts, then the
 * flexible-hours roles, with a column per day.
 */
export function WeeklyScheduleTable({
  days,
  activeLines,
  cells,
  hasCrossLineRoles,
  flexibleRoles,
  isEditable,
  onSlotClick,
  onAssignmentClick,
}: WeeklyScheduleTableProps) {
  const { t } = useTranslation();

  return (
    <Card className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr>
            <th className="w-40 border-b border-x-border p-2 text-left text-xs font-bold uppercase text-slate-500">
              {t('reports.line_shift')}
            </th>
            {days.map((day) => (
              <th
                key={day}
                className="border-b border-x-border p-2 text-left text-xs font-bold uppercase text-slate-500"
              >
                {dayjs(day).format('ddd')}
                <div className="font-normal normal-case tabular-nums text-slate-400">
                  {dayjs(day).format('D MMM')}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hasCrossLineRoles &&
            SLOT_ROWS.map((slotType) => {
              const representative = cells.representativeLineFor(slotType);
              if (!representative) return null;
              return (
                <tr key={`cross-line-${slotType}`} className="bg-x-warmbg/40">
                  <td className="border-b border-x-border p-2 align-top text-xs font-bold text-x-brown">
                    {t('scheduling.cross_line_roles')}
                    <div className="font-normal text-slate-400">{t(`scheduling.slot_short.${slotType}`)}</div>
                  </td>
                  {days.map((day) => (
                    <td key={day} className="border-b border-x-border p-1 align-top">
                      <ScheduleGridCell
                        lineId={representative.lineId}
                        shiftPatternId={representative.shiftPatternId}
                        workDate={day}
                        assignments={cells.crossLineAssignmentsFor(slotType, day)}
                        unfilledSlots={cells.crossLineUnfilledFor(slotType, day)}
                        onSlotClick={isEditable ? onSlotClick : () => {}}
                        onAssignmentClick={isEditable ? onAssignmentClick : () => {}}
                      />
                    </td>
                  ))}
                </tr>
              );
            })}
          {activeLines.map((line) =>
            cells.shiftPatternsForLine(line.id).map((shiftPattern) => (
              <tr key={`${line.id}-${shiftPattern.id}`}>
                <td className="border-b border-x-border p-2 align-top text-xs font-bold text-x-brown">
                  {line.name}
                  <div className="font-normal text-slate-400">{shiftPattern.name}</div>
                </td>
                {days.map((day) => (
                  <td key={day} className="border-b border-x-border p-1 align-top">
                    <ScheduleGridCell
                      lineId={line.id}
                      shiftPatternId={shiftPattern.id}
                      workDate={day}
                      assignments={cells.assignmentsFor(line.id, shiftPattern.id, day)}
                      unfilledSlots={cells.unfilledFor(line.id, shiftPattern.id, day)}
                      onSlotClick={isEditable ? onSlotClick : () => {}}
                      onAssignmentClick={isEditable ? onAssignmentClick : () => {}}
                    />
                  </td>
                ))}
              </tr>
            )),
          )}
          {flexibleRoles.length > 0 && (
            <tr>
              <td className="border-b border-x-border p-2 align-top text-xs font-bold text-x-brown">
                {t('scheduling.flexible_roles')}
                <div className="font-normal text-slate-400">{t('scheduling.day_specific_hours')}</div>
              </td>
              {days.map((day) => {
                const dayAssignments = cells.flexibleAssignmentsFor(day);
                return (
                  <td key={day} className="border-b border-x-border p-1 align-top">
                    <div className="min-h-[72px] space-y-1 rounded-xl border border-transparent p-1.5">
                      {dayAssignments.map((assignment) => (
                        <ScheduleAssignmentCard
                          key={assignment.id}
                          assignment={assignment}
                          onClick={isEditable ? () => onAssignmentClick(assignment) : undefined}
                        />
                      ))}
                      {dayAssignments.length === 0 && isEditable && (
                        <button
                          type="button"
                          onClick={() =>
                            onSlotClick({
                              lineId: activeLines[0]?.id ?? 0,
                              shiftPatternId: null,
                              workDate: day,
                              roleId: flexibleRoles[0]?.id,
                            })
                          }
                          className="flex h-full min-h-[56px] w-full items-center justify-center rounded-lg text-[11px] text-slate-300 hover:bg-x-warmbg hover:text-slate-400"
                        >
                          {t('scheduling.slot.free')}
                        </button>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          )}
        </tbody>
      </table>
    </Card>
  );
}
