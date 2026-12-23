import type { ComponentProps } from 'react';
import type { DragEndEvent } from '@dnd-kit/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Line, SchedulingRole, ShiftPattern, SlotType } from '../../types/lines';
import type { GenerateSuggestionPayload, Schedule, ShiftAssignment, UnfilledSlot } from '../../types/scheduling';
import type { AlternativeCandidatesPanel } from './AlternativeCandidatesPanel';
import type { ManualAssignmentFormModal } from './ManualAssignmentFormModal';
import { fetchLines, fetchRoles, fetchShiftPatterns } from '../lines/api';
import * as api from './api';
import { WeeklyScheduleGrid } from './WeeklyScheduleGrid';

/**
 * The weekly plan screen as an admin uses it: what lands in which cell, what each action
 * sends to the API, and who may do what in which status.
 */
const shared = vi.hoisted(() => ({
  roles: ['admin'] as string[],
  onDragEnd: undefined as unknown,
  assignModal: undefined as unknown,
  reassignPanel: undefined as unknown,
}));

vi.mock('./api');
vi.mock('../lines/api');
vi.mock('../auth/AuthContext', () => ({ useAuth: () => ({ user: { roles: shared.roles } }) }));
vi.mock('./WeeklySummaryPanel', () => ({ WeeklySummaryPanel: () => null }));
vi.mock('./OnLeaveThisWeekPanel', () => ({ OnLeaveThisWeekPanel: () => null }));
vi.mock('./ScheduleAcknowledgmentPanel', () => ({ ScheduleAcknowledgmentPanel: () => <p>acknowledgments</p> }));
vi.mock('./ManualAssignmentFormModal', () => ({
  ManualAssignmentFormModal: (props: { roleName: string }) => {
    shared.assignModal = props;
    return <p>assign {props.roleName}</p>;
  },
}));
vi.mock('./AlternativeCandidatesPanel', () => ({
  AlternativeCandidatesPanel: (props: unknown) => {
    shared.reassignPanel = props;
    return <p>reassign</p>;
  },
}));
// jsdom has no layout to drag across, so the tests hand the drop over themselves.
vi.mock('@dnd-kit/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@dnd-kit/core')>();
  return {
    ...actual,
    DndContext: (props: ComponentProps<typeof actual.DndContext>) => {
      shared.onDragEnd = props.onDragEnd;
      return <actual.DndContext {...props} />;
    },
  };
});

const SUNDAY = '2026-09-20';
const MONDAY = '2026-09-21';

const line = (id: number): Line => ({ id, name: `Line ${id}`, code: `L${id}`, shift_pattern_group_id: id, is_active: true });
const lines = [line(1), line(2)];

const HOURS: Record<SlotType, [string, string]> = { night: ['00:00', '08:00'], day: ['08:00', '16:00'], afternoon: ['16:00', '00:00'] };
const pattern = (group: number, slot: SlotType): ShiftPattern => ({
  id: group * 10 + ['night', 'day', 'afternoon'].indexOf(slot) + 1,
  shift_pattern_group_id: group,
  slot_type: slot,
  name: `${slot} ${group}`,
  start_time: HOURS[slot][0],
  end_time: HOURS[slot][1],
  crosses_midnight: false,
  is_active: true,
});
const patterns = [1, 2].flatMap((group) => (['day', 'afternoon', 'night'] as const).map((slot) => pattern(group, slot)));

const role = (id: number, name: string, over: Partial<SchedulingRole>): SchedulingRole => ({
  id,
  name,
  line: null,
  role_kind: 'station',
  requires_coverage: true,
  attachment_type: 'station',
  attached_station: null,
  allows_second_person: false,
  min_headcount: 1,
  fairness_weight: 1,
  is_active: true,
  ...over,
});
const dough = role(101, 'Dough', { line: lines[0] });
const oven = role(102, 'Oven', { line: lines[0] });
const machine = role(201, 'Machine', { line: lines[1] });
const lead = role(301, 'Shift lead', { role_kind: 'secondary_task', attachment_type: 'shift_lead' });
const management = role(401, 'Management', { role_kind: 'secondary_task', attachment_type: 'flexible' });
const allRoles = [dough, oven, machine, lead, management];

const asAssignmentRole = (r: SchedulingRole) => ({
  id: r.id,
  name: r.name,
  role_kind: r.role_kind,
  attachment_type: r.attachment_type,
  line_id: r.line?.id ?? null,
});

