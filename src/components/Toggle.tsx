/**
 * Toggle Switch Component
 *
 * A pill-shaped toggle switch with smooth animation.
 * Supports disabled state, labels, and accessibility.
 */

import { cn } from "../lib/utils";

export interface ToggleProps {
  /** Whether the toggle is checked */
  checked: boolean;
  /** Called when toggle state changes */
  onChange: (checked: boolean) => void;
  /** Whether the toggle is disabled */
  disabled?: boolean;
  /** Label text */
  label?: string;
  /** Description text below label */
  description?: string;
  /** Size variant */
  size?: "sm" | "md" | "lg";
  /** Additional class name */
  className?: string;
  /** ID for the toggle (for label association) */
  id?: string;
}

const sizeConfig = {
  sm: {
    track: "w-8 h-4",
    thumb: "w-3 h-3",
    translate: "translate-x-4",
    offset: "top-0.5 left-0.5",
  },
  md: {
    track: "w-11 h-6",
    thumb: "w-5 h-5",
    translate: "translate-x-5",
    offset: "top-0.5 left-0.5",
  },
  lg: {
    track: "w-14 h-7",
    thumb: "w-6 h-6",
    translate: "translate-x-7",
    offset: "top-0.5 left-0.5",
  },
};

export function Toggle({
  checked,
  onChange,
  disabled = false,
  label,
  description,
  size = "md",
  className,
  id,
}: ToggleProps) {
  const config = sizeConfig[size];

  const handleClick = () => {
    if (!disabled) {
      onChange(!checked);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      if (!disabled) {
        onChange(!checked);
      }
    }
  };

  const toggleElement = (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-disabled={disabled}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      className={cn(
        "toggle relative rounded-full transition-colors",
        config.track,
        checked ? "bg-accent-500" : "bg-base-600",
        disabled && "opacity-50 cursor-not-allowed",
        !disabled && "cursor-pointer hover:opacity-90",
        className,
      )}
    >
      <span
        className={cn(
          "toggle-thumb absolute rounded-full bg-white shadow-sm transition-transform",
          config.thumb,
          config.offset,
          checked && config.translate,
        )}
      />
    </button>
  );

  // If no label, return just the toggle
  if (!label) {
    return toggleElement;
  }

  // With label, wrap in a flex container
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <label
          htmlFor={id}
          className={cn(
            "block text-sm font-medium text-text-primary",
            disabled && "opacity-50",
          )}
        >
          {label}
        </label>
        {description && (
          <p
            className={cn(
              "text-sm text-text-muted mt-0.5",
              disabled && "opacity-50",
            )}
          >
            {description}
          </p>
        )}
      </div>
      {toggleElement}
    </div>
  );
}

export default Toggle;
