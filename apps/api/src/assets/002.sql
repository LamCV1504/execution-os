ALTER TABLE execution_os.working_units ADD COLUMN IF NOT EXISTS due_date timestamptz;
ALTER TABLE execution_os.schedule_slots ADD COLUMN IF NOT EXISTS skipped boolean NOT NULL DEFAULT false;
ALTER TABLE execution_os.schedule_slots ADD COLUMN IF NOT EXISTS confirmed boolean NOT NULL DEFAULT false;
ALTER TABLE execution_os.focus_sessions ADD COLUMN IF NOT EXISTS schedule_id uuid REFERENCES execution_os.schedule_slots(id);
CREATE INDEX IF NOT EXISTS sessions_per_schedule ON execution_os.focus_sessions(owner,schedule_id) WHERE schedule_id IS NOT NULL;
ALTER TABLE execution_os.focus_sessions ADD COLUMN IF NOT EXISTS note text NOT NULL DEFAULT '';
DO $$ BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='execution_os.focus_sessions'::regclass AND conname='focus_history_status') THEN
   ALTER TABLE execution_os.focus_sessions DROP CONSTRAINT IF EXISTS focus_sessions_status_check,
     ADD CONSTRAINT focus_history_status CHECK(status IN ('RUNNING','PAUSED','COMPLETED','CANCELLED','INVALIDATED'));
 END IF;
END $$;
-- New links are nullable for legacy sessions that have no unit/checklist.
CREATE UNIQUE INDEX IF NOT EXISTS working_unit_owner_key ON execution_os.working_units(owner,id);
CREATE TABLE IF NOT EXISTS execution_os.checklist_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 owner uuid NOT NULL, working_unit_id uuid NOT NULL,
 title text NOT NULL, completed boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(owner,working_unit_id,id),
 FOREIGN KEY(owner,working_unit_id) REFERENCES execution_os.working_units(owner,id) ON DELETE CASCADE
);
ALTER TABLE execution_os.focus_sessions
 ADD COLUMN IF NOT EXISTS checklist_item_id uuid,
 ADD COLUMN IF NOT EXISTS checklist_title text,
 ADD COLUMN IF NOT EXISTS pauses jsonb NOT NULL DEFAULT '[]'::jsonb;

-- NOT VALID leaves old orphan references readable while protecting new writes.
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='execution_os.focus_sessions'::regclass AND conname='focus_unit_history') THEN
   ALTER TABLE execution_os.focus_sessions ADD CONSTRAINT focus_unit_history FOREIGN KEY(owner,working_unit_id)
     REFERENCES execution_os.working_units(owner,id) NOT VALID;
 END IF;
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conrelid='execution_os.focus_sessions'::regclass AND conname='focus_checklist_history') THEN
   ALTER TABLE execution_os.focus_sessions ADD CONSTRAINT focus_checklist_history FOREIGN KEY(owner,working_unit_id,checklist_item_id)
     REFERENCES execution_os.checklist_items(owner,working_unit_id,id) NOT VALID;
 END IF;
END $$;
