-- Add subscriber_update event type for batched subscriber notifications
ALTER TYPE event_type ADD VALUE IF NOT EXISTS 'subscriber_update';
