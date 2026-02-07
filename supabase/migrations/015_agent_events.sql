-- Agent Events Queue
-- Used by the orchestrator agent (Heimdall) to process events intelligently
-- instead of hardcoded daemon logic

CREATE TYPE event_type AS ENUM (
  'mention',           -- Agent was @mentioned
  'task_assigned',     -- Task assigned to agent
  'task_status_change',-- Task status changed
  'message',           -- New message on subscribed task
  'user_followup',     -- User message on done/review task
  'blocked_response',  -- Response on blocked task
  'task_reopened',     -- Task reopened (done/review → assigned/in_progress)
  'heartbeat'          -- Periodic check
);

CREATE TYPE event_status AS ENUM (
  'pending',
  'processing',
  'completed',
  'skipped',
  'failed'
);

CREATE TABLE agent_events (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  event_type event_type NOT NULL,
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  target_agent_id UUID REFERENCES agents(id),       -- who should handle this
  source_agent_id UUID REFERENCES agents(id),       -- who caused this event
  source_user_id UUID REFERENCES users(id),         -- user who caused this event
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,  -- related message
  payload JSONB DEFAULT '{}',                        -- event-specific data
  status event_status DEFAULT 'pending',
  priority INTEGER DEFAULT 2,                        -- 0=critical, 1=high, 2=normal, 3=low, 4=trivial
  parent_event_id UUID REFERENCES agent_events(id),  -- for chain tracking
  chain_depth INTEGER DEFAULT 0,                     -- prevent infinite loops
  processed_by UUID REFERENCES agents(id),           -- orchestrator that handled
  processed_at TIMESTAMPTZ,
  result JSONB,                                      -- what action was taken
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_agent_events_pending ON agent_events(priority, created_at) 
  WHERE status = 'pending';
CREATE INDEX idx_agent_events_task ON agent_events(task_id, created_at);
CREATE INDEX idx_agent_events_target ON agent_events(target_agent_id, status);
CREATE INDEX idx_agent_events_status ON agent_events(status, created_at);

-- Auto-cleanup: delete processed events older than 7 days
-- (run via cron or periodic cleanup)

-- Enable realtime for orchestrator monitoring
ALTER PUBLICATION supabase_realtime ADD TABLE agent_events;

-- RLS
ALTER TABLE agent_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role full access on events"
  ON agent_events FOR ALL
  USING (auth.role() = 'service_role');

CREATE POLICY "Authenticated users can read events"
  ON agent_events FOR SELECT
  USING (auth.role() = 'authenticated');
