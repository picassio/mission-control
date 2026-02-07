/**
 * Component exports for Mission Control
 */

// Core UI Components
export { Modal, ConfirmModal } from "./Modal";
export type { ModalProps, ConfirmModalProps } from "./Modal";

export { Toggle } from "./Toggle";
export type { ToggleProps } from "./Toggle";

export { SearchableDropdown } from "./SearchableDropdown";
export type {
  SearchableDropdownProps,
  DropdownOption,
} from "./SearchableDropdown";

export { LiveIndicator } from "./LiveIndicator";
export type { LiveIndicatorProps, ConnectionStatus } from "./LiveIndicator";

export { RichTextEditor, RichTextViewer } from "./RichTextEditor";
export { LazyRichTextEditor, LazyRichTextViewer } from "./LazyRichTextEditor";

export { KeyboardShortcutsModal } from "./KeyboardShortcutsModal";

// Screen Reader & Accessibility
export {
  ScreenReaderAnnouncer,
  SkipLink,
  useAnnouncer,
  useLoadingAnnouncer,
  useFocusTrap,
} from "./ScreenReaderAnnouncer";

// Existing components
export { default as ConfirmDialog } from "./ConfirmDialog";
export { ScrollButtons } from "./ScrollButtons";
export { default as MentionInput } from "./MentionInput";
export { default as MissionQueue } from "./MissionQueue";
export { default as TaskCard } from "./TaskCard";
export { default as TaskDetail } from "./TaskDetail";
export { TopBar } from "./TopBar";

// Agent Management
export { IdentityEditorModal } from "./IdentityEditorModal";
export type { IdentityData } from "./IdentityEditorModal";
