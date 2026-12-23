import { useMemo, useState } from 'react';
import { DndContext, PointerSensor, pointerWithin, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { useQuery } from '@tanstack/react-query';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui/Card';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { RuleViolationBanner } from '../../components/ui/RuleViolationBanner';
import type { RankingMode, ShiftAssignment, UnfilledSlot } from '../../types/scheduling';
import { useAuth } from '../auth/AuthContext';
import { fetchLines, fetchRoles, fetchShiftPatterns } from '../lines/api';
import { fetchSchedule } from './api';
import { AlternativeCandidatesPanel } from './AlternativeCandidatesPanel';
import { ApprovalErrorPanel } from './ApprovalErrorPanel';
import { GenerateSuggestionCard } from './GenerateSuggestionCard';
import { gridCells } from './gridCells';
import { ManualAssignmentFormModal } from './ManualAssignmentFormModal';
import { OnLeaveThisWeekPanel } from './OnLeaveThisWeekPanel';
import { PlanHeaderCard } from './PlanHeaderCard';
import { RoleKindIcon } from './RoleKindIcon';
import { ScheduleAcknowledgmentPanel } from './ScheduleAcknowledgmentPanel';
import { useAssignmentMutations } from './useAssignmentMutations';
import { useGenerateScope } from './useGenerateScope';
import { usePlanReview } from './usePlanReview';
import { useSuggestionRun } from './useSuggestionRun';
import { WeeklyScheduleTable, type PendingSlot } from './WeeklyScheduleTable';
import { WeeklySummaryPanel } from './WeeklySummaryPanel';

interface WeeklyScheduleGridProps {
  scheduleId: number;
  onBack: () => void;
}

interface PendingMove {
  assignment: ShiftAssignment;
  lineId: number;
  shiftPatternId: number;
  workDate: string;
}

/**
 * One week's plan: generate it, adjust it by hand or by dragging, and take it through review.
 */
export function WeeklyScheduleGrid({ scheduleId, onBack }: WeeklyScheduleGridProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const isSuperAdmin = user?.roles.includes('super_admin') ?? false;
  const [isConfirmingApprove, setIsConfirmingApprove] = useState(false);
  const [rankingMode, setRankingMode] = useState<RankingMode>('fair');
  const [pendingSlot, setPendingSlot] = useState<PendingSlot | null>(null);
  const [selectedAssignment, setSelectedAssignment] = useState<ShiftAssignment | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  // Without an activation distance, dnd-kit's default PointerSensor starts a drag on the
  // very first pixel of pointer movement - which swallows the click before it reaches a
  // card's onClick, so a plain click to open the reassign panel never fired. A small
  // threshold lets an actual drag still start while a click-in-place goes through normally.
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const { data: lines } = useQuery({ queryKey: ['lines'], queryFn: fetchLines });
  const { data: shiftPatterns } = useQuery({ queryKey: ['shift-patterns'], queryFn: fetchShiftPatterns });
  const { data: secondaryTaskRoles } = useQuery({
    queryKey: ['roles', { role_kind: 'secondary_task' }],
    queryFn: () => fetchRoles({ role_kind: 'secondary_task' }),
  });
  const flexibleRoles = secondaryTaskRoles?.filter((r) => r.attachment_type === 'flexible') ?? [];
  const { data: allRoles } = useQuery({ queryKey: ['roles', {}], queryFn: () => fetchRoles() });
  const { data: schedule, isLoading } = useQuery({
    queryKey: ['schedule-plan', scheduleId],
    queryFn: () => fetchSchedule(scheduleId),
  });

  const weekStartDate = schedule?.week_start_date;

  const days = useMemo(
    () => (weekStartDate ? Array.from({ length: 7 }, (_, i) => dayjs(weekStartDate).add(i, 'day').format('YYYY-MM-DD')) : []),
    [weekStartDate],
  );

  const activeLines = lines?.filter((l) => l.is_active) ?? [];

  const cells = gridCells(schedule, activeLines, shiftPatterns ?? []);
  const hasCrossLineRoles = secondaryTaskRoles?.some((r) => r.line === null) ?? false;

  const scope = useGenerateScope(scheduleId, schedule, allRoles);
  const run = useSuggestionRun(scheduleId);
  const review = usePlanReview(scheduleId);
  const { createMutation, moveMutation, updateTimeMutation, deleteMutation, violations, assignError, dismissAssignError } =
    useAssignmentMutations(scheduleId, {
      onCreated: () => setPendingSlot(null),
      onDeleted: () => setSelectedAssignment(null),
    });

  // For a line-independent role (e.g. Shift Lead/Vardiya Sefi - role.line === null), the
  // "Unfilled" badge is only ever anchored to whichever line the backend arbitrarily
  // borrowed hours from (MandatoryCoverageChecker's fallback line) - without this, manually
  // assigning it always used THAT line's hours, even when the person is actually covering a
  // completely different line's shift that day (creating an overlap between two roles that
  // are really the same shift). Every other active line running the same slot type today is
  // offered instead, so the admin can anchor the assignment to the line it actually matches.
  const pendingRole = secondaryTaskRoles?.find((r) => r.id === pendingSlot?.roleId);
  const pendingSlotType =
    pendingSlot?.shiftPatternId != null
      ? shiftPatterns?.find((sp) => sp.id === pendingSlot.shiftPatternId)?.slot_type
      : undefined;
  const pendingLineOptions: { lineId: number; lineName: string; shiftPatternId: number }[] | undefined =
    pendingRole && pendingRole.line === null && pendingSlotType
      ? activeLines
          .map((line) => {
            const pattern = cells.shiftPatternsForLine(line.id).find((sp) => sp.slot_type === pendingSlotType);
            return pattern ? { lineId: line.id, lineName: line.name, shiftPatternId: pattern.id } : null;
          })
          .filter((option): option is { lineId: number; lineName: string; shiftPatternId: number } => option !== null)
      : undefined;

  function handleDragEnd(event: DragEndEvent) {
    if (!isEditable) return;

    const unfilledSlot = event.active.data.current?.unfilledSlot as UnfilledSlot | undefined;
    const personTarget = event.over?.data.current as
      | { employeeId: number; lineId: number; shiftPatternId: number | null; workDate: string }
      | undefined;

    if (unfilledSlot && personTarget?.employeeId !== undefined && schedule) {
      // Line/shift/day come from the cell the person's card is actually rendered in, not
      // from the slot's own `line` field - that's null for a line-independent role (e.g.
      // Shift Lead), since MandatoryCoverageChecker only tracks that a role has SOME open
      // line to borrow, not which specific one. The person being dropped on is always
      // rendered inside one concrete cell, so that's the real target.
      createMutation.mutate({
        schedule_id: schedule.id,
        employee_id: personTarget.employeeId,
        line_id: personTarget.lineId,
        shift_pattern_id: personTarget.shiftPatternId,
        work_date: personTarget.workDate,
        role_id: unfilledSlot.role.id,
      });
      return;
    }

    const assignment = event.active.data.current?.assignment as ShiftAssignment | undefined;
    const group = event.active.data.current?.groupAssignments as ShiftAssignment[] | undefined;
    const target = event.over?.data.current as { lineId: number; shiftPatternId: number; workDate: string } | undefined;

    if (!target || (!assignment && !group)) return;

    if (assignment) {
      const sameSlot =
        assignment.line.id === target.lineId &&
        assignment.shift_pattern?.id === target.shiftPatternId &&
        assignment.work_date === target.workDate;

      if (sameSlot) return;

      const occupied = cells.assignmentsFor(target.lineId, target.shiftPatternId, target.workDate).length > 0;

      if (occupied) {
        setPendingMove({ assignment, ...target });
        return;
      }

      moveMutation.mutate({
        id: assignment.id,
        payload: { line_id: target.lineId, shift_pattern_id: target.shiftPatternId, work_date: target.workDate },
      });
      return;
    }

    if (group) {
      const sameSlot = group.every(
        (a) =>
          a.line.id === target.lineId && a.shift_pattern?.id === target.shiftPatternId && a.work_date === target.workDate,
      );

      if (sameSlot) return;

      const occupied = cells.assignmentsFor(target.lineId, target.shiftPatternId, target.workDate).length > 0;

      // A group move onto an occupied cell isn't supported by the single-assignment
      // pendingMove/ConfirmDialog flow (that flow assumes displacing/overriding ONE
      // assignment) - refuse the whole group move rather than partially moving some
      // roles, same as an invalid drop.
      if (occupied) return;

      for (const a of group) {
        moveMutation.mutate({
          id: a.id,
          payload: { line_id: target.lineId, shift_pattern_id: target.shiftPatternId, work_date: target.workDate },
        });
      }
    }
  }

  function jumpToAssignment(assignmentId: number) {
    const el = document.querySelector(`[data-assignment-id="${assignmentId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el?.classList.add('ring-2', 'ring-x-gold');
    setTimeout(() => el?.classList.remove('ring-2', 'ring-x-gold'), 1500);
  }

  const blockingCount = cells.unfilledSlots.filter((s) => s.blocking).length;
  const isEditable = schedule?.status === 'draft';

  return (
    <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragEnd={handleDragEnd}>
      <div className="space-y-6">
        <button type="button" onClick={onBack} className="flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-x-brown">
          <i className="fa-solid fa-arrow-left" />
          {t('scheduling.back_to_plans')}
        </button>

        <PlanHeaderCard
          schedule={schedule}
          review={review}
          isSuperAdmin={isSuperAdmin}
          blockingCount={blockingCount}
          onApprove={() => setIsConfirmingApprove(true)}
        />

        {schedule && !isEditable && (
          <Card className="border-amber-200 bg-amber-50">
            <p className="text-sm font-semibold text-amber-800">
              <i className="fa-solid fa-lock mr-1.5" />
              {t('scheduling.locked_notice', { status: t(`scheduling.status.${schedule.status}`) })}
            </p>
          </Card>
        )}

        {schedule && isEditable && schedule.was_approved_before && (
          <Card className="border-amber-200 bg-amber-50">
            <p className="text-sm font-semibold text-amber-800">
              <i className="fa-solid fa-triangle-exclamation mr-1.5" />
              {t('scheduling.approved_before_notice')}
            </p>
          </Card>
        )}

        {schedule && isEditable && !schedule.was_approved_before && (
          <GenerateSuggestionCard
            days={days}
            activeLines={activeLines}
            scope={scope}
            run={run}
            rankingMode={rankingMode}
            onRankingModeChange={setRankingMode}
            onGenerate={() =>
              run.start({
                week_start_date: schedule.week_start_date,
                schedule_id: scheduleId,
                ranking_mode: rankingMode,
                ...scope.toRequest(),
              })
            }
          />
        )}

        <RuleViolationBanner violations={violations} onJumpToAssignment={jumpToAssignment} />

        {review.approvalError && <ApprovalErrorPanel error={review.approvalError} onReject={review.startRejecting} />}

        {assignError && (
          <div className="flex items-center justify-between rounded-2xl border border-rose-300 bg-rose-50 p-4">
            <p className="text-sm font-semibold text-rose-800">{assignError}</p>
            <button
              type="button"
              onClick={dismissAssignError}
              className="text-xs font-semibold text-rose-600 hover:text-rose-800"
            >
              {t('scheduling.dismiss')}
            </button>
          </div>
        )}

        {isLoading && <p className="text-sm text-slate-500">{t('scheduling.loading_schedule')}</p>}

        {schedule && (
          <>
            <WeeklySummaryPanel assignments={schedule.assignments ?? []} days={days} />
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <RoleKindIcon roleKind="station" />
                {t('roles.role_kind.station')}
              </span>
              <span className="flex items-center gap-1.5">
                <RoleKindIcon roleKind="secondary_task" />
                {t('roles.role_kind.secondary_task')}
              </span>
            </div>
            <WeeklyScheduleTable
              days={days}
              activeLines={activeLines}
              cells={cells}
              hasCrossLineRoles={hasCrossLineRoles}
              flexibleRoles={flexibleRoles}
              isEditable={isEditable}
              onSlotClick={setPendingSlot}
              onAssignmentClick={setSelectedAssignment}
            />
          </>
        )}

        {weekStartDate && <OnLeaveThisWeekPanel weekStartDate={weekStartDate} />}

        {schedule?.status === 'approved' && (
          <ScheduleAcknowledgmentPanel scheduleId={schedule.id} version={schedule.version} />
        )}
      </div>

      {pendingSlot && pendingSlot.roleId && schedule && (
        <ManualAssignmentFormModal
          scheduleId={schedule.id}
          lineId={pendingSlot.lineId}
          shiftPatternId={pendingSlot.shiftPatternId}
          workDate={pendingSlot.workDate}
          roleId={pendingSlot.roleId}
          roleName={
            pendingSlot.shiftPatternId === null
              ? (flexibleRoles.find((r) => r.id === pendingSlot.roleId)?.name ?? '')
              : (cells.unfilledFor(pendingSlot.lineId, pendingSlot.shiftPatternId, pendingSlot.workDate).find(
                  (s) => s.role.id === pendingSlot.roleId,
                )?.role.name ?? '')
          }
          rankingMode={rankingMode}
          lineOptions={pendingLineOptions}
          onClose={() => setPendingSlot(null)}
          onAssign={(employeeId, confirmOverride, timeOverride, lineOverride) =>
            createMutation.mutate({
              schedule_id: schedule.id,
              employee_id: employeeId,
              line_id: lineOverride?.lineId ?? pendingSlot.lineId,
              shift_pattern_id: lineOverride?.shiftPatternId ?? pendingSlot.shiftPatternId,
              work_date: pendingSlot.workDate,
              role_id: pendingSlot.roleId,
              confirm_override: confirmOverride,
              starts_at: timeOverride?.startsAt,
              ends_at: timeOverride?.endsAt,
            })
          }
        />
      )}

      {selectedAssignment && schedule && (
        <AlternativeCandidatesPanel
          scheduleId={schedule.id}
          lineId={selectedAssignment.line.id}
          shiftPatternId={selectedAssignment.shift_pattern?.id ?? null}
          workDate={selectedAssignment.work_date}
          roleId={selectedAssignment.role?.id ?? 0}
          rankingMode={rankingMode}
          startsAt={selectedAssignment.starts_at}
          endsAt={selectedAssignment.ends_at}
          standardStartTime={selectedAssignment.shift_pattern?.start_time}
          standardEndTime={selectedAssignment.shift_pattern?.end_time}
          hasExistingAssignment
          onClose={() => setSelectedAssignment(null)}
          onRemove={() => deleteMutation.mutate(selectedAssignment.id)}
          onUpdateTime={(timeOverride) => {
            if (!selectedAssignment.role) return;

            updateTimeMutation.mutate({
              id: selectedAssignment.id,
              payload: {
                employee_id: selectedAssignment.employee.id,
                line_id: selectedAssignment.line.id,
                shift_pattern_id: selectedAssignment.shift_pattern?.id ?? null,
                work_date: selectedAssignment.work_date,
                role_id: selectedAssignment.role.id,
                starts_at: timeOverride?.startsAt ?? null,
                ends_at: timeOverride?.endsAt ?? null,
              },
            });
            setSelectedAssignment(null);
          }}
          onAssign={(candidate, mode) => {
            if (!selectedAssignment.role) return;

            const payload = {
              schedule_id: schedule.id,
              employee_id: candidate.employee.id,
              line_id: selectedAssignment.line.id,
              shift_pattern_id: selectedAssignment.shift_pattern?.id ?? null,
              work_date: selectedAssignment.work_date,
              role_id: selectedAssignment.role.id,
            };

            if (mode === 'replace') {
              // "Replace" must remove the current holder first - nothing stops two
              // employees holding the same role/line/shift/date otherwise (no DB
              // uniqueness constraint on that combination), so creating the new
              // assignment without deleting the old one would leave both assigned.
              deleteMutation.mutate(selectedAssignment.id, {
                onSuccess: () => createMutation.mutate(payload),
              });
            } else {
              createMutation.mutate(payload);
            }

            setSelectedAssignment(null);
          }}
        />
      )}

      {isConfirmingApprove && schedule && (
        <ConfirmDialog
          title={t('scheduling.publish.title')}
          message={
            schedule.was_approved_before
              ? t('scheduling.publish.correction')
              : t('scheduling.publish.first')
          }
          confirmLabel={t('scheduling.publish.confirm')}
          onCancel={() => setIsConfirmingApprove(false)}
          onConfirm={() => {
            review.approveMutation.mutate(schedule.id);
            setIsConfirmingApprove(false);
          }}
        />
      )}

      {pendingMove && (
        <ConfirmDialog
          title={t('scheduling.add_extra.title')}
          message={t('scheduling.add_extra.message', {
            name: `${pendingMove.assignment.employee.first_name} ${pendingMove.assignment.employee.last_name}`,
          })}
          confirmLabel={t('scheduling.add_extra.confirm')}
          onCancel={() => setPendingMove(null)}
          onConfirm={() => {
            moveMutation.mutate({
              id: pendingMove.assignment.id,
              payload: {
                line_id: pendingMove.lineId,
                shift_pattern_id: pendingMove.shiftPatternId,
                work_date: pendingMove.workDate,
                confirm_override: true,
              },
            });
            setPendingMove(null);
          }}
        />
      )}
    </DndContext>
  );
}
