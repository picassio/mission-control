-- Add activity logging for agent status changes
-- This ensures agent online/offline status appears in the Live Activity feed

CREATE OR REPLACE FUNCTION log_agent_activity()
RETURNS TRIGGER AS $$
BEGIN
  -- Status change
  IF OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO activities (type, agent_id, message, metadata)
    VALUES (
      'agent_status_changed'::activity_type,
      NEW.id,
      NEW.name || ' is now ' || NEW.status,
      jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status, 'agent_name', NEW.name)
    );
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger (drop first if exists)
DROP TRIGGER IF EXISTS log_agent_changes ON agents;

CREATE TRIGGER log_agent_changes
  AFTER UPDATE ON agents
  FOR EACH ROW EXECUTE FUNCTION log_agent_activity();