function assignment(id: number, name: string, r: SchedulingRole, on: { line: number; slot: SlotType | null; date: string }): ShiftAssignment {
  return {
    id,
    schedule_id: 5,
    employee: { id: id + 1000, first_name: name, last_name: 'Test' },
    line: lines[on.line - 1],
    shift_pattern: on.slot && pattern(on.line, on.slot),
    work_date: on.date,
    role: asAssignmentRole(r),
    starts_at: null,
    ends_at: null,
    status: 'confirmed',
    source: 'auto_suggested',
    notes: null,
  };
}

const unfilled = (r: SchedulingRole, slot: SlotType, date: string, blocking: boolean): UnfilledSlot => ({
  line: r.line,
  shift_pattern: pattern(r.line?.id ?? 1, slot),
  work_date: date,
  role: asAssignmentRole(r),
  blocking,
  missing_count: 1,
  alternatives: [],
  reason: null,
});

const ali = assignment(1, 'Ali', dough, { line: 1, slot: 'day', date: SUNDAY });
const mark = assignment(2, 'Mark', lead, { line: 1, slot: 'night', date: SUNDAY });
const eva = assignment(3, 'Eva', management, { line: 1, slot: null, date: MONDAY });
const david = assignment(4, 'David', machine, { line: 2, slot: 'day', date: MONDAY });

const plan = (over: Partial<Schedule> = {}): Schedule => ({
  id: 5,
  week_start_date: SUNDAY,
  label: 'Plan A',
  note: null,
  status: 'draft',
  created_by: 1,
  approved_by: null,
  approved_at: null,
  generated_scope: null,
  was_approved_before: false,
  version: 1,
  rejection_note: null,
  unfilled_slots: [],
  assignments: [ali, mark, eva, david],
  ...over,
});

async function open(schedule: Schedule, { roles = ['admin'] }: { roles?: string[] } = {}) {
  shared.roles = roles;
  vi.mocked(api.fetchSchedule).mockResolvedValue(schedule);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <WeeklyScheduleGrid scheduleId={5} onBack={() => {}} />
    </QueryClientProvider>,
  );
  await screen.findByText('Plan A');
  await screen.findByText('day 2');
  await screen.findByText('Flexible roles');
  return userEvent.setup();
}

/** The cell of the row that starts with `row` (e.g. "Line 1day 1"), `day` days after Sunday. */
function cell(row: string, day: number): HTMLElement {
  const match = screen.getAllByRole('row').find((r) => r.firstElementChild?.textContent === row);
  if (!match) throw new Error(`No row "${row}"`);
  return match.children[day + 1] as HTMLElement;
}

/** The card with the day x shift checkboxes of a line, or of the line-independent roles. */
function scopeCard(title: string): HTMLElement {
  const summary = screen.getAllByText(/of 21 shifts/).find((s) => s.previousElementSibling?.textContent === title);
  return summary?.closest('.overflow-hidden') as HTMLElement;
}

// Checkboxes run night, day, afternoon from top to bottom and Sunday to Saturday across.
const checkbox = (within_: HTMLElement, row: number, day: number, grid = 0) =>
  within(within_).getAllByRole<HTMLInputElement>('checkbox')[grid * 21 + row * 7 + day];

function drop(active: object, over: object | null) {
  const event = { active: { data: { current: active } }, over: over && { data: { current: over } } } as unknown as DragEndEvent;
  act(() => (shared.onDragEnd as (event: DragEndEvent) => void)(event));
}

const firstArg = (fn: unknown) => vi.mocked(fn as (arg: unknown) => unknown).mock.calls[0]?.[0];
const assignModal = () => shared.assignModal as ComponentProps<typeof ManualAssignmentFormModal>;
const reassignPanel = () => shared.reassignPanel as ComponentProps<typeof AlternativeCandidatesPanel>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(fetchLines).mockResolvedValue(lines);
  vi.mocked(fetchShiftPatterns).mockResolvedValue(patterns);
  vi.mocked(fetchRoles).mockImplementation(async (filters) =>
    filters?.role_kind ? allRoles.filter((r) => r.role_kind === filters.role_kind) : allRoles,
  );
  const saved = async () => ({ assignment: ali, rule_results: [] });
  vi.mocked(api.createAssignment).mockImplementation(saved);
  vi.mocked(api.moveAssignment).mockImplementation(saved);
  vi.mocked(api.updateAssignment).mockImplementation(saved);
  vi.mocked(api.deleteAssignment).mockResolvedValue(undefined);
});

