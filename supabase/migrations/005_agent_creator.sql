-- Add agent_creator_id to tasks table
-- This tracks which agent created a task (separate from creator_id which is for human users)

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS agent_creator_id UUID REFERENCES agents(id);

-- Create index for efficient lookups
CREATE INDEX IF NOT EXISTS idx_tasks_agent_creator ON tasks(agent_creator_id);

-- Add comment for clarity
COMMENT ON COLUMN tasks.agent_creator_id IS 'The agent that created this task (for agent-to-agent workflows). Separate from creator_id which references human users.';
