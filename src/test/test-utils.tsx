import React, { ReactElement } from 'react';
import { render, RenderOptions } from '@testing-library/react';
import { vi } from 'vitest';

// Mock provider wrapper
const TestWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return <>{children}</>;
};

// Custom render function with providers
interface CustomRenderOptions extends Omit<RenderOptions, 'wrapper'> {
  // Add any custom options here
}

function customRender(ui: ReactElement, options?: CustomRenderOptions) {
  const { ...renderOptions } = options || {};

  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return <TestWrapper>{children}</TestWrapper>;
  };

  return render(ui, { wrapper: Wrapper, ...renderOptions });
}

// Re-export everything from testing-library
export * from '@testing-library/react';
export { customRender as render };

// Helper to wait for async operations
export const waitForAsync = () => new Promise((resolve) => setTimeout(resolve, 0));

// Helper to create mock event
export function createMockEvent(overrides = {}) {
  return {
    preventDefault: vi.fn(),
    stopPropagation: vi.fn(),
    target: { value: '' },
    ...overrides,
  };
}

// Helper to mock date
export function mockDate(date: Date) {
  vi.useFakeTimers();
  vi.setSystemTime(date);
  return () => vi.useRealTimers();
}

// Helper to generate test IDs
export function testId(name: string) {
  return `[data-testid="${name}"]`;
}