describe('the grid', () => {
  it('puts everyone in the row and day they work', async () => {
    await open(plan());

    expect(cell('Line 1day 1', 0).textContent).toContain('Ali Test');
    expect(cell('Line 2day 2', 1).textContent).toContain('David Test');
    expect(cell('Flexible rolesDay-specific hours', 1).textContent).toContain('Eva Test');
    // A lead only borrows a line for its hours, so they stand in the cross-line row alone.
    expect(cell('Cross-line rolesNight', 0).textContent).toContain('Mark Test');
    expect(cell('Line 1night 1', 0).textContent).toBe('Free');
  });

  it('lists each day from night to afternoon', async () => {
    await open(plan());

    const labels = screen.getAllByRole('row').map((r) => r.firstElementChild?.textContent);
    expect(labels.filter((l) => l?.startsWith('Line 1'))).toEqual(['Line 1night 1', 'Line 1day 1', 'Line 1afternoon 1']);
  });

  it('marks unfilled stations, and leads on the cross-line row', async () => {
    await open(plan({ unfilled_slots: [unfilled(oven, 'day', SUNDAY, false), unfilled(lead, 'day', MONDAY, true)] }));

    expect(cell('Line 1day 1', 0).textContent).toContain('OvenOpen');
    expect(cell('Cross-line rolesDay', 1).textContent).toContain('Shift leadUnfilled');
  });
});

describe('assigning by hand', () => {
  it('gives an unfilled station to the chosen person', async () => {
    const user = await open(plan({ unfilled_slots: [unfilled(oven, 'day', SUNDAY, false)] }));

    await user.click(within(cell('Line 1day 1', 0)).getByRole('button', { name: /Oven/ }));
    expect(screen.getByText('assign Oven')).toBeDefined();
    expect(assignModal().lineOptions).toBeUndefined();
    act(() => assignModal().onAssign(77, false));

    await waitFor(() => expect(screen.queryByText('assign Oven')).toBeNull());
    expect(firstArg(api.createAssignment)).toMatchObject({
      schedule_id: 5, employee_id: 77, line_id: 1, shift_pattern_id: 12, work_date: SUNDAY, role_id: 102, confirm_override: false,
    });
  });

  it('offers every line that runs the shift for a line-independent role', async () => {
    const user = await open(plan({ unfilled_slots: [unfilled(lead, 'day', MONDAY, true)] }));

    await user.click(within(cell('Cross-line rolesDay', 1)).getByRole('button', { name: /Shift lead/ }));

    expect(assignModal().lineOptions).toEqual([
      { lineId: 1, lineName: 'Line 1', shiftPatternId: 12 },
      { lineId: 2, lineName: 'Line 2', shiftPatternId: 22 },
    ]);
  });

  it('removes the current person before giving their place to another', async () => {
    const user = await open(plan());
    let removed = () => {};
    vi.mocked(api.deleteAssignment).mockReturnValue(new Promise<void>((resolve) => (removed = resolve)));

    await user.click(screen.getByText('Ali Test'));
    act(() => reassignPanel().onAssign({ employee: { id: 77 } } as never, 'replace'));

    await waitFor(() => expect(firstArg(api.deleteAssignment)).toBe(1));
    expect(api.createAssignment).not.toHaveBeenCalled();
    removed();
    await waitFor(() => expect(firstArg(api.createAssignment)).toMatchObject({ employee_id: 77, line_id: 1, shift_pattern_id: 12, role_id: 101 }));
    expect(screen.queryByText('reassign')).toBeNull();
  });

  it('changes the hours of an assignment', async () => {
    const user = await open(plan());

    await user.click(screen.getByText('Ali Test'));
    act(() => reassignPanel().onUpdateTime?.({ startsAt: '09:00', endsAt: '15:00' }));

    await waitFor(() => expect(api.updateAssignment).toHaveBeenCalled());
    expect(vi.mocked(api.updateAssignment).mock.calls[0]).toEqual([
      1,
      { employee_id: 1001, line_id: 1, shift_pattern_id: 12, work_date: SUNDAY, role_id: 101, starts_at: '09:00', ends_at: '15:00' },
    ]);
  });
});

