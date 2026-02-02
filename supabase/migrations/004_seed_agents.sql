-- Mission Control Seed Data
-- Initial agents from the team guide

INSERT INTO agents (name, role, description, session_key, avatar_emoji, color, level, specialties) VALUES
(
  'Jarvis',
  'Squad Lead',
  'The coordinator who breaks down missions into manageable tasks and delegates to the right specialists. Jarvis maintains the big picture, tracks dependencies, and ensures smooth handoffs between agents.',
  'agent:main:main',
  '🎯',
  '#3B82F6',
  'lead',
  ARRAY['coordination', 'delegation', 'planning', 'task breakdown']
),
(
  'Shuri',
  'Tech Innovator',
  'The brilliant engineer who tackles the hardest technical challenges. Shuri excels at system architecture, performance optimization, and implementing cutting-edge solutions.',
  'agent:main:shuri',
  '⚡',
  '#8B5CF6',
  'specialist',
  ARRAY['architecture', 'performance', 'optimization', 'innovation']
),
(
  'Fury',
  'Security Chief',
  'The vigilant guardian who keeps systems secure and operations running. Fury handles security audits, threat assessment, and ensures all defenses are battle-ready.',
  'agent:main:fury',
  '🛡️',
  '#EF4444',
  'specialist',
  ARRAY['security', 'auditing', 'threat assessment', 'compliance']
),
(
  'Vision',
  'Data Analyst',
  'The all-seeing analyst who processes information and identifies patterns. Vision excels at data analysis, metrics tracking, and providing actionable insights.',
  'agent:main:vision',
  '👁️',
  '#06B6D4',
  'specialist',
  ARRAY['data analysis', 'metrics', 'insights', 'patterns']
),
(
  'Loki',
  'Creative Agent',
  'The shape-shifter who brings creative solutions to complex problems. Loki excels at UI/UX design, copywriting, and thinking outside the box.',
  'agent:main:loki',
  '🎭',
  '#10B981',
  'specialist',
  ARRAY['design', 'UX', 'creativity', 'problem solving']
),
(
  'Quill',
  'Communications Lead',
  'The charismatic communicator who handles documentation and outreach. Quill writes clear docs, manages communications, and keeps everyone aligned.',
  'agent:main:quill',
  '✍️',
  '#F59E0B',
  'specialist',
  ARRAY['documentation', 'communication', 'writing', 'outreach']
),
(
  'Wanda',
  'Reality Shaper',
  'The powerful agent who handles complex integrations and transformations. Wanda excels at API integrations, data migrations, and system transformations.',
  'agent:main:wanda',
  '🔮',
  '#EC4899',
  'specialist',
  ARRAY['integrations', 'migrations', 'transformations', 'APIs']
),
(
  'Pepper',
  'Operations Manager',
  'The efficient organizer who keeps everything running smoothly. Pepper handles scheduling, resource allocation, and ensures deadlines are met.',
  'agent:main:pepper',
  '📋',
  '#6366F1',
  'specialist',
  ARRAY['operations', 'scheduling', 'resources', 'deadlines']
),
(
  'Friday',
  'Assistant AI',
  'The helpful assistant who supports all team members. Friday handles routine tasks, provides summaries, and assists with research.',
  'agent:main:friday',
  '🤖',
  '#64748B',
  'intern',
  ARRAY['assistance', 'research', 'summaries', 'support']
),
(
  'Wong',
  'Knowledge Keeper',
  'The wise guardian of institutional knowledge. Wong maintains documentation, manages the knowledge base, and ensures information is accessible.',
  'agent:main:wong',
  '📚',
  '#A855F7',
  'specialist',
  ARRAY['knowledge', 'documentation', 'archives', 'training']
);

-- Insert default config values
INSERT INTO config (key, value, description) VALUES
('app_name', '"Mission Control"', 'Application display name'),
('app_version', '"1.0.0"', 'Current application version'),
('max_tasks_per_agent', '5', 'Maximum tasks assignable to one agent'),
('notification_retention_days', '30', 'Days to keep notifications'),
('activity_retention_days', '90', 'Days to keep activity logs'),
('standup_time', '"09:00"', 'Daily standup generation time (UTC)'),
('enable_realtime', 'true', 'Enable realtime updates'),
('enable_notifications', 'true', 'Enable notification system'),
('rate_limit_requests', '100', 'Rate limit requests per minute'),
('rate_limit_window_ms', '60000', 'Rate limit window in milliseconds');
