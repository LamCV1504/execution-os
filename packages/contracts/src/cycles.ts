import { focusDuring } from './weekly.js';
import type { FocusSession } from './focus.js';
export interface CycleTarget {
  id: string;
  title: string;
  goal: string;
  status: string;
}
export interface Allocation extends CycleTarget {
  carryCount?: number;
  reason?: string;
  sourceCycleId?: string;
  minutes: number;
  actualMs?: number;
  added?: boolean;
}
export interface CycleBudget {
  activatedAt?: string;
  reviewReasons?: Record<string, string>;
  minutes: number;
  buffer: number;
  targets: Allocation[];
  checkpoints: { percent: number; note?: string; recorded?: string }[];
  original?: {
    minutes: number;
    buffer: number;
    targets: Allocation[];
    unitIds: string[];
  };
  changes?: { date: string; description: string }[];
}
export const initialBudget = (): CycleBudget => ({
  minutes: 0,
  buffer: 15,
  targets: [],
  checkpoints: [25, 50, 75].map((percent) => ({ percent })),
});
export function budgetTotals(b: CycleBudget) {
  const reserved = Math.round((b.minutes * b.buffer) / 100);
  const allocated = b.targets.reduce((n, t) => n + t.minutes, 0);
  return { reserved, allocated, remaining: b.minutes - reserved - allocated };
}
export function checkpointDate(c: PlanningCycle, percent: number) {
  const days = 1 + (Date.parse(c.endDate) - Date.parse(c.startDate)) / 86400000;
  return shiftDate(c.startDate, Math.ceil((days * percent) / 100) - 1);
}
export interface CycleUnit {
  completedAt?: string | null;
  subGoalId?: string;
  unitId: string;
  title: string;
  status: string;
  estimatedSessions: number;
}
export interface CycleItem extends CycleUnit {
  plannedMs?: number;
  actualMs?: number;
  carryCount: number;
  sourceCycleId?: string;
  reason?: string;
}
// Freeze the estimate when a unit enters the plan. A carry-over brings only
// the unused estimate, not the previous cycle's effort.
function plannedMs(item: CycleItem) {
  return (
    item.plannedMs ?? Math.max(0, item.estimatedSessions || 0) * 25 * 60000
  );
}
function remainingMs(item: CycleItem) {
  return outstanding(item)
    ? Math.max(0, plannedMs(item) - (item.actualMs ?? 0))
    : 0;
}
export function cycleReview(c: PlanningCycle) {
  const original = c.budget?.original;
  const ids = new Set(original?.unitIds);
  return ['Original plan', 'Additional work'].map((label, index) => {
    const items = c.items.filter(
      (i) =>
        i.status !== 'CANCELLED' &&
        (!original || ids.has(i.unitId)) === (index === 0),
    );
    const unfinished = items.filter(outstanding).length;
    const planned = items.reduce((n, i) => n + plannedMs(i), 0);
    const remaining = items.reduce((n, i) => n + remainingMs(i), 0);
    return {
      label,
      count: items.length,
      unfinished,
      planned,
      remaining,
      actual: items.reduce((n, i) => n + (i.actualMs ?? 0), 0),
      unitRate: items.length
        ? Math.round((100 * unfinished) / items.length)
        : null,
      timeRate: planned ? Math.round((100 * remaining) / planned) : null,
    };
  });
}
export interface PlanningCycle {
  budget?: CycleBudget;
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  status: 'DRAFT' | 'ACTIVE' | 'PENDING_REVIEW' | 'CLOSED';
  items: CycleItem[];
  review?: string;
  nextId?: string;
}
export interface CycleSnapshot {
  targets?: CycleTarget[];
  cycles: PlanningCycle[];
  units: CycleUnit[];
  today: string;
}
export type CycleCommand =
  | {
      action: 'budget';
      id: string;
      minutes: number;
      buffer: number;
      checkpoints: number[];
    }
  | { action: 'allocate'; id: string; subGoalId: string; minutes: number }
  | { action: 'checkpoint'; id: string; percent: number; note: string }
  | { action: 'create'; title: string; startDate: string; endDate: string }
  | {
      action: 'edit';
      id: string;
      title: string;
      startDate: string;
      endDate: string;
    }
  | { action: 'activate'; id: string }
  | { action: 'assign'; id: string; unitId: string }
  | {
      action: 'close';
      id: string;
      review: string;
      reasons: Record<string, string>;
      nextId?: string;
    };

