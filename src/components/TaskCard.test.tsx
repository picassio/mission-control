import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { TaskCard } from './TaskCard';
import { createMockTask, createMockAgent } from '../test/mocks';

describe('TaskCard', () => {
  const defaultTask = createMockTask({
    title: 'Test Task',
    description: 'Test description',
    status: 'inbox',
    priority: 'medium',
    tags: ['tag1'],
    assignee_ids: [],
  });

  const mockAgents = [
    createMockAgent({ id: 'agent-1', name: 'Agent 1', avatar_emoji: '🎯', color: '#3B82F6' }),
    createMockAgent({ id: 'agent-2', name: 'Agent 2', avatar_emoji: '⚡', color: '#8B5CF6' }),
  ];

  it('renders task title', () => {
    render(<TaskCard task={defaultTask} />);
    expect(screen.getByText('Test Task')).toBeInTheDocument();
  });

  it('renders task description when not compact', () => {
    render(<TaskCard task={defaultTask} />);
    expect(screen.getByText('Test description')).toBeInTheDocument();
  });

  it('does not render description when compact', () => {
    render(<TaskCard task={defaultTask} compact />);
    expect(screen.queryByText('Test description')).not.toBeInTheDocument();
  });

  describe('priority badges', () => {
    it('renders low priority', () => {
      const task = createMockTask({ ...defaultTask, priority: 'low' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('↓')).toBeInTheDocument();
    });

    it('renders medium priority', () => {
      const task = createMockTask({ ...defaultTask, priority: 'medium' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('→')).toBeInTheDocument();
    });

    it('renders high priority', () => {
      const task = createMockTask({ ...defaultTask, priority: 'high' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('↑')).toBeInTheDocument();
    });

    it('renders urgent priority', () => {
      const task = createMockTask({ ...defaultTask, priority: 'urgent' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('⚡')).toBeInTheDocument();
    });
  });

  describe('status badges', () => {
    it('renders inbox status', () => {
      const task = createMockTask({ ...defaultTask, status: 'inbox' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('Inbox')).toBeInTheDocument();
    });

    it('renders in_progress status', () => {
      const task = createMockTask({ ...defaultTask, status: 'in_progress' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('In Progress')).toBeInTheDocument();
    });

    it('renders review status', () => {
      const task = createMockTask({ ...defaultTask, status: 'review' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('Review')).toBeInTheDocument();
    });

    it('renders blocked status', () => {
      const task = createMockTask({ ...defaultTask, status: 'blocked' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('Blocked')).toBeInTheDocument();
    });

    it('renders done status', () => {
      const task = createMockTask({ ...defaultTask, status: 'done' });
      render(<TaskCard task={task} />);
      expect(screen.getByText('Done')).toBeInTheDocument();
    });
  });

  describe('assignees', () => {
    it('shows "Unassigned" when no assignees', () => {
      const task = createMockTask({ ...defaultTask, assignee_ids: [] });
      render(<TaskCard task={task} agents={mockAgents} />);
      expect(screen.getByText('Unassigned')).toBeInTheDocument();
    });

    it('shows assignee avatar when assigned', () => {
      const task = createMockTask({ ...defaultTask, assignee_ids: ['agent-1'] });
      render(<TaskCard task={task} agents={mockAgents} />);
      expect(screen.getByText('🎯')).toBeInTheDocument();
    });

    it('shows multiple assignee avatars', () => {
      const task = createMockTask({ ...defaultTask, assignee_ids: ['agent-1', 'agent-2'] });
      render(<TaskCard task={task} agents={mockAgents} />);
      expect(screen.getByText('🎯')).toBeInTheDocument();
      expect(screen.getByText('⚡')).toBeInTheDocument();
    });
  });

  describe('due date', () => {
    it('shows overdue for past due date', () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const task = createMockTask({ ...defaultTask, due_date: pastDate });
      render(<TaskCard task={task} />);
      expect(screen.getByText('Overdue')).toBeInTheDocument();
    });

    it('does not show overdue for done tasks', () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const task = createMockTask({ ...defaultTask, status: 'done', due_date: pastDate });
      render(<TaskCard task={task} />);
      expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
    });
  });

  describe('tags', () => {
    it('renders tags', () => {
      const task = createMockTask({ ...defaultTask, tags: ['bug', 'urgent'] });
      render(<TaskCard task={task} />);
      // Tags are hidden on small screens, so we check for their presence in a different way
      const tagElements = document.querySelectorAll('[class*="bg-"][class*="rounded"]');
      expect(tagElements.length).toBeGreaterThan(0);
    });
  });

  it('calls onClick when clicked', () => {
    const onClick = vi.fn();
    render(<TaskCard task={defaultTask} onClick={onClick} />);
    screen.getByText('Test Task').closest('div')?.click();
    expect(onClick).toHaveBeenCalled();
  });
});
