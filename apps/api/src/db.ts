import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import {
  boolean,
  date,
  jsonb,
  integer,
  pgSchema,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Pool } from 'pg';
import type { FocusSession, GoalStatus } from '@execution-os/contracts';

const schema = pgSchema('execution_os');
const instant = (name: string) => timestamp(name, { withTimezone: true });
export const goals = schema.table('goals', {
  archivedAt: instant('archived_at'),
  startDate: date('start_date'),
  area: text(),
  measure: jsonb().$type<import('@execution-os/contracts').GoalMeasure>(),
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid().notNull(),
  title: text().notNull(),
  description: text(),
  targetDate: instant('target_date'),
  status: text()
    .$type<GoalStatus>()
    .notNull()
    .default('ACTIVE' as GoalStatus),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});

export const checklistItems = schema.table('checklist_items', {
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid().notNull(),
  workingUnitId: uuid('working_unit_id').notNull(),
  title: text().notNull(),
  completed: boolean().notNull().default(false),
  createdAt: instant('created_at').notNull().defaultNow(),
});

export const sessions = schema.table('focus_sessions', {
  scheduleId: uuid('schedule_id'),
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid().notNull(),
  goalId: uuid('goal_id').notNull(),
  workingUnitId: uuid('working_unit_id'),
  checklistItemId: uuid('checklist_item_id'),
  checklistTitle: text('checklist_title'),
  pauses: jsonb()
    .$type<{ startedAt: string; endedAt: string | null; reason: string }[]>()
    .notNull()
    .default([]),
  task: text().notNull(),
  status: text().$type<FocusSession['status']>().notNull().default('RUNNING'),
  note: text().notNull().default(''),
  mode: text()
    .$type<NonNullable<FocusSession['mode']>>()
    .notNull()
    .default('pomodoro'),
  rest: jsonb().$type<NonNullable<FocusSession['rest']>>(),
  plannedSeconds: integer('planned_seconds').notNull(),
  startedAt: instant('started_at').notNull().defaultNow(),
  resumedAt: instant('resumed_at'),
  endedAt: instant('ended_at'),
  elapsedMs: integer('elapsed_ms').notNull().default(0),
  revision: integer().notNull().default(0),
});

export function database(pool: Pool) {
  return drizzle(pool);
}
export type Database = NodePgDatabase;
export const milestones = schema.table('milestones', {
  archivedAt: instant('archived_at'),
  weight: integer().notNull().default(1),
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid().notNull(),
  goalId: uuid('goal_id').notNull(),
  title: text().notNull(),
  description: text(),
  dueDate: instant('due_date'),
  status: text().notNull().default('TODO'),
  position: integer().notNull().default(0),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});
export const tasks = schema.table('tasks', {
  archivedAt: instant('archived_at'),
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid().notNull(),
  goalId: uuid('goal_id').notNull(),
  milestoneId: uuid('milestone_id').notNull(),
  title: text().notNull(),
  description: text(),
  dueDate: instant('due_date'),
  priority: text().notNull().default('MEDIUM'),
  status: text().notNull().default('TODO'),
  estimatedSessions: integer('estimated_sessions'),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});
export const units = schema.table('working_units', {
  archivedAt: instant('archived_at'),
  id: uuid().defaultRandom().primaryKey(),
  owner: uuid().notNull(),
  goalId: uuid('goal_id').notNull(),
  milestoneId: uuid('milestone_id').notNull(),
  taskId: uuid('task_id').notNull(),
  title: text().notNull(),
  description: text(),
  scheduledAt: instant('scheduled_at'),
  completedAt: instant('completed_at'),
  status: text().notNull().default('TODO'),
  estimatedSessions: integer('estimated_sessions').notNull().default(1),
  createdAt: instant('created_at').notNull().defaultNow(),
  updatedAt: instant('updated_at').notNull().defaultNow(),
});
