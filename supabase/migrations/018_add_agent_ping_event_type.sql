-- Add agent_ping event type for internal coordination visibility
-- Daemon logs every ping/spawn so users can see agent-to-agent communication
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'agent_ping';
