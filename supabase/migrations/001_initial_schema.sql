-- Mission Control Initial Schema
-- Phase 2: Database Migration for Supabase

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- ENUM TYPES
-- ============================================

CREATE TYPE user_role AS ENUM ('admin', 'member', 'viewer');
CREATE TYPE agent_status AS ENUM ('idle', 'active', 'blocked', 'offline');
CREATE TYPE agent_level AS ENUM ('intern', 'specialist', 'lead');
CREATE TYPE task_status AS ENUM ('inbox', 'assigned', 'in_progress', 'review', 'done', 'blocked');
CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high', 'urgent');
CREATE TYPE document_type AS ENUM ('deliverable', 'research', 'protocol', 'draft', 'reference', 'template');
CREATE TYPE notification_type AS ENUM ('mention', 'assignment', 'subscription', 'system');
CREATE TYPE activity_type AS ENUM (
  'task_created', 'task_updated', 'task_assigned', 'task_completed',
  'message_sent', 'document_created', 'document_updated',
  'agent_heartbeat', 'agent_status_changed', 'mention',
  'user_login', 'user_logout'
);

-- ============================================
-- CORE TABLES
-- ============================================

-- Config table for system settings
CREATE TABLE config (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT UNIQUE NOT NULL,
  value JSONB NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Users table (integrates with Supabase Auth)
CREATE TABLE users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  avatar_url TEXT,
  role user_role DEFAULT 'member',
  email_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_login_at TIMESTAMPTZ
);

-- User preferences
CREATE TABLE user_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  theme TEXT DEFAULT 'system' CHECK (theme IN ('light', 'dark', 'system')),
  notifications JSONB DEFAULT '{"taskAssigned": true, "taskCompleted": true, "mentions": true, "dailyDigest": true}',
  language TEXT DEFAULT 'en',
  timezone TEXT DEFAULT 'UTC',
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id)
);

-- Agents table (AI team members)
CREATE TABLE agents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  description TEXT NOT NULL,
  status agent_status DEFAULT 'idle',
  level agent_level DEFAULT 'specialist',
  current_task_id UUID, -- FK added after tasks table
  session_key TEXT UNIQUE NOT NULL,
  avatar_emoji TEXT NOT NULL,
  color TEXT NOT NULL,
  specialties TEXT[] DEFAULT '{}',
  heartbeat_cron_offset INTEGER DEFAULT 0,
  last_heartbeat TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Tasks table
CREATE TABLE tasks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  description TEXT,
  status task_status DEFAULT 'inbox',
  priority task_priority DEFAULT 'medium',
  assignee_ids UUID[] DEFAULT '{}',
  creator_id UUID REFERENCES users(id),
  parent_task_id UUID REFERENCES tasks(id),
  due_date TIMESTAMPTZ,
  tags TEXT[] DEFAULT '{}',
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add FK from agents to tasks
ALTER TABLE agents 
  ADD CONSTRAINT fk_current_task 
  FOREIGN KEY (current_task_id) REFERENCES tasks(id) ON DELETE SET NULL;

-- Messages/Comments on tasks
CREATE TABLE messages (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  from_agent_id UUID REFERENCES agents(id),
  from_user_id UUID REFERENCES users(id),
  content TEXT NOT NULL,
  attachments UUID[] DEFAULT '{}',
  mentions UUID[] DEFAULT '{}',
  is_system_message BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  CHECK (from_agent_id IS NOT NULL OR from_user_id IS NOT NULL)
);

-- Documents
CREATE TABLE documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  type document_type DEFAULT 'draft',
  task_id UUID REFERENCES tasks(id),
  author_id UUID REFERENCES agents(id),
  creator_user_id UUID REFERENCES users(id),
  tags TEXT[] DEFAULT '{}',
  version INTEGER DEFAULT 1,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Activities (audit/activity log)
CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type activity_type NOT NULL,
  agent_id UUID REFERENCES agents(id),
  user_id UUID REFERENCES users(id),
  task_id UUID REFERENCES tasks(id),
  document_id UUID REFERENCES documents(id),
  message TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Notifications
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  mentioned_agent_id UUID REFERENCES agents(id) NOT NULL,
  source_agent_id UUID REFERENCES agents(id),
  source_user_id UUID REFERENCES users(id),
  task_id UUID REFERENCES tasks(id),
  message_id UUID REFERENCES messages(id),
  content TEXT NOT NULL,
  type notification_type DEFAULT 'mention',
  delivered BOOLEAN DEFAULT FALSE,
  delivered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Subscriptions (agents watching tasks)
CREATE TABLE subscriptions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  agent_id UUID REFERENCES agents(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(agent_id, task_id)
);

