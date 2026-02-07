-- Add Heimdall (Event Orchestrator) and Daredevil (Bug Hunter) agents
-- These were created via the UI/API but need to be in migrations for fresh installs

-- Ensure name uniqueness constraint exists (needed for ON CONFLICT)
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'agents_name_key'
  ) THEN
    ALTER TABLE agents ADD CONSTRAINT agents_name_key UNIQUE (name);
  END IF;
END $$;

INSERT INTO agents (name, role, description, session_key, avatar_emoji, color, level, specialties)
VALUES
(
  'Heimdall',
  'Event Orchestrator',
  'The all-seeing guardian who watches every event in Mission Control. Heimdall processes the event queue, checks agent health before acting, routes work intelligently, and ensures no task falls through the cracks.',
  'heimdall',
  '👁️‍🗨️',
  '#F97316',
  'lead',
  ARRAY['orchestration', 'monitoring', 'routing', 'coordination']
),
(
  'Daredevil',
  'Bug Hunter',
  'The fearless investigator who tracks down bugs and root causes. Daredevil excels at debugging, log tracing, reproducing issues, and pinpointing exactly where things went wrong.',
  'daredevil',
  '🔴',
  '#DC2626',
  'specialist',
  ARRAY['debugging', 'tracing', 'investigation', 'root-cause-analysis']
)
ON CONFLICT (name) DO NOTHING;
