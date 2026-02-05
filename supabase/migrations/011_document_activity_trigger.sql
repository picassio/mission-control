-- Add activity logging for document changes
-- This ensures document creation/updates appear in the Live Activity feed

CREATE OR REPLACE FUNCTION log_document_activity()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO activities (type, document_id, agent_id, message, metadata)
    VALUES (
      'document_created'::activity_type,
      NEW.id,
      NEW.agent_id,
      'Document created: ' || NEW.title,
      jsonb_build_object('title', NEW.title, 'type', NEW.type, 'file_path', NEW.file_path)
    );
  ELSIF TG_OP = 'UPDATE' THEN
    -- Only log if title or content changed (not just metadata)
    IF OLD.title IS DISTINCT FROM NEW.title OR OLD.content IS DISTINCT FROM NEW.content THEN
      INSERT INTO activities (type, document_id, agent_id, message, metadata)
      VALUES (
        'document_updated'::activity_type,
        NEW.id,
        NEW.agent_id,
        'Document updated: ' || NEW.title,
        jsonb_build_object('title', NEW.title, 'type', NEW.type)
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create trigger (drop first if exists)
DROP TRIGGER IF EXISTS log_document_changes ON documents;

CREATE TRIGGER log_document_changes
  AFTER INSERT OR UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION log_document_activity();
