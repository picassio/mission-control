import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { AgentsSidebar } from './AgentsSidebar';
import { createMockAgent, mockAgents } from '../test/mocks';

describe('AgentsSidebar', () => {
  it('renders the agents header', () => {
    render(<AgentsSidebar agents={[]} />);
    expect(screen.getByText('AGENTS')).toBeInTheDocument();
  });

  it('shows agent count', () => {
    render(<AgentsSidebar agents={mockAgents} />);
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('renders each agent', () => {
    render(<AgentsSidebar agents={mockAgents} />);
    expect(screen.getByText('Jarvis')).toBeInTheDocument();
    expect(screen.getByText('Shuri')).toBeInTheDocument();
    expect(screen.getByText('Friday')).toBeInTheDocument();
  });

  it('renders agent roles', () => {
    render(<AgentsSidebar agents={mockAgents} />);
    expect(screen.getByText('Squad Lead')).toBeInTheDocument();
    expect(screen.getByText('Tech Innovator')).toBeInTheDocument();
    expect(screen.getByText('Assistant AI')).toBeInTheDocument();
  });

  it('renders agent avatars', () => {
    render(<AgentsSidebar agents={mockAgents} />);
    expect(screen.getByText('🎯')).toBeInTheDocument();
    expect(screen.getByText('⚡')).toBeInTheDocument();
    expect(screen.getByText('🤖')).toBeInTheDocument();
  });

  describe('level badges', () => {
    it('shows LEAD badge for lead agents', () => {
      render(<AgentsSidebar agents={mockAgents} />);
      expect(screen.getByText('LEAD')).toBeInTheDocument();
    });

    it('shows SPC badge for specialist agents', () => {
      render(<AgentsSidebar agents={mockAgents} />);
      expect(screen.getByText('SPC')).toBeInTheDocument();
    });

    it('shows INT badge for intern agents', () => {
      render(<AgentsSidebar agents={mockAgents} />);
      expect(screen.getByText('INT')).toBeInTheDocument();
    });
  });

  describe('status indicators', () => {
    it('shows WORKING status for active agents', () => {
      const agents = [createMockAgent({ status: 'active' })];
      render(<AgentsSidebar agents={agents} />);
      expect(screen.getByText('WORKING')).toBeInTheDocument();
    });

    it('shows BLOCKED status for blocked agents', () => {
      const agents = [createMockAgent({ status: 'blocked' })];
      render(<AgentsSidebar agents={agents} />);
      expect(screen.getByText('BLOCKED')).toBeInTheDocument();
    });

    it('shows STANDBY status for idle agents', () => {
      const agents = [createMockAgent({ status: 'idle' })];
      render(<AgentsSidebar agents={agents} />);
      expect(screen.getByText('STANDBY')).toBeInTheDocument();
    });

    it('shows OFFLINE status for offline agents', () => {
      const agents = [createMockAgent({ status: 'offline' })];
      render(<AgentsSidebar agents={agents} />);
      expect(screen.getByText('OFFLINE')).toBeInTheDocument();
    });

    it('shows WORKING for idle agent with recent heartbeat', () => {
      const agents = [createMockAgent({ 
        status: 'idle',
        last_heartbeat: new Date().toISOString()
      })];
      render(<AgentsSidebar agents={agents} />);
      expect(screen.getByText('WORKING')).toBeInTheDocument();
    });

    it('shows STANDBY for idle agent with old heartbeat', () => {
      const oldDate = new Date(Date.now() - 30 * 60 * 1000).toISOString(); // 30 min ago
      const agents = [createMockAgent({ 
        status: 'idle',
        last_heartbeat: oldDate
      })];
      render(<AgentsSidebar agents={agents} />);
      expect(screen.getByText('STANDBY')).toBeInTheDocument();
    });
  });

  it('renders empty state when no agents', () => {
    render(<AgentsSidebar agents={[]} />);
    expect(screen.getByText('0')).toBeInTheDocument();
  });
});
