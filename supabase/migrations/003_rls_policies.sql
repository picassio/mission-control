-- Mission Control Row Level Security Policies
-- Secure data access based on user roles

-- ============================================
-- ENABLE RLS ON ALL TABLES
-- ============================================

ALTER TABLE config ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE standups ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- ============================================
-- HELPER FUNCTIONS
-- ============================================

-- Get current user's role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS user_role AS $$
  SELECT role FROM users WHERE id = auth.uid();
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Check if current user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS(SELECT 1 FROM users WHERE id = auth.uid() AND role = 'admin');
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Check if current user is member or admin
CREATE OR REPLACE FUNCTION is_member_or_above()
RETURNS BOOLEAN AS $$
  SELECT EXISTS(SELECT 1 FROM users WHERE id = auth.uid() AND role IN ('admin', 'member'));
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- ============================================
-- CONFIG POLICIES
-- ============================================

-- Config viewable by all authenticated
CREATE POLICY "Config readable by authenticated" ON config
  FOR SELECT USING (auth.role() = 'authenticated');

-- Config editable by admins only
CREATE POLICY "Config editable by admins" ON config
  FOR ALL USING (is_admin());

-- ============================================
-- USERS POLICIES
-- ============================================

-- Users viewable by all authenticated
CREATE POLICY "Users readable by authenticated" ON users
  FOR SELECT USING (auth.role() = 'authenticated');

-- Users can update their own profile
CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

-- Admins can update any user
CREATE POLICY "Admins can update any user" ON users
  FOR UPDATE USING (is_admin());

-- No manual inserts (handled by trigger)
CREATE POLICY "No manual user inserts" ON users
  FOR INSERT WITH CHECK (FALSE);

-- ============================================
-- USER PREFERENCES POLICIES
-- ============================================

-- Users can view own preferences
CREATE POLICY "View own preferences" ON user_preferences
  FOR SELECT USING (auth.uid() = user_id);

-- Users can update own preferences
CREATE POLICY "Update own preferences" ON user_preferences
  FOR UPDATE USING (auth.uid() = user_id);

-- No manual inserts (handled by trigger)
CREATE POLICY "No manual preferences inserts" ON user_preferences
  FOR INSERT WITH CHECK (FALSE);

-- ============================================
-- AGENTS POLICIES
-- ============================================

-- Agents viewable by all (including anonymous for public dashboard)
CREATE POLICY "Agents viewable by all" ON agents
  FOR SELECT USING (TRUE);

-- Agents editable by service role only (for heartbeats)
-- Using auth.jwt() to check for service_role
CREATE POLICY "Agents editable by service role" ON agents
  FOR UPDATE USING (
    auth.jwt()->>'role' = 'service_role' OR is_admin()
  );

CREATE POLICY "Agents insertable by admins" ON agents
  FOR INSERT WITH CHECK (is_admin());

CREATE POLICY "Agents deletable by admins" ON agents
  FOR DELETE USING (is_admin());

-- ============================================
-- TASKS POLICIES
-- ============================================

-- Tasks viewable by all authenticated
CREATE POLICY "Tasks viewable by authenticated" ON tasks
  FOR SELECT USING (auth.role() = 'authenticated');

-- Tasks creatable by members and admins
CREATE POLICY "Tasks creatable by members" ON tasks
  FOR INSERT WITH CHECK (is_member_or_above());

-- Tasks updatable by members and admins
CREATE POLICY "Tasks updatable by members" ON tasks
  FOR UPDATE USING (is_member_or_above());

-- Tasks deletable by admins only
CREATE POLICY "Tasks deletable by admins" ON tasks
  FOR DELETE USING (is_admin());

-- ============================================
-- MESSAGES POLICIES
-- ============================================

-- Messages viewable by authenticated
CREATE POLICY "Messages viewable by authenticated" ON messages
  FOR SELECT USING (auth.role() = 'authenticated');

-- Messages creatable by members
CREATE POLICY "Messages creatable by members" ON messages
  FOR INSERT WITH CHECK (is_member_or_above());

-- Messages are immutable (no update/delete)
-- Admins can delete if needed
CREATE POLICY "Messages deletable by admins" ON messages
  FOR DELETE USING (is_admin());

-- ============================================
-- DOCUMENTS POLICIES
-- ============================================

-- Documents viewable by authenticated
CREATE POLICY "Documents viewable by authenticated" ON documents
  FOR SELECT USING (auth.role() = 'authenticated');

-- Documents creatable by members
CREATE POLICY "Documents creatable by members" ON documents
  FOR INSERT WITH CHECK (is_member_or_above());

-- Documents updatable by members
CREATE POLICY "Documents updatable by members" ON documents
  FOR UPDATE USING (is_member_or_above());

-- Documents deletable by admins
CREATE POLICY "Documents deletable by admins" ON documents
  FOR DELETE USING (is_admin());

-- ============================================
-- ACTIVITIES POLICIES
-- ============================================

-- Activities viewable by authenticated
CREATE POLICY "Activities viewable by authenticated" ON activities
  FOR SELECT USING (auth.role() = 'authenticated');

-- Activities are system-generated only
CREATE POLICY "Activities insertable by system" ON activities
  FOR INSERT WITH CHECK (
    auth.jwt()->>'role' = 'service_role' OR 
    is_member_or_above()  -- Allow for manual activity logging
  );

-- ============================================
-- NOTIFICATIONS POLICIES
-- ============================================

-- Notifications viewable by authenticated
CREATE POLICY "Notifications viewable by authenticated" ON notifications
  FOR SELECT USING (auth.role() = 'authenticated');

-- Notifications creatable by members (for mentions)
CREATE POLICY "Notifications creatable by members" ON notifications
  FOR INSERT WITH CHECK (is_member_or_above());

-- Notifications updatable (for marking delivered)
CREATE POLICY "Notifications updatable by service" ON notifications
  FOR UPDATE USING (
    auth.jwt()->>'role' = 'service_role' OR is_admin()
  );

-- ============================================
-- SUBSCRIPTIONS POLICIES
-- ============================================

-- Subscriptions viewable by authenticated
CREATE POLICY "Subscriptions viewable by authenticated" ON subscriptions
  FOR SELECT USING (auth.role() = 'authenticated');

-- Subscriptions managed by service role (auto-subscribe)
CREATE POLICY "Subscriptions managed by service" ON subscriptions
  FOR ALL USING (
    auth.jwt()->>'role' = 'service_role' OR is_member_or_above()
  );

-- ============================================
-- STANDUPS POLICIES
-- ============================================

-- Standups viewable by authenticated
CREATE POLICY "Standups viewable by authenticated" ON standups
  FOR SELECT USING (auth.role() = 'authenticated');

-- Standups managed by service role
CREATE POLICY "Standups managed by service" ON standups
  FOR ALL USING (
    auth.jwt()->>'role' = 'service_role' OR is_admin()
  );

-- ============================================
-- AUDIT LOGS POLICIES
-- ============================================

-- Audit logs viewable by admins only
CREATE POLICY "Audit logs viewable by admins" ON audit_logs
  FOR SELECT USING (is_admin());

-- Audit logs insertable by system and members (for user actions)
CREATE POLICY "Audit logs insertable" ON audit_logs
  FOR INSERT WITH CHECK (TRUE);  -- Allow all inserts for logging

-- Audit logs are immutable
-- No update or delete policies