export const cycleToday = () =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(new Date());

export const outstanding = (item: { status: string }) =>
  item.status !== 'COMPLETED' && item.status !== 'CANCELLED';

export function hydrateCycles(
  cycles: PlanningCycle[],
  units: CycleUnit[],
  today = cycleToday(),
  targets: CycleTarget[] = [],
  history: FocusSession[] = [],
): CycleSnapshot {
  const byId = new Map(units.map((u) => [u.unitId, u]));
  function populate(c: PlanningCycle) {
    if (c.status === 'CLOSED') return c;
    const budget = c.budget ?? initialBudget();
    const from = Math.max(
      Date.parse(c.startDate + 'T00:00:00+07:00'),
      budget.activatedAt ? Date.parse(budget.activatedAt) : 0,
    );
    const to = Date.parse(c.endDate + 'T00:00:00+07:00') + 86400000;
    const effort = new Map<string, number>();
    const unitEffort = new Map<string, number>();
    if (c.status !== 'DRAFT')
      for (const s of history) {
        if (!s.workingUnitId || s.status !== 'COMPLETED') continue;
        const key = byId.get(s.workingUnitId)?.subGoalId;
        const ms = focusDuring(s, from, to);
        unitEffort.set(
          s.workingUnitId,
          (unitEffort.get(s.workingUnitId) ?? 0) + ms,
        );
        if (key) effort.set(key, (effort.get(key) ?? 0) + ms);
      }
    const allocations = budget.targets.map((a) => ({
      ...a,
      ...(targets.find((t) => t.id === a.id) ?? { status: 'CANCELLED' }),
      actualMs: effort.get(a.id) ?? 0,
    }));
    const known = new Set(c.items.map((i) => i.unitId));
    const extra = units.filter(
      (u) =>
        (outstanding(u) ||
          (c.status !== 'DRAFT' &&
            !!u.completedAt &&
            Date.parse(u.completedAt) >= from &&
            Date.parse(u.completedAt) < to)) &&
        !known.has(u.unitId) &&
        allocations.some((a) => a.id === u.subGoalId),
    );
    return {
      ...c,
      budget: { ...budget, targets: allocations },
      items: [...c.items, ...extra.map((u) => ({ ...u, carryCount: 0 }))].map(
        (i) => ({
          ...i,
          actualMs: unitEffort.get(i.unitId) ?? 0,
        }),
      ),
    };
  }
  return {
    targets,
    today,
    units,
    cycles: cycles.map(populate).map((c) =>
      c.status === 'CLOSED'
        ? c
        : {
            ...c,
            status:
              c.status === 'ACTIVE' && c.endDate < today
                ? 'PENDING_REVIEW'
                : c.status,
            items: c.items.map((i) => ({
              ...i,
              ...(byId.get(i.unitId) ?? { status: 'CANCELLED' }),
            })),
          },
    ),
  };
}

export const cycleAllowsFocus = (
  cycles: Pick<PlanningCycle, 'status' | 'items'>[],
  unitId: string,
) =>
  !cycles.some(
    (c) =>
      c.status !== 'CLOSED' &&
      c.status !== 'ACTIVE' &&
      c.items.some((i) => i.unitId === unitId),
  );

export function reviewItems(c: PlanningCycle) {
  const units = c.items.filter(outstanding);
  return [
    ...units,
    ...(c.budget?.targets ?? [])
      .filter((t) => outstanding(t) && !units.some((u) => u.subGoalId === t.id))
      .map((t) => ({ unitId: t.id, title: 'Sub-goal: ' + t.title })),
  ];
}
export class CycleConflict extends Error {}

function shiftDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86400000)
    .toISOString()
    .slice(0, 10);
}

