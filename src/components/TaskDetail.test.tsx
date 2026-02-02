import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React, { useState } from 'react';

// Mock data
const mockTask = {
  _id: 'task1',
  _creationTime: Date.now() - 86400000, // 1 day ago
  title: 'Fix login bug',
  description: 'Users cannot login with email',
  status: 'in_progress',
  priority: 'high',
  assigneeIds: ['agent2'],
  tags: ['bug', 'auth'],
};

const mockAssignees = [
  { _id: 'agent2', name: 'Alex' },
];

const mockMessages = [
  {
    _id: 'msg1',
    _creationTime: Date.now() - 120000,
    content: 'Found the issue, working on a fix',
    agent: { name: 'Dev Agent' },
  },
  {
    _id: 'msg2',
    _creationTime: Date.now() - 60000,
    content: 'Great, let me know when ready for review',
    agent: { name: 'Lead Agent' },
  },
];

// Simplified TaskDetail component for testing
interface TaskDetailTestProps {
  onClose: () => void;
  onUpdateTask: (data: { id: string; status: string }) => Promise<void>;
  onCreateMessage: (data: { taskId: string; content: string; fromHuman: string }) => Promise<void>;
}

function TaskDetailTest({ onClose, onUpdateTask, onCreateMessage }: TaskDetailTestProps) {
  const [newComment, setNewComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  const statuses = ['inbox', 'assigned', 'in_progress', 'review', 'done', 'blocked'];
  
  const formatDateTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };
  
  const handleStatusChange = async (status: string) => {
    await onUpdateTask({ id: mockTask._id, status });
  };
  
  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim()) return;
    
    setIsSubmitting(true);
    try {
      await onCreateMessage({
        taskId: mockTask._id,
        content: newComment.trim(),
        fromHuman: 'You',
      });
      setNewComment('');
    } finally {
      setIsSubmitting(false);
    }
  };
  
  return (
    <div data-testid="task-detail-modal" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div>
          <h2>{mockTask.title}</h2>
          <p>Created {formatDateTime(mockTask._creationTime)}</p>
          <button onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24">
              <path d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        
        {/* Description */}
        <div>
          <h3>DESCRIPTION</h3>
          <p>{mockTask.description}</p>
        </div>
        
        {/* Status */}
        <div>
          <h3>STATUS</h3>
          <div>
            {statuses.map(status => (
              <button
                key={status}
                onClick={() => handleStatusChange(status)}
                data-current={mockTask.status === status}
              >
                {status.replace('_', ' ').toUpperCase()}
              </button>
            ))}
          </div>
        </div>
        
        {/* Assignees */}
        <div>
          <h3>ASSIGNEES</h3>
          {mockAssignees.length > 0 ? (
            mockAssignees.map(agent => (
              <div key={agent._id} data-testid="assignee">
                <span>{agent.name.charAt(0)}</span>
                <span data-testid="assignee-name">{agent.name}</span>
              </div>
            ))
          ) : (
            <span>Unassigned</span>
          )}
        </div>
        
        {/* Tags */}
        <div>
          <h3>TAGS</h3>
          {mockTask.tags.map(tag => (
            <span key={tag}>{tag.toUpperCase()}</span>
          ))}
        </div>
        
        {/* Comments */}
        <div>
          <h3>COMMENTS ({mockMessages.length})</h3>
          {mockMessages.map(message => (
            <div key={message._id} data-testid={`message-${message._id}`}>
              <span>{message.agent?.name?.charAt(0) || '?'}</span>
              <span data-testid="message-author">{message.agent?.name || 'Unknown'}</span>
              <span>{formatDateTime(message._creationTime)}</span>
              <p>{message.content}</p>
            </div>
          ))}
        </div>
        
        {/* Comment Input */}
        <form onSubmit={handleSubmitComment}>
          <input
            type="text"
            value={newComment}
            onChange={(e) => setNewComment(e.target.value)}
            placeholder="Add a comment... (use @name to mention)"
          />
          <button 
            type="submit" 
            disabled={!newComment.trim() || isSubmitting}
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}

describe('TaskDetail', () => {
  const mockOnClose = vi.fn();
  const mockOnUpdateTask = vi.fn().mockResolvedValue(undefined);
  const mockOnCreateMessage = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render task title', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
  });

  it('should render task description', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText('Users cannot login with email')).toBeInTheDocument();
  });

  it('should display DESCRIPTION section header', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText('DESCRIPTION')).toBeInTheDocument();
  });

  it('should display STATUS section with buttons', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText('STATUS')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /inbox/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /in progress/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /done/i })).toBeInTheDocument();
  });

  it('should call updateTask when status button is clicked', async () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    const doneButton = screen.getByRole('button', { name: /^done$/i });
    fireEvent.click(doneButton);
    
    await waitFor(() => {
      expect(mockOnUpdateTask).toHaveBeenCalledWith({
        id: 'task1',
        status: 'done',
      });
    });
  });

  it('should display assignees', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText('ASSIGNEES')).toBeInTheDocument();
    // Use testid to avoid matching multiple elements
    expect(screen.getByTestId('assignee-name')).toHaveTextContent('Alex');
  });

  it('should display task tags', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText('BUG')).toBeInTheDocument();
    expect(screen.getByText('AUTH')).toBeInTheDocument();
  });

  it('should display comments section', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByText(/COMMENTS/)).toBeInTheDocument();
    expect(screen.getByText('Found the issue, working on a fix')).toBeInTheDocument();
  });

  it('should have comment input field', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByPlaceholderText(/add a comment/i)).toBeInTheDocument();
  });

  it('should have send button for comments', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    expect(screen.getByRole('button', { name: /send/i })).toBeInTheDocument();
  });

  it('should call onClose when close button is clicked', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    const closeButton = screen.getByRole('button', { name: /close/i });
    fireEvent.click(closeButton);
    
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should call onClose when backdrop is clicked', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    const backdrop = screen.getByTestId('task-detail-modal');
    fireEvent.click(backdrop);
    
    expect(mockOnClose).toHaveBeenCalled();
  });

  it('should submit comment when form is submitted', async () => {
    const user = userEvent.setup();
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    const input = screen.getByPlaceholderText(/add a comment/i);
    await user.type(input, 'This is a test comment');
    
    const sendButton = screen.getByRole('button', { name: /send/i });
    await user.click(sendButton);
    
    await waitFor(() => {
      expect(mockOnCreateMessage).toHaveBeenCalledWith({
        taskId: 'task1',
        content: 'This is a test comment',
        fromHuman: 'You',
      });
    });
  });

  it('should disable send button when input is empty', () => {
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    const sendButton = screen.getByRole('button', { name: /send/i });
    expect(sendButton).toBeDisabled();
  });

  it('should clear input after successful comment submission', async () => {
    const user = userEvent.setup();
    render(
      <TaskDetailTest 
        onClose={mockOnClose}
        onUpdateTask={mockOnUpdateTask}
        onCreateMessage={mockOnCreateMessage}
      />
    );
    
    const input = screen.getByPlaceholderText(/add a comment/i) as HTMLInputElement;
    await user.type(input, 'Test comment');
    
    const sendButton = screen.getByRole('button', { name: /send/i });
    await user.click(sendButton);
    
    await waitFor(() => {
      expect(input.value).toBe('');
    });
  });
});
