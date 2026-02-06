-- Add source metadata to tasks for tracking origin channel
-- This allows agents to know where to send responses

ALTER TABLE tasks ADD COLUMN IF NOT EXISTS source JSONB DEFAULT NULL;

-- Example source values:
-- { "channel": "telegram", "chat_id": "123456", "message_id": "789" }
-- { "channel": "slack", "channel_id": "C123", "thread_ts": "123.456" }
-- { "channel": "email", "from": "user@example.com", "subject": "..." }
-- { "channel": "api", "callback_url": "https://..." }
-- { "channel": "web", "user_id": "..." }

COMMENT ON COLUMN tasks.source IS 'Origin channel metadata for reply routing (telegram, slack, email, api, web)';

-- Index for querying by channel
CREATE INDEX IF NOT EXISTS idx_tasks_source_channel ON tasks ((source->>'channel'));
