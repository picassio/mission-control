/**
 * Keyboard Shortcuts Hook
 * 
 * Provides global keyboard shortcuts for the application.
 * Shortcuts are disabled when focus is in an input/textarea.
 */

import { useEffect, useCallback, useState } from 'react';

export interface KeyboardShortcut {
  /** Key or key combo (e.g., 'n', 'ctrl+k', 'shift+?') */
  key: string;
  /** Description shown in help modal */
  description: string;
  /** Category for grouping in help modal */
  category?: string;
  /** Handler function */
  handler: () => void;
  /** Whether shortcut works in inputs (default: false) */
  allowInInput?: boolean;
}

interface UseKeyboardShortcutsOptions {
  /** Whether shortcuts are enabled */
  enabled?: boolean;
  /** Shortcuts to register */
  shortcuts: KeyboardShortcut[];
}

/**
 * Check if element is an input that should block shortcuts
 */
function isInputElement(element: Element | null): boolean {
  if (!element) return false;
  const tagName = element.tagName.toLowerCase();
  if (tagName === 'input' || tagName === 'textarea' || tagName === 'select') {
    return true;
  }
  // Check for contenteditable
  if (element.getAttribute('contenteditable') === 'true') {
    return true;
  }
  return false;
}

/**
 * Parse key string into components
 */
function parseKey(keyStr: string): { key: string; ctrl: boolean; shift: boolean; alt: boolean; meta: boolean } {
  const parts = keyStr.toLowerCase().split('+');
  const key = parts[parts.length - 1];
  return {
    key,
    ctrl: parts.includes('ctrl') || parts.includes('control'),
    shift: parts.includes('shift'),
    alt: parts.includes('alt'),
    meta: parts.includes('meta') || parts.includes('cmd') || parts.includes('command'),
  };
}

/**
 * Check if keyboard event matches shortcut key
 */
function matchesKey(event: KeyboardEvent, keyStr: string): boolean {
  const parsed = parseKey(keyStr);
  const eventKey = event.key.toLowerCase();
  
  // Handle special keys
  const keyMatches = 
    eventKey === parsed.key ||
    event.code.toLowerCase() === `key${parsed.key}` ||
    event.code.toLowerCase() === `digit${parsed.key}`;
  
  return (
    keyMatches &&
    event.ctrlKey === parsed.ctrl &&
    event.shiftKey === parsed.shift &&
    event.altKey === parsed.alt &&
    event.metaKey === parsed.meta
  );
}

export function useKeyboardShortcuts({ enabled = true, shortcuts }: UseKeyboardShortcutsOptions) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (!enabled) return;
      
      // Find matching shortcut
      for (const shortcut of shortcuts) {
        if (matchesKey(event, shortcut.key)) {
          // Check if we should block in inputs
          if (!shortcut.allowInInput && isInputElement(document.activeElement)) {
            return;
          }
          
          event.preventDefault();
          shortcut.handler();
          return;
        }
      }
    },
    [enabled, shortcuts]
  );

  useEffect(() => {
    if (!enabled) return;
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [enabled, handleKeyDown]);
}

/**
 * Hook to show/hide keyboard shortcuts help modal
 */
export function useKeyboardShortcutsHelp() {
  const [isOpen, setIsOpen] = useState(false);
  
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);
  
  // Register ? shortcut to show help
  useKeyboardShortcuts({
    shortcuts: [
      {
        key: 'shift+?',
        description: 'Show keyboard shortcuts',
        handler: toggle,
      },
    ],
  });
  
  return { isOpen, open, close, toggle };
}

/**
 * Pre-defined shortcuts for common actions
 */
export const COMMON_SHORTCUTS: Record<string, Omit<KeyboardShortcut, 'handler'>> = {
  newTask: {
    key: 'n',
    description: 'Create new task',
    category: 'Tasks',
  },
  search: {
    key: '/',
    description: 'Focus search',
    category: 'Navigation',
  },
  help: {
    key: 'shift+?',
    description: 'Show keyboard shortcuts',
    category: 'Help',
  },
  escape: {
    key: 'escape',
    description: 'Close modal / Clear selection',
    category: 'General',
    allowInInput: true,
  },
  goToInbox: {
    key: '1',
    description: 'Go to Inbox column',
    category: 'Navigation',
  },
  goToAssigned: {
    key: '2',
    description: 'Go to Assigned column',
    category: 'Navigation',
  },
  goToInProgress: {
    key: '3',
    description: 'Go to In Progress column',
    category: 'Navigation',
  },
  goToReview: {
    key: '4',
    description: 'Go to Review column',
    category: 'Navigation',
  },
  goToDone: {
    key: '5',
    description: 'Go to Done column',
    category: 'Navigation',
  },
};

export default useKeyboardShortcuts;