describe('dragging', () => {
  it('moves someone to a free cell and shows the rules it breaks', async () => {
    vi.mocked(api.moveAssignment).mockResolvedValue({
      assignment: ali,
      rule_results: [{ rule_key: 'min_rest', status: 'violation', message: 'Only 8 h rest' }],
    });
    await open(plan());

    drop({ assignment: ali }, { lineId: 1, shiftPatternId: 13, workDate: MONDAY });

    await screen.findByText(/Only 8 h rest/);
    expect(vi.mocked(api.moveAssignment).mock.calls[0]).toEqual([1, { line_id: 1, shift_pattern_id: 13, work_date: MONDAY }]);
  });

  it('asks before adding someone to a taken cell', async () => {
    const user = await open(plan());

    drop({ assignment: ali }, { lineId: 2, shiftPatternId: 22, workDate: MONDAY });
    expect(api.moveAssignment).not.toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Add anyway' }));

    expect(vi.mocked(api.moveAssignment).mock.calls[0]).toEqual([
      1,
      { line_id: 2, shift_pattern_id: 22, work_date: MONDAY, confirm_override: true },
    ]);
  });

  it('moves all of a person\'s tasks together, but never onto a taken cell', async () => {
    const second = { ...ali, id: 9, role: asAssignmentRole(oven) };
    await open(plan({ assignments: [ali, second, david] }));

    drop({ groupAssignments: [ali, second] }, { lineId: 2, shiftPatternId: 22, workDate: MONDAY });
    expect(api.moveAssignment).not.toHaveBeenCalled();

    drop({ groupAssignments: [ali, second] }, { lineId: 1, shiftPatternId: 12, workDate: MONDAY });
    await waitFor(() => expect(vi.mocked(api.moveAssignment).mock.calls.map(([id]) => id)).toEqual([1, 9]));
  });

  it('does nothing when dropped in place or outside the grid', async () => {
    await open(plan());

    drop({ assignment: ali }, { lineId: 1, shiftPatternId: 12, workDate: SUNDAY });
    drop({ assignment: ali }, null);

    expect(api.moveAssignment).not.toHaveBeenCalled();
  });

  it('gives an open slot to the person it is dropped on, or says why not', async () => {
    vi.mocked(api.createAssignment).mockRejectedValue({ response: { data: { errors: { role_id: ['Not qualified'] } } } });
    const user = await open(plan());

    drop({ unfilledSlot: unfilled(lead, 'day', SUNDAY, true) }, { employeeId: 1001, lineId: 1, shiftPatternId: 12, workDate: SUNDAY });

    await screen.findByText('Not qualified');
    expect(firstArg(api.createAssignment)).toEqual({
      schedule_id: 5, employee_id: 1001, line_id: 1, shift_pattern_id: 12, work_date: SUNDAY, role_id: 301,
    });
    await user.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Not qualified')).toBeNull();
  });
});

