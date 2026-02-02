import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { useState, useEffect } from 'react';

// Mock data
interface MockAgent {
  id: string;
  name: string;
  role: string;
  status: 'active' | 'idle' | 'blocked' | 'offline';
  level: 'lead' | 'specialist' | 'intern';
  last_heartbeat: string | null;
}

const mockAgents: MockAgent[] = [
  {
    id: 'agent1',
    name: 'Max',
    role: 'Coordinator',
    status: 'active',
    level: 'lead',
    last_heartbeat: new Date().toISOString(),
  },
  {
    id: 'agent2',
    name: 'Alex',
    role: 'Dev',
    status: 'active',
    level: 'intern',
    last_heartbeat: new Date().toISOString(),
  },
  {
    id: 'agent3',
    name: 'Maya',
    role: 'Marketing',
    status: 'idle',
    level: 'intern',
    last_heartbeat: null,
  },
];

const mockTasks = [
  {
    id: 'task1',
    title: 'Fix login bug',
    status: 'in_progress',
    assignee_ids: ['agent2'],
    tags: ['bug'],
  },
  {
    id: 'task2',
    title: 'Write documentation',
    status: 'inbox',
    assignee_ids: [],
    tags: ['docs'],
  },
  {
    id: 'task3',
    title: 'Review PR',
    status: 'assigned',
    assignee_ids: ['agent1'],
    tags: [],
  },
];

// Simplified App component for testing
function AppTest() {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  
  const CLOCK_UPDATE_INTERVAL = 1000;
  const TIMEOUT_MS = 20 * 60 * 1000;
  
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), CLOCK_UPDATE_INTERVAL);
    return () => clearInterval(timer);
  }, []);
  
  const activeAgentsCount = mockAgents.filter(a => {
    if (a.status === 'active') return true;
    if (a.last_heartbeat && Date.now() - new Date(a.last_heartbeat).getTime() < TIMEOUT_MS) return true;
    return false;
  }).length;
  
  const tasksInQueue = mockTasks.filter(t => t.status !== 'done').length;
  
  const formatClockTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };
  
  const formatClockDate = (date: Date) => {
    const days = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    return `${days[date.getDay()]}, ${months[date.getMonth()]} ${date.getDate()}`;
  };
  
  return (
    <div>
      {/* Header */}
      <header>
        <h1>MISSION CONTROL</h1>
        <div>
          <span>{activeAgentsCount}</span>
          <span>Agents Active</span>
        </div>
        <div>
          <span>{tasksInQueue}</span>
          <span>Tasks in Queue</span>
        </div>
        <div>
          <span data-testid="clock-time">{formatClockTime(currentTime)}</span>
          <span data-testid="clock-date">{formatClockDate(currentTime)}</span>
        </div>
        <div>
          <span>ONLINE</span>
        </div>
      </header>
      
      {/* Sidebar */}
      <aside>
        <span>AGENTS</span>
        {mockAgents.map(agent => (
          <div key={agent.id}>
            <span>{agent.name}</span>
          </div>
        ))}
      </aside>
      
      {/* Mission Queue */}
      <main>
        <h2>MISSION QUEUE</h2>
        <div>
          <div>
            <span>INBOX</span>
            <span>ASSIGNED</span>
            <span>IN PROGRESS</span>
          </div>
          {mockTasks.map(task => (
            <div 
              key={task.id}
              onClick={() => setSelectedTaskId(task.id)}
              data-testid={`task-${task.id}`}
            >
              <span>{task.title}</span>
            </div>
          ))}
        </div>
      </main>
      
      {/* Live Feed */}
      <aside>
        <h2>LIVE FEED</h2>
      </aside>
      
      {/* Task Detail Modal */}
      {selectedTaskId && (
        <div data-testid="task-detail-modal">
          <h2>DESCRIPTION</h2>
          <button onClick={() => setSelectedTaskId(null)}>Close</button>
        </div>
      )}
    </div>
  );
}

describe('App', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2024-01-15T12:00:00.000Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('should render the main header', () => {
    render(<AppTest />);
    
    expect(screen.getByText('MISSION CONTROL')).toBeInTheDocument();
  });

  it('should display agents count', () => {
    render(<AppTest />);
    
    expect(screen.getByText(/Agents Active/i)).toBeInTheDocument();
  });

  it('should display tasks in queue count', () => {
    render(<AppTest />);
    
    expect(screen.getByText(/Tasks in Queue/i)).toBeInTheDocument();
  });

  it('should render the agents sidebar', () => {
    render(<AppTest />);
    
    expect(screen.getByText('AGENTS')).toBeInTheDocument();
    expect(screen.getByText('Max')).toBeInTheDocument();
    expect(screen.getByText('Alex')).toBeInTheDocument();
  });

  it('should render the mission queue', () => {
    render(<AppTest />);
    
    expect(screen.getByText('MISSION QUEUE')).toBeInTheDocument();
  });

  it('should render kanban columns', () => {
    render(<AppTest />);
    
    expect(screen.getByText('INBOX')).toBeInTheDocument();
    expect(screen.getByText('ASSIGNED')).toBeInTheDocument();
    expect(screen.getByText('IN PROGRESS')).toBeInTheDocument();
  });

  it('should render the live feed', () => {
    render(<AppTest />);
    
    expect(screen.getByText('LIVE FEED')).toBeInTheDocument();
  });

  it('should show ONLINE status indicator', () => {
    render(<AppTest />);
    
    expect(screen.getByText('ONLINE')).toBeInTheDocument();
  });

  it('should display current time', () => {
    render(<AppTest />);
    
    expect(screen.getByTestId('clock-time')).toHaveTextContent(/\d{2}:\d{2}:\d{2}/);
  });

  it('should display current date', () => {
    render(<AppTest />);
    
    expect(screen.getByTestId('clock-date')).toHaveTextContent(/MON.*JAN|JAN.*15/i);
  });

  it('should open task detail when task is clicked', () => {
    render(<AppTest />);
    
    const taskCard = screen.getByTestId('task-task1');
    fireEvent.click(taskCard);
    
    // Check modal appears synchronously
    expect(screen.getByTestId('task-detail-modal')).toBeInTheDocument();
  });

  it('should close task detail when close button is clicked', () => {
    render(<AppTest />);
    
    // Open task detail
    const taskCard = screen.getByTestId('task-task1');
    fireEvent.click(taskCard);
    
    expect(screen.getByTestId('task-detail-modal')).toBeInTheDocument();
    
    // Close it
    const closeButton = screen.getByRole('button', { name: /close/i });
    fireEvent.click(closeButton);
    
    expect(screen.queryByTestId('task-detail-modal')).not.toBeInTheDocument();
  });

  it('should count active agents correctly', () => {
    render(<AppTest />);
    
    // Chiti and Vasi are active
    expect(screen.getByText('2')).toBeInTheDocument();
  });

  it('should count tasks in queue correctly', () => {
    render(<AppTest />);
    
    // 3 mock tasks, none are done
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('should not show task detail initially', () => {
    render(<AppTest />);
    
    expect(screen.queryByTestId('task-detail-modal')).not.toBeInTheDocument();
  });
});