-- Daily standups
CREATE TABLE standups (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  date DATE UNIQUE NOT NULL,
  summary TEXT NOT NULL,
  completed_tasks JSONB DEFAULT '[]',
  in_progress_tasks JSONB DEFAULT '[]',
  blocked_tasks JSONB DEFAULT '[]',
  key_decisions JSONB DEFAULT '[]',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Rate limits for API protection
CREATE TABLE rate_limits (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  key TEXT UNIQUE NOT NULL,
  count INTEGER DEFAULT 0,
  window_start TIMESTAMPTZ DEFAULT NOW(),
  last_request TIMESTAMPTZ DEFAULT NOW()
);

-- Audit logs for security
CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  type TEXT NOT NULL,
  user_id UUID REFERENCES users(id),
  target_user_id UUID REFERENCES users(id),
  ip_address INET,
  user_agent TEXT,
  resource TEXT,
  action TEXT,
  details JSONB,
  success BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_tasks_priority ON tasks(priority);
CREATE INDEX idx_tasks_creator ON tasks(creator_id);
CREATE INDEX idx_tasks_due_date ON tasks(due_date);
CREATE INDEX idx_tasks_created ON tasks(created_at DESC);

CREATE INDEX idx_messages_task ON messages(task_id);
CREATE INDEX idx_messages_created ON messages(created_at);

CREATE INDEX idx_activities_type ON activities(type);
CREATE INDEX idx_activities_created ON activities(created_at DESC);
CREATE INDEX idx_activities_agent ON activities(agent_id);
CREATE INDEX idx_activities_task ON activities(task_id);

CREATE INDEX idx_notifications_agent ON notifications(mentioned_agent_id);
CREATE INDEX idx_notifications_delivered ON notifications(delivered);
CREATE INDEX idx_notifications_created ON notifications(created_at DESC);

CREATE INDEX idx_agents_session_key ON agents(session_key);
CREATE INDEX idx_agents_status ON agents(status);
CREATE INDEX idx_agents_name ON agents(name);

CREATE INDEX idx_documents_type ON documents(type);
CREATE INDEX idx_documents_task ON documents(task_id);

CREATE INDEX idx_audit_logs_type ON audit_logs(type);
CREATE INDEX idx_audit_logs_user ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_created ON audit_logs(created_at DESC);

-- ============================================
-- FUNCTIONS & TRIGGERS
-- ============================================

-- Update timestamp trigger function
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Apply to tables with updated_at
CREATE TRIGGER update_users_updated_at 
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_tasks_updated_at 
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_agents_updated_at 
  BEFORE UPDATE ON agents
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_documents_updated_at 
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_user_preferences_updated_at 
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER update_config_updated_at 
  BEFORE UPDATE ON config
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- Auto-subscribe agent when they message on a task
CREATE OR REPLACE FUNCTION auto_subscribe_on_message()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.from_agent_id IS NOT NULL THEN
    INSERT INTO subscriptions (agent_id, task_id)
    VALUES (NEW.from_agent_id, NEW.task_id)
    ON CONFLICT (agent_id, task_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER auto_subscribe_message 
  AFTER INSERT ON messages
  FOR EACH ROW EXECUTE FUNCTION auto_subscribe_on_message();

-- Create activity on task changes
CREATE OR REPLACE FUNCTION log_task_activity()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO activities (type, task_id, message, metadata)
    VALUES (
      'task_created'::activity_type, 
      NEW.id, 
      'Task created: ' || NEW.title,
      jsonb_build_object('title', NEW.title, 'status', NEW.status, 'priority', NEW.priority)
    );
  ELSIF TG_OP = 'UPDATE' THEN
    -- Status change
    IF OLD.status IS DISTINCT FROM NEW.status THEN
      INSERT INTO activities (type, task_id, message, metadata)
      VALUES (
        CASE 
          WHEN NEW.status = 'done' THEN 'task_completed'::activity_type
          ELSE 'task_updated'::activity_type
        END,
        NEW.id, 
        'Task status changed from ' || OLD.status || ' to ' || NEW.status,
        jsonb_build_object('old_status', OLD.status, 'new_status', NEW.status)
      );
    END IF;
    
    -- Assignment change
    IF OLD.assignee_ids IS DISTINCT FROM NEW.assignee_ids THEN
      INSERT INTO activities (type, task_id, message, metadata)
      VALUES (
        'task_assigned'::activity_type,
        NEW.id,
        'Task assignees updated',
        jsonb_build_object('old_assignees', OLD.assignee_ids, 'new_assignees', NEW.assignee_ids)
      );
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER log_task_changes 
  AFTER INSERT OR UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION log_task_activity();

-- Create user profile on auth signup
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  is_first_user BOOLEAN;
  new_role user_role;
BEGIN
  -- Check if this is the first user
  SELECT NOT EXISTS(SELECT 1 FROM users) INTO is_first_user;
  
  -- First user becomes admin
  IF is_first_user THEN
    new_role := 'admin';
  ELSE
    new_role := 'member';
  END IF;
  
  INSERT INTO public.users (id, email, name, role, email_verified)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)),
    new_role,
    COALESCE(NEW.email_confirmed_at IS NOT NULL, FALSE)
  );
  
  -- Create default preferences
  INSERT INTO public.user_preferences (user_id)
  VALUES (NEW.id);
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();

-- ============================================
-- COMMENTS
-- ============================================

COMMENT ON TABLE config IS 'System configuration key-value store';
COMMENT ON TABLE users IS 'User profiles linked to Supabase Auth';
COMMENT ON TABLE agents IS 'AI team members with unique session keys';
COMMENT ON TABLE tasks IS 'Mission tasks with kanban workflow';
COMMENT ON TABLE messages IS 'Task comments from agents and users';
COMMENT ON TABLE documents IS 'Team documents and deliverables';
COMMENT ON TABLE activities IS 'Activity feed for real-time updates';
COMMENT ON TABLE notifications IS 'Notifications for agent mentions';
COMMENT ON TABLE subscriptions IS 'Agent task watch list';
COMMENT ON TABLE standups IS 'Daily standup summaries';
COMMENT ON TABLE audit_logs IS 'Security audit trail';
