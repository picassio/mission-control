-- Agent Management Schema Updates
-- Extends agents table with SOUL, skills, and configuration

-- 1. Extend agents table
ALTER TABLE agents ADD COLUMN IF NOT EXISTS soul TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS workspace_path TEXT;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS model_config JSONB DEFAULT '{"primary": "kimi-coding/k2p5"}';
ALTER TABLE agents ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT ARRAY['mission-control']::TEXT[];
ALTER TABLE agents ADD COLUMN IF NOT EXISTS is_default BOOLEAN DEFAULT false;
ALTER TABLE agents ADD COLUMN IF NOT EXISTS heartbeat_interval INTEGER DEFAULT 900; -- 15 minutes in seconds
ALTER TABLE agents ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Add comments
COMMENT ON COLUMN agents.soul IS 'Agent personality and instructions (markdown)';
COMMENT ON COLUMN agents.workspace_path IS 'Path to agent workspace directory';
COMMENT ON COLUMN agents.model_config IS 'Model configuration JSON (primary, fallback, etc.)';
COMMENT ON COLUMN agents.skills IS 'Array of enabled skill names';
COMMENT ON COLUMN agents.is_default IS 'Whether this is the default agent';
COMMENT ON COLUMN agents.heartbeat_interval IS 'Heartbeat interval in seconds';
COMMENT ON COLUMN agents.metadata IS 'Additional metadata JSON';

-- 2. Create skills table
CREATE TABLE IF NOT EXISTS skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) UNIQUE NOT NULL,
  description TEXT,
  emoji VARCHAR(10) DEFAULT '🔧',
  skill_path TEXT, -- Path to SKILL.md file
  requires JSONB DEFAULT '{}', -- {"bins": ["mc"], "env": ["API_KEY"]}
  enabled BOOLEAN DEFAULT true,
  is_system BOOLEAN DEFAULT false, -- System skills can't be deleted
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add comments
COMMENT ON TABLE skills IS 'Available skills that can be assigned to agents';
COMMENT ON COLUMN skills.requires IS 'Requirements JSON: bins (CLI tools), env (environment variables)';
COMMENT ON COLUMN skills.is_system IS 'System skills are built-in and cannot be deleted';

-- Create index
CREATE INDEX IF NOT EXISTS idx_skills_name ON skills(name);
CREATE INDEX IF NOT EXISTS idx_skills_enabled ON skills(enabled);

-- 3. Seed default skills
INSERT INTO skills (name, description, emoji, is_system, requires) VALUES
  ('mission-control', 'Interact with Mission Control - manage tasks, messages, and collaborate with other agents', '🎯', true, '{"bins": ["mc"]}'),
  ('web-search', 'Search the web for information using various search engines', '🔍', false, '{}'),
  ('code-execution', 'Execute code in a sandboxed environment', '💻', false, '{}'),
  ('file-management', 'Read, write, and manage files in the workspace', '📁', true, '{}'),
  ('git-operations', 'Perform git operations (commit, push, pull, branch)', '🔀', false, '{"bins": ["git"]}'),
  ('docker-management', 'Manage Docker containers and images', '🐳', false, '{"bins": ["docker"]}'),
  ('database-query', 'Query databases (PostgreSQL, MySQL, SQLite)', '🗃️', false, '{}'),
  ('api-integration', 'Make HTTP requests to external APIs', '🌐', false, '{}')
ON CONFLICT (name) DO UPDATE SET
  description = EXCLUDED.description,
  emoji = EXCLUDED.emoji,
  is_system = EXCLUDED.is_system,
  requires = EXCLUDED.requires;

-- 4. Create agent_skills junction table for better querying (optional, skills[] works too)
-- Keeping skills as array for simplicity, but this could be normalized later

-- 5. Add trigger to update updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ language 'plpgsql';

-- Apply trigger to skills table
DROP TRIGGER IF EXISTS update_skills_updated_at ON skills;
CREATE TRIGGER update_skills_updated_at
  BEFORE UPDATE ON skills
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- 6. Update existing agents with default values
UPDATE agents SET
  skills = ARRAY['mission-control']::TEXT[],
  model_config = '{"primary": "kimi-coding/k2p5"}'::JSONB,
  heartbeat_interval = 900
WHERE skills IS NULL OR skills = '{}';

-- Set jarvis as default if exists
UPDATE agents SET is_default = true WHERE LOWER(name) = 'jarvis';

-- 7. Enable realtime for skills table
ALTER PUBLICATION supabase_realtime ADD TABLE skills;

-- 8. RLS policies for skills
ALTER TABLE skills ENABLE ROW LEVEL SECURITY;

-- Everyone can read skills
CREATE POLICY "Skills are viewable by everyone"
  ON skills FOR SELECT
  USING (true);

-- Only admins can modify skills
CREATE POLICY "Only admins can insert skills"
  ON skills FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

CREATE POLICY "Only admins can update skills"
  ON skills FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );

CREATE POLICY "Only admins can delete non-system skills"
  ON skills FOR DELETE
  USING (
    is_system = false
    AND EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'admin'
    )
  );
