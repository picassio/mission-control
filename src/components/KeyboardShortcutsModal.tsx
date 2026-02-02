/**
 * Keyboard Shortcuts Help Modal
 * 
 * Displays all available keyboard shortcuts grouped by category.
 */

import { Modal } from './Modal';
import { Keyboard } from 'lucide-react';
import { COMMON_SHORTCUTS } from '../hooks/useKeyboardShortcuts';

interface KeyboardShortcutsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

// Group shortcuts by category
const shortcutsByCategory = Object.entries(COMMON_SHORTCUTS).reduce(
  (acc, [_, shortcut]) => {
    const category = shortcut.category || 'General';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(shortcut);
    return acc;
  },
  {} as Record<string, typeof COMMON_SHORTCUTS[string][]>
);

// Order of categories
const categoryOrder = ['Navigation', 'Tasks', 'General', 'Help'];

export function KeyboardShortcutsModal({ isOpen, onClose }: KeyboardShortcutsModalProps) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Keyboard className="w-5 h-5 text-accent-500" />
          <span>Keyboard Shortcuts</span>
        </div>
      }
      size="md"
    >
      <div className="space-y-6">
        {categoryOrder.map((category) => {
          const shortcuts = shortcutsByCategory[category];
          if (!shortcuts || shortcuts.length === 0) return null;

          return (
            <div key={category}>
              <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-3">
                {category}
              </h3>
              <div className="space-y-2">
                {shortcuts.map((shortcut, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between py-2 px-3 rounded-lg bg-bg-main"
                  >
                    <span className="text-sm text-text-secondary">
                      {shortcut.description}
                    </span>
                    <KeyCombo keys={shortcut.key} />
                  </div>
                ))}
              </div>
            </div>
          );
        })}
        
        <div className="pt-4 border-t border-border text-center">
          <p className="text-xs text-text-muted">
            Press <kbd className="kbd">?</kbd> anytime to show this help
          </p>
        </div>
      </div>
    </Modal>
  );
}

/**
 * Renders a key combination with proper styling
 */
function KeyCombo({ keys }: { keys: string }) {
  const parts = keys.split('+');
  
  const formatKey = (key: string): string => {
    const keyMap: Record<string, string> = {
      'ctrl': '⌃',
      'control': '⌃',
      'shift': '⇧',
      'alt': '⌥',
      'meta': '⌘',
      'cmd': '⌘',
      'command': '⌘',
      'escape': 'Esc',
      'enter': '↵',
      'space': '␣',
      'arrowup': '↑',
      'arrowdown': '↓',
      'arrowleft': '←',
      'arrowright': '→',
    };
    
    const lowerKey = key.toLowerCase();
    return keyMap[lowerKey] || key.toUpperCase();
  };

  return (
    <div className="flex items-center gap-1">
      {parts.map((part, index) => (
        <span key={index}>
          {index > 0 && <span className="text-text-muted mx-0.5">+</span>}
          <kbd className="kbd">{formatKey(part)}</kbd>
        </span>
      ))}
    </div>
  );
}

export default KeyboardShortcutsModal;
