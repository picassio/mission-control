-- Migration: Task Archiving
-- Adds 'archived' status and auto-archive configuration

-- Add 'archived' to task_status enum
ALTER TYPE task_status ADD VALUE IF NOT EXISTS 'archived';

-- Add archived_at timestamp to tasks
ALTER TABLE tasks ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Add index for archive queries
CREATE INDEX IF NOT EXISTS idx_tasks_archived_at ON tasks(archived_at) WHERE archived_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_status_updated ON tasks(status, updated_at);

-- Add archive config setting
INSERT INTO config (key, value, description)
VALUES (
  'task_archive_days',
  '3',
  'Number of days after which completed tasks are auto-archived'
)
ON CONFLICT (key) DO NOTHING;

-- Function to auto-archive old done tasks
CREATE OR REPLACE FUNCTION auto_archive_tasks()
RETURNS INTEGER AS $$
DECLARE
  archive_days INTEGER;
  archived_count INTEGER;
BEGIN
  -- Get archive threshold from config
  SELECT (value::text)::integer INTO archive_days
  FROM config
  WHERE key = 'task_archive_days';
  
  -- Default to 3 days if not configured
  IF archive_days IS NULL THEN
    archive_days := 3;
  END IF;
  
  -- Archive tasks that have been done for more than threshold days
  UPDATE tasks
  SET 
    status = 'archived',
    archived_at = NOW(),
    updated_at = NOW()
  WHERE 
    status = 'done'
    AND updated_at < NOW() - (archive_days || ' days')::INTERVAL;
  
  GET DIAGNOSTICS archived_count = ROW_COUNT;
  RETURN archived_count;
END;
$$ LANGUAGE plpgsql;

-- Create a scheduled job to run auto-archive (if pg_cron is available)
-- Note: This requires pg_cron extension. If not available, run via cron/daemon.
-- SELECT cron.schedule('auto-archive-tasks', '0 * * * *', 'SELECT auto_archive_tasks()');

COMMENT ON FUNCTION auto_archive_tasks() IS 'Archives tasks that have been in done status longer than configured threshold';
