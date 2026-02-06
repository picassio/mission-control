-- Add 'comment' to activity_type enum
-- This allows agents and users to post comments on tasks

ALTER TYPE activity_type ADD VALUE IF NOT EXISTS 'comment';
