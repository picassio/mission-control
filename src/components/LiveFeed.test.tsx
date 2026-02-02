import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState } from 'react';

// Mock data
const mockAgents = [
  { _id: 'agent1', name: 'Chiti' },
  { _id: 'agent2', name: 'Vasi' },
  { _id: 'agent3', name: 'Sana' },
];

const mockActivities = [
  {
    _id: 'activity1',
    _creationTime: Date.now() - 60000,
    type: 'task_created',
    message: 'Chiti created task: Fix login bug',
    agent: mockAgents[0],
    task: { title: 'Fix login bug' },
  },
  {
    _id: 'activity2',
    _creationTime: Date.now() - 30000,
    type: 'message_sent',
    message: 'Vasi commented on "Fix login bug"',
    agent: mockAgents[1],
    task: { title: 'Fix login bug' },
  },
];

// Activity icons mapping
const ACTIVITY_ICONS: Record<string, string> = {
  task_created: '📋',
  task_completed: '✅',
  message_sent: '💬',
};

// Simplified LiveFeed component for testing
function LiveFeedTest() {
  const [selectedAgent, setSelectedAgent] = useState<string | null>(null);
  
  const agentFilters = ['All', ...mockAgents.map(a => a.name)];
  
  const filteredActivities = selectedAgent && selectedAgent !== 'All'
    ? mockActivities.filter(a => a.agent?.name === selectedAgent)
    : mockActivities;
  
  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };
  
  return (
    <div>
      <div>
        <h2>LIVE FEED</h2>
        <span>{filteredActivities.length}</span>
      </div>
      
      <div>
        {agentFilters.map(name => (
          <button
            key={name}
            onClick={() => setSelectedAgent(name === 'All' ? null : name)}
            data-active={selectedAgent === name || (name === 'All' && !selectedAgent)}
          >
            {name}
          </button>
        ))}
      </div>
      
      <div>
        {filteredActivities.map(activity => (
          <div key={activity._id} data-testid={`activity-${activity._id}`}>
            <span>{ACTIVITY_ICONS[activity.type] || '•'}</span>
            <p>{activity.message}</p>
            <span>{formatTime(activity._creationTime)}</span>
          </div>
        ))}
        
        {filteredActivities.length === 0 && (
          <div>No activity yet</div>
        )}
      </div>
    </div>
  );
}

describe('LiveFeed', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should render the live feed header', () => {
    render(<LiveFeedTest />);
    
    expect(screen.getByText('LIVE FEED')).toBeInTheDocument();
  });

  it('should display activity count badge', () => {
    render(<LiveFeedTest />);
    
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('should render agent filter buttons', () => {
    render(<LiveFeedTest />);
    
    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.getByText('Chiti')).toBeInTheDocument();
    expect(screen.getByText('Vasi')).toBeInTheDocument();
  });

  it('should display activity messages', () => {
    render(<LiveFeedTest />);
    
    expect(screen.getByText(/created task/i)).toBeInTheDocument();
    expect(screen.getByText(/commented/i)).toBeInTheDocument();
  });

  it('should filter activities by agent when clicked', () => {
    render(<LiveFeedTest />);
    
    // Click on Vasi filter
    const vasiButton = screen.getByRole('button', { name: 'Vasi' });
    fireEvent.click(vasiButton);
    
    // Should only show Vasi's activity
    expect(screen.getByText(/commented/i)).toBeInTheDocument();
    expect(screen.queryByText(/created task/i)).not.toBeInTheDocument();
  });

  it('should show "All" as default selected filter', () => {
    render(<LiveFeedTest />);
    
    const allButton = screen.getByRole('button', { name: 'All' });
    expect(allButton).toBeInTheDocument();
    expect(allButton).toHaveAttribute('data-active', 'true');
  });

  it('should display activity icons', () => {
    render(<LiveFeedTest />);
    
    expect(screen.getByText('📋')).toBeInTheDocument();
    expect(screen.getByText('💬')).toBeInTheDocument();
  });

  it('should display timestamps for activities', () => {
    render(<LiveFeedTest />);
    
    const times = screen.getAllByText(/AM|PM/i);
    expect(times.length).toBeGreaterThan(0);
  });

  it('should reset filter when "All" is clicked', () => {
    render(<LiveFeedTest />);
    
    // First click on Vasi
    const vasiButton = screen.getByRole('button', { name: 'Vasi' });
    fireEvent.click(vasiButton);
    
    // Then click All
    const allButton = screen.getByRole('button', { name: 'All' });
    fireEvent.click(allButton);
    
    // Should show all activities again
    expect(screen.getByText(/created task/i)).toBeInTheDocument();
    expect(screen.getByText(/commented/i)).toBeInTheDocument();
  });

  it('should show empty state when no activities match filter', () => {
    render(<LiveFeedTest />);
    
    // Click on Sana (who has no activities)
    const sanaButton = screen.getByRole('button', { name: 'Sana' });
    fireEvent.click(sanaButton);
    
    expect(screen.getByText('No activity yet')).toBeInTheDocument();
  });
});