describe('generating', () => {
  const request: GenerateSuggestionPayload = {
    week_start_date: SUNDAY,
    schedule_id: 5,
    line_ids: [1],
    slot_types: ['day', 'afternoon', 'night'],
    ranking_mode: 'fair',
    line_slot_exclusions: [{ line_id: 1, day_of_week: 7, slot_type: 'night' }],
    role_slot_exclusions: [
      { role_id: 101, day_of_week: 1, slot_type: 'day' },
      { role_id: 301, day_of_week: 7, slot_type: 'night' },
    ],
  };
  const generateButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Generate Suggestion' });

  it('sends the lines, and the shifts and stations left out', async () => {
    vi.mocked(api.startSuggestionRun).mockResolvedValue({ id: 'run', status: 'queued', message: null, schedule: null });
    vi.mocked(api.fetchSuggestionRun).mockResolvedValue({
      id: 'run', status: 'completed', message: null, schedule: plan({ assignments: [assignment(8, 'Nina', dough, { line: 1, slot: 'day', date: MONDAY })] }),
    });
    const user = await open(plan());
    expect(generateButton().disabled).toBe(true);

    await user.click(screen.getByRole('checkbox', { name: 'Line 1' }));
    await user.click(checkbox(scopeCard('Line 1'), 0, 0));
    await user.click(within(scopeCard('Line 1')).getByRole('button', { expanded: false }));
    await user.click(checkbox(scopeCard('Line 1'), 1, 1, 1));
    await user.click(checkbox(scopeCard('Line-independent'), 0, 0));
    expect(within(scopeCard('Line 1')).getByText('20 of 21 shifts')).toBeDefined();
    await user.click(generateButton());

    await screen.findByText('Nina Test');
    expect(firstArg(api.startSuggestionRun)).toEqual(request);
  });

  it('brings back what was left out last time', async () => {
    vi.mocked(api.startSuggestionRun).mockReturnValue(new Promise(() => {}));
    const user = await open(plan({
      generated_scope: { ...request, role_ids: null, line_slot_exclusions: request.line_slot_exclusions ?? null },
    }));

    await waitFor(() => expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Line 1' }).checked).toBe(true));
    expect(checkbox(scopeCard('Line 1'), 0, 0).checked).toBe(false);
    expect(checkbox(scopeCard('Line-independent'), 0, 0).checked).toBe(false);
    await user.click(generateButton());

    expect(firstArg(api.startSuggestionRun)).toEqual(request);
  });

  it('leaves the line-independent roles out completely when they are switched off', async () => {
    vi.mocked(api.startSuggestionRun).mockReturnValue(new Promise(() => {}));
    const user = await open(plan());

    await user.click(screen.getByRole('checkbox', { name: 'Line 2' }));
    await user.click(screen.getByRole('checkbox', { name: 'Line-independent' }));
    await user.click(generateButton());

    const { role_slot_exclusions } = firstArg(api.startSuggestionRun) as GenerateSuggestionPayload;
    expect(role_slot_exclusions).toHaveLength(21 + 7);
    expect(role_slot_exclusions?.filter((e) => e.role_id === management.id).every((e) => e.slot_type === null)).toBe(true);
  });

  it('says why a run failed', async () => {
    vi.mocked(api.startSuggestionRun).mockResolvedValue({ id: 'run', status: 'queued', message: null, schedule: null });
    vi.mocked(api.fetchSuggestionRun).mockResolvedValue({ id: 'run', status: 'failed', message: 'The planner is down', schedule: null });
    const user = await open(plan());

    await user.click(screen.getByRole('checkbox', { name: 'Line 1' }));
    await user.click(generateButton());

    await screen.findByText('The planner is down');
    expect(generateButton().disabled).toBe(false);
  });
});

describe('reviewing', () => {
  const button = (name: string) => screen.queryByRole<HTMLButtonElement>('button', { name });

  it('submits a draft, unless a mandatory station is unfilled', async () => {
    vi.mocked(api.submitScheduleForReview).mockResolvedValue(plan({ status: 'proposed' }));
    const user = await open(plan({ unfilled_slots: [unfilled(oven, 'day', SUNDAY, false)] }));

    await user.click(button('Submit for review') as HTMLElement);

    await screen.findByText(/This plan is locked/);
    expect(firstArg(api.submitScheduleForReview)).toBe(5);
  });

  it('holds back a draft with a mandatory station unfilled', async () => {
    await open(plan({ unfilled_slots: [unfilled(oven, 'day', SUNDAY, true)] }));

    expect(button('Submit for review')?.disabled).toBe(true);
  });

  it('is read-only for an admin once submitted', async () => {
    const user = await open(plan({ status: 'proposed' }));

    expect(button('Approve')).toBeNull();
    expect(button('Reject')).toBeNull();
    expect(button('Generate Suggestion')).toBeNull();
    await user.click(screen.getByText('Ali Test'));
    expect(screen.queryByText('reassign')).toBeNull();
    drop({ assignment: ali }, { lineId: 1, shiftPatternId: 13, workDate: MONDAY });
    expect(api.moveAssignment).not.toHaveBeenCalled();
  });

  it('publishes only after a confirmation', async () => {
    vi.mocked(api.approveSchedule).mockResolvedValue(plan({ status: 'approved' }));
    const user = await open(plan({ status: 'proposed' }), { roles: ['super_admin'] });

    await user.click(button('Approve') as HTMLElement);
    expect(api.approveSchedule).not.toHaveBeenCalled();
    await user.click(button('Yes, publish') as HTMLElement);

    await screen.findByText('acknowledgments');
    expect(button('Unlock for editing')).not.toBeNull();
  });

  it('turns leave conflicts into the reason for sending a plan back', async () => {
    vi.mocked(api.approveSchedule).mockRejectedValue({
      response: {
        data: {
          message: 'Someone is on leave',
          leave_conflicts: [
            { assignment_id: 1, employee: ali.employee, role: { id: 101, name: 'Dough' }, line: null, work_date: SUNDAY, reason: 'approved_leave' },
          ],
        },
      },
    });
    vi.mocked(api.rejectSchedule).mockResolvedValue(plan({ rejection_note: 'See above' }));
    const user = await open(plan({ status: 'proposed' }), { roles: ['super_admin'] });

    await user.click(button('Approve') as HTMLElement);
    await user.click(button('Yes, publish') as HTMLElement);
    await screen.findByText('Someone is on leave');
    await user.click(button('Reject with this reason') as HTMLElement);
    await user.click(button('Send back to admin') as HTMLElement);

    await screen.findByText('See above');
    expect(vi.mocked(api.rejectSchedule).mock.calls[0]).toEqual([5, expect.stringContaining('Ali Test (2026-09-20, Dough)')]);
  });

  it('cannot generate a plan again that was approved before', async () => {
    await open(plan({ was_approved_before: true }));

    expect(button('Generate Suggestion')).toBeNull();
    expect(button('Submit for review')).not.toBeNull();
  });
});