// Apply to a fresh, owner-scoped snapshot inside a transaction. Return only changed cycles.
export function changeCycle(
  state: CycleSnapshot,
  command: CycleCommand,
  timerOpen: boolean,
  newId: string,
  now = new Date().toISOString(),
): PlanningCycle[] {
  const { cycles, today, units } = state;
  if (command.action === 'create') {
    if (
      !command.title.trim() ||
      command.endDate < command.startDate ||
      command.endDate < today
    )
      throw new CycleConflict('Check the cycle name and dates.');
    return [
      {
        id: newId,
        title: command.title.trim(),
        startDate: command.startDate,
        endDate: command.endDate,
        items: [],
        status: 'DRAFT',
      },
    ];
  }
  const current = cycles.find((c) => c.id === command.id);
  if (!current) throw new CycleConflict('Cycle not found.');
  const budget = current.budget ?? initialBudget();
  const revise = (changes: Partial<CycleBudget>, description: string) => {
    if (current.status !== 'DRAFT' && current.status !== 'ACTIVE')
      throw new CycleConflict('Cycle is no longer editable.');
    return [
      {
        ...current,
        budget: {
          ...budget,
          ...changes,
          changes: [...(budget.changes ?? []), { date: today, description }],
        },
      },
    ];
  };
  if (command.action === 'budget') {
    const { minutes, buffer, checkpoints } = command;
    if (
      !Number.isInteger(minutes) ||
      minutes < 0 ||
      minutes > 10000000 ||
      !Number.isInteger(buffer) ||
      buffer < 0 ||
      buffer > 100 ||
      checkpoints.some((p) => !Number.isInteger(p) || p <= 0 || p >= 100) ||
      new Set(checkpoints).size !== checkpoints.length
    )
      throw new CycleConflict(
        'Check budget, buffer and unique checkpoint percentages (1–99).',
      );
    if (
      budget.checkpoints.some(
        (p) => p.recorded && !checkpoints.includes(p.percent),
      )
    )
      throw new CycleConflict('Keep reviewed checkpoints.');
    return revise(
      {
        minutes,
        buffer,
        checkpoints: [...checkpoints]
          .sort((a, b) => a - b)
          .map(
            (percent) =>
              budget.checkpoints.find((p) => p.percent === percent) ?? {
                percent,
              },
          ),
      },
      'Budget: ' +
        minutes +
        ' min · buffer ' +
        buffer +
        '% · checkpoints ' +
        checkpoints.join(', '),
    );
  }
  if (command.action === 'allocate') {
    const target = state.targets?.find(
      (t) => t.id === command.subGoalId && outstanding(t),
    );
    if (
      !target ||
      !Number.isInteger(command.minutes) ||
      command.minutes < 1 ||
      command.minutes > 10000000
    )
      throw new CycleConflict(
        'Choose an open sub-goal and a positive duration.',
      );
    if (
      cycles.some(
        (c) =>
          c.id !== current.id &&
          c.status !== 'CLOSED' &&
          (c.budget?.targets.some((a) => a.id === target.id) ||
            c.items.some((i) => i.subGoalId === target.id && outstanding(i))),
      )
    )
      throw new CycleConflict(
        'Sub-goal or its work already belongs to another cycle.',
      );
    const allocation = {
      ...budget.targets.find((a) => a.id === target.id),
      ...target,
      minutes: command.minutes,
      added:
        current.status === 'ACTIVE' &&
        !budget.original?.targets.some((t) => t.id === target.id),
    };
    const [updated] = revise(
      {
        targets: [
          ...budget.targets.filter((a) => a.id !== target.id),
          allocation,
        ],
      },
      target.title + ': ' + command.minutes + ' min',
    );
    const extra = units.filter(
      (u) =>
        u.subGoalId === target.id &&
        outstanding(u) &&
        !current.items.some((i) => i.unitId === u.unitId),
    );
    return [
      {
        ...updated,
        items: [
          ...current.items,
          ...extra.map((u) => ({ ...u, carryCount: 0 })),
        ],
      },
    ];
  }
  if (command.action === 'checkpoint') {
    if (
      current.status !== 'ACTIVE' ||
      !command.note.trim() ||
      !budget.checkpoints.some(
        (p) => p.percent === command.percent && !p.recorded,
      )
    )
      throw new CycleConflict(
        'Choose a pending checkpoint in the active cycle.',
      );
    return revise(
      {
        checkpoints: budget.checkpoints.map((p) =>
          p.percent === command.percent
            ? { ...p, note: command.note.trim(), recorded: today }
            : p,
        ),
      },
      'Reviewed ' + command.percent + '%',
    );
  }
  if (command.action === 'edit') {
    if (
      current.status !== 'DRAFT' ||
      !command.title.trim() ||
      command.endDate < command.startDate ||
      command.endDate < today
    )
      throw new CycleConflict('Check draft status, name and dates.');
    return [
      {
        ...current,
        title: command.title.trim(),
        startDate: command.startDate,
        endDate: command.endDate,
      },
    ];
  }
  if (command.action === 'activate') {
    if (
      current.status !== 'DRAFT' ||
      cycles.some((c) => c.status === 'ACTIVE' || c.status === 'PENDING_REVIEW')
    )
      throw new CycleConflict('Review and close the current cycle first.');
    if (current.startDate > today || current.endDate < today)
      throw new CycleConflict('Today is outside this cycle.');
    return [
      {
        ...current,
        status: 'ACTIVE',
        items: current.items.map((i) => ({ ...i, plannedMs: plannedMs(i) })),
        budget: {
          ...budget,
          activatedAt: now,
          original: {
            minutes: budget.minutes,
            buffer: budget.buffer,
            targets: budget.targets,
            unitIds: current.items.map((i) => i.unitId),
          },
        },
      },
    ];
  }
  if (command.action === 'assign') {
    const unit = units.find(
      (u) => u.unitId === command.unitId && outstanding(u),
    );
    if (
      !unit ||
      !['DRAFT', 'ACTIVE'].includes(current.status) ||
      cycles.some(
        (c) =>
          c.status !== 'CLOSED' &&
          c.items.some((i) => i.unitId === unit.unitId),
      )
    )
      throw new CycleConflict('Working unit unavailable or already assigned.');
    return [
      { ...current, items: [...current.items, { ...unit, carryCount: 0 }] },
    ];
  }
  if (current.status === 'CLOSED') return [];
  if (current.status === 'DRAFT' || !command.review.trim())
    throw new CycleConflict('Review the current cycle before closing.');
  if (timerOpen)
    throw new CycleConflict(
      'Finish or cancel the active timer before closing.',
    );
  const carry = current.items.filter(outstanding).map((item) => {
    const reason = command.reasons[item.unitId]?.trim();
    if (!reason)
      throw new CycleConflict(
        'Give every unfinished unit a carry-over reason.',
      );
    return {
      ...item,
      plannedMs: remainingMs(item),
      actualMs: 0,
      reason,
      sourceCycleId: current.id,
      carryCount: item.carryCount + 1,
    };
  });
  const closed: PlanningCycle = {
    ...current,
    budget: {
      ...budget,
      reviewReasons: Object.fromEntries(
        reviewItems(current).map((i) => [
          i.unitId,
          command.reasons[i.unitId]?.trim(),
        ]),
      ),
    },
    status: 'CLOSED',
    review: command.review.trim(),
  };
  const carryTargets = budget.targets.filter(outstanding).map((t) => {
    const reason =
      command.reasons[t.id]?.trim() ||
      carry.find((i) => i.subGoalId === t.id)?.reason;
    if (!reason)
      throw new CycleConflict('Give every unfinished sub-goal a reason.');
    return {
      ...t,
      minutes: 0,
      actualMs: 0,
      sourceCycleId: current.id,
      reason,
      added: false,
      carryCount: (t.carryCount ?? 0) + 1,
    };
  });
  if (!carry.length && !carryTargets.length) return [closed];
  const drafts = cycles.filter(
    (c) => c.status === 'DRAFT' && c.endDate >= today,
  );
  const next = drafts.find((c) => c.id === command.nextId);
  if (!next && (command.nextId || drafts.length))
    throw new CycleConflict('Choose a destination draft.');
  const destination: PlanningCycle = next ?? {
    id: newId,
    title: 'Next cycle · ' + today,
    status: 'DRAFT',
    items: [],
    startDate: today,
    endDate: shiftDate(
      today,
      (Date.parse(current.endDate) - Date.parse(current.startDate)) / 86400000,
    ),
  };
  return [
    { ...closed, nextId: destination.id },
    {
      ...destination,
      ...(carryTargets.length
        ? {
            budget: {
              ...(destination.budget ?? initialBudget()),
              targets: [
                ...(destination.budget?.targets ?? []),
                ...carryTargets,
              ],
            },
          }
        : {}),
      items: [...destination.items, ...carry],
    },
  ];
}
