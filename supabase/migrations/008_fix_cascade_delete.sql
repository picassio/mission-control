-- Fix cascade delete for tasks
-- Activities should be deleted when a task is deleted

-- Drop the existing foreign key constraint
ALTER TABLE activities 
DROP CONSTRAINT IF EXISTS activities_task_id_fkey;

-- Re-add with ON DELETE CASCADE
ALTER TABLE activities
ADD CONSTRAINT activities_task_id_fkey 
FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE;

-- Also fix documents foreign key if it exists without cascade
ALTER TABLE documents
DROP CONSTRAINT IF EXISTS documents_task_id_fkey;

-- Check if task_id column exists in documents and add cascade
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'documents' AND column_name = 'task_id'
  ) THEN
    ALTER TABLE documents
    ADD CONSTRAINT documents_task_id_fkey 
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Add comment
COMMENT ON CONSTRAINT activities_task_id_fkey ON activities IS 'Cascade delete activities when task is deleted';
