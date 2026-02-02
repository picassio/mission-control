-- Mission Control Realtime Configuration
-- Enable realtime subscriptions for key tables

-- Enable realtime for tasks (kanban updates)
ALTER PUBLICATION supabase_realtime ADD TABLE tasks;

-- Enable realtime for messages (chat)
ALTER PUBLICATION supabase_realtime ADD TABLE messages;

-- Enable realtime for activities (live feed)
ALTER PUBLICATION supabase_realtime ADD TABLE activities;

-- Enable realtime for agents (status updates)
ALTER PUBLICATION supabase_realtime ADD TABLE agents;

-- Enable realtime for notifications
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- Note: These tables will broadcast changes to subscribed clients
-- via Supabase Realtime WebSocket connections
