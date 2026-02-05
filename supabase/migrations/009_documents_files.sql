-- Migration: Add file support to documents table
-- This enables tracking agent workspace files in the documents table

-- Add file_path column for workspace-relative paths
ALTER TABLE documents 
  ADD COLUMN IF NOT EXISTS file_path TEXT;

-- Add agent_id column with foreign key
ALTER TABLE documents 
  ADD COLUMN IF NOT EXISTS agent_id UUID REFERENCES agents(id) ON DELETE SET NULL;

-- Add file_size column for file metadata
ALTER TABLE documents 
  ADD COLUMN IF NOT EXISTS file_size INTEGER;

-- Add mime_type column (default to markdown)
ALTER TABLE documents 
  ADD COLUMN IF NOT EXISTS mime_type TEXT DEFAULT 'text/markdown';

-- Create indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_documents_agent_id ON documents(agent_id);
CREATE INDEX IF NOT EXISTS idx_documents_file_path ON documents(file_path);
CREATE INDEX IF NOT EXISTS idx_documents_type ON documents(type);

-- Add comment explaining the schema
COMMENT ON COLUMN documents.file_path IS 'Workspace-relative path to the file (e.g., deliverables/report.md)';
COMMENT ON COLUMN documents.agent_id IS 'The agent who created this document';
COMMENT ON COLUMN documents.file_size IS 'File size in bytes';
COMMENT ON COLUMN documents.mime_type IS 'MIME type of the file (default: text/markdown)';
