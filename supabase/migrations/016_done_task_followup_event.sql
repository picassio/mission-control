-- Add done_task_followup event type for substantive mentions on completed tasks
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'done_task_followup';
