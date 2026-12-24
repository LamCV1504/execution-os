ALTER TABLE execution_os.goals
  ADD COLUMN IF NOT EXISTS start_date date,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE execution_os.milestones ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE execution_os.tasks ADD COLUMN IF NOT EXISTS archived_at timestamptz;
ALTER TABLE execution_os.working_units ADD COLUMN IF NOT EXISTS archived_at timestamptz;

-- The legacy status did not preserve the previous state or the archive time.
UPDATE execution_os.goals
SET archived_at = coalesce(archived_at,updated_at), status = 'ON_HOLD'
WHERE status = 'ARCHIVED';

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='execution_os.working_units'::regclass AND conname='unit_lifecycle') THEN
    ALTER TABLE execution_os.working_units DROP CONSTRAINT IF EXISTS working_units_status_check,
      ADD CONSTRAINT unit_lifecycle CHECK(status IN ('TODO','IN_PROGRESS','ON_HOLD','COMPLETED','CANCELLED'));
    ALTER TABLE execution_os.milestones ADD CONSTRAINT milestone_lifecycle CHECK(status IN ('TODO','IN_PROGRESS','ON_HOLD','COMPLETED','CANCELLED'));
    ALTER TABLE execution_os.tasks ADD CONSTRAINT task_lifecycle CHECK(status IN ('TODO','IN_PROGRESS','ON_HOLD','COMPLETED','CANCELLED'));
    ALTER TABLE execution_os.goals ADD CONSTRAINT goal_lifecycle CHECK(
      status IN ('DRAFT','SCHEDULED','ACTIVE','ON_HOLD','COMPLETED','CANCELLED')
      AND (status <> 'SCHEDULED' OR start_date IS NOT NULL));
  END IF;
END $$;
