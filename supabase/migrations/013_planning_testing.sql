-- Migration: Planning, Testing & Rework Loop
-- Adds new statuses and columns for the enhanced workflow

-- Add new status values to task_status enum
-- NOTE: Must be in separate transaction (can't be inside BEGIN/COMMIT)
ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'planning' BEFORE 'assigned';
ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'testing' BEFORE 'review';

-- Valid statuses now: inbox, planning, assigned, in_progress, blocked, testing, review, done, archived

-- Add planning columns to tasks
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS planning_complete BOOLEAN DEFAULT false;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS planning_spec JSONB;

-- Add testing columns to tasks  
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS tester_agent_id UUID REFERENCES agents(id);
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS test_attempts INTEGER DEFAULT 0;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS max_test_attempts INTEGER DEFAULT 3;
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS skip_testing BOOLEAN DEFAULT false;

-- Add index for tester lookups
CREATE INDEX IF NOT EXISTS idx_tasks_tester_agent ON tasks(tester_agent_id) WHERE tester_agent_id IS NOT NULL;

-- Add index for tasks in testing status
CREATE INDEX IF NOT EXISTS idx_tasks_testing_status ON tasks(status) WHERE status = 'testing';

-- Add index for tasks in planning status
CREATE INDEX IF NOT EXISTS idx_tasks_planning_status ON tasks(status) WHERE status = 'planning';

-- Comment on new columns
COMMENT ON COLUMN tasks.planning_complete IS 'Whether the planning Q&A phase is complete';
COMMENT ON COLUMN tasks.planning_spec IS 'JSON spec from planning: {goal, audience, constraints, success_criteria, deliverables}';
COMMENT ON COLUMN tasks.tester_agent_id IS 'Agent assigned to test/verify the work';
COMMENT ON COLUMN tasks.test_attempts IS 'Number of times task has gone through testing';
COMMENT ON COLUMN tasks.max_test_attempts IS 'Maximum rework attempts before escalation (default 3)';
COMMENT ON COLUMN tasks.skip_testing IS 'If true, skip testing phase and go directly to review';
