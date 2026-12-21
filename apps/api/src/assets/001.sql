CREATE SCHEMA IF NOT EXISTS execution_os;
CREATE TABLE IF NOT EXISTS execution_os.daily_targets (
 owner uuid NOT NULL, area text NOT NULL, weekday smallint NOT NULL CHECK (weekday BETWEEN 0 AND 6),
 effective date NOT NULL, config jsonb NOT NULL, PRIMARY KEY(owner,area,weekday,effective)
);
ALTER TABLE execution_os.daily_targets ENABLE ROW LEVEL SECURITY;
CREATE TABLE IF NOT EXISTS execution_os.goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner uuid NOT NULL,
  title text NOT NULL,
  description text,
  target_date timestamptz,
  status text NOT NULL DEFAULT 'ACTIVE',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner, id)
);
CREATE TABLE IF NOT EXISTS execution_os.focus_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner uuid NOT NULL,
  goal_id uuid NOT NULL,
  task text NOT NULL,
  status text NOT NULL CHECK (status IN ('RUNNING','PAUSED','COMPLETED','CANCELLED')),
  planned_seconds integer NOT NULL CHECK (planned_seconds BETWEEN 60 AND 14400),
  started_at timestamptz NOT NULL,
  resumed_at timestamptz,
  ended_at timestamptz,
  elapsed_ms integer NOT NULL DEFAULT 0,
  revision integer NOT NULL DEFAULT 0,
  FOREIGN KEY (owner, goal_id) REFERENCES execution_os.goals(owner, id)
);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_session
  ON execution_os.focus_sessions(owner) WHERE status IN ('RUNNING','PAUSED');
CREATE INDEX IF NOT EXISTS session_history ON execution_os.focus_sessions(owner, ended_at DESC);
CREATE TABLE IF NOT EXISTS execution_os.milestones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL, goal_id uuid NOT NULL,
 title text NOT NULL, description text, due_date timestamptz,
 status text NOT NULL DEFAULT 'TODO',
 position integer NOT NULL DEFAULT 0,
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (owner, goal_id) REFERENCES execution_os.goals(owner,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS milestone_plan ON execution_os.milestones(owner,goal_id,position);
CREATE UNIQUE INDEX IF NOT EXISTS milestone_owner_key ON execution_os.milestones(owner,goal_id,id);
CREATE TABLE IF NOT EXISTS execution_os.tasks (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL, goal_id uuid NOT NULL, milestone_id uuid NOT NULL,
 title text NOT NULL, description text, due_date timestamptz,
 status text NOT NULL DEFAULT 'TODO', priority text NOT NULL DEFAULT 'MEDIUM',
 estimated_sessions integer CHECK (estimated_sessions > 0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (owner,goal_id,milestone_id) REFERENCES execution_os.milestones(owner,goal_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS task_plan ON execution_os.tasks(owner,goal_id,milestone_id);
CREATE UNIQUE INDEX IF NOT EXISTS task_owner_key ON execution_os.tasks(owner,goal_id,milestone_id,id);
CREATE TABLE IF NOT EXISTS execution_os.working_units (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL, goal_id uuid NOT NULL, milestone_id uuid NOT NULL, task_id uuid NOT NULL,
 title text NOT NULL, description text, scheduled_at timestamptz, completed_at timestamptz,
 status text NOT NULL DEFAULT 'TODO' CHECK(status IN ('TODO','IN_PROGRESS','COMPLETED','CANCELLED')),
 estimated_sessions integer NOT NULL DEFAULT 1 CHECK(estimated_sessions > 0),
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY(owner,goal_id,milestone_id,task_id) REFERENCES execution_os.tasks(owner,goal_id,milestone_id,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS unit_plan ON execution_os.working_units(owner,goal_id,task_id);
-- Historical snapshot: deleting a unit must not erase logged time.
ALTER TABLE execution_os.focus_sessions ADD COLUMN IF NOT EXISTS working_unit_id uuid;
CREATE INDEX IF NOT EXISTS focus_by_unit ON execution_os.focus_sessions(owner,working_unit_id) WHERE status='COMPLETED';

CREATE TABLE IF NOT EXISTS execution_os.cycles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner uuid NOT NULL,
 title text NOT NULL, start_date date NOT NULL, end_date date NOT NULL,
 status text NOT NULL CHECK(status IN ('DRAFT','ACTIVE','PENDING_REVIEW','CLOSED')),
 items jsonb NOT NULL DEFAULT '[]'::jsonb,
 review text, next_id uuid,
 CHECK(start_date <= end_date)
);
CREATE INDEX IF NOT EXISTS cycles_by_owner ON execution_os.cycles(owner,start_date);
CREATE UNIQUE INDEX IF NOT EXISTS one_current_cycle ON execution_os.cycles(owner)
 WHERE status IN ('ACTIVE','PENDING_REVIEW');

CREATE UNIQUE INDEX IF NOT EXISTS working_unit_owner_key ON execution_os.working_units(owner,id);
CREATE TABLE IF NOT EXISTS execution_os.schedule_slots (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL, working_unit_id uuid NOT NULL,
 day date NOT NULL, clock text, minutes integer NOT NULL CHECK(minutes BETWEEN 1 AND 1440),
 original_day date NOT NULL, original_clock text, cancelled boolean NOT NULL DEFAULT false,
 FOREIGN KEY(owner,working_unit_id) REFERENCES execution_os.working_units(owner,id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS schedule_by_day ON execution_os.schedule_slots(owner,day);
ALTER TABLE execution_os.schedule_slots ADD COLUMN IF NOT EXISTS series_id uuid,
 ADD COLUMN IF NOT EXISTS moves jsonb NOT NULL DEFAULT '[]';

ALTER TABLE execution_os.goals ADD COLUMN IF NOT EXISTS area text,
 ADD COLUMN IF NOT EXISTS measure jsonb;
ALTER TABLE execution_os.milestones ADD COLUMN IF NOT EXISTS weight integer NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS execution_os.weekly_plans (
  owner uuid NOT NULL, week_start date NOT NULL, plan jsonb NOT NULL,
  PRIMARY KEY(owner,week_start),
  CHECK (extract(isodow from week_start)=1)
);

ALTER TABLE execution_os.cycles ADD COLUMN IF NOT EXISTS budget jsonb;

ALTER TABLE execution_os.focus_sessions ADD COLUMN IF NOT EXISTS mode text NOT NULL DEFAULT 'pomodoro';
ALTER TABLE execution_os.focus_sessions ADD COLUMN IF NOT EXISTS rest jsonb;
