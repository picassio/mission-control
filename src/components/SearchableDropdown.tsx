/**
 * SearchableDropdown Component
 *
 * A dropdown with search functionality, keyboard navigation,
 * and selected item checkmark (like TimeFlow).
 */

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { ChevronDown, Search, Check } from "lucide-react";
import { cn } from "../lib/utils";

export interface DropdownOption<T = string> {
  value: T;
  label: string;
  icon?: ReactNode;
  description?: string;
  disabled?: boolean;
}

export interface SearchableDropdownProps<T = string> {
  /** Selected value */
  value: T | null;
  /** Called when selection changes */
  onChange: (value: T) => void;
  /** Available options */
  options: DropdownOption<T>[];
  /** Placeholder when no selection */
  placeholder?: string;
  /** Placeholder for search input */
  searchPlaceholder?: string;
  /** Whether to show search input */
  searchable?: boolean;
  /** Whether dropdown is disabled */
  disabled?: boolean;
  /** Additional class name */
  className?: string;
  /** Render custom option content */
  renderOption?: (option: DropdownOption<T>) => ReactNode;
  /** Empty state message */
  emptyMessage?: string;
  /** Allow clearing selection */
  clearable?: boolean;
  /** Label to show for null/cleared state */
  clearLabel?: string;
}

export function SearchableDropdown<T = string>({
  value,
  onChange,
  options,
  placeholder = "Select...",
  searchPlaceholder = "Search...",
  searchable = true,
  disabled = false,
  className,
  renderOption,
  emptyMessage = "No options found",
  clearable = false,
  clearLabel = "None",
}: SearchableDropdownProps<T>) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightedIndex, setHighlightedIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);

  // Filter options based on search
  const filteredOptions = options.filter((option) =>
    option.label.toLowerCase().includes(search.toLowerCase()),
  );

  // Get selected option
  const selectedOption = options.find((o) => o.value === value);

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setSearch("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Focus search input when opening
  useEffect(() => {
    if (isOpen && searchable) {
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }
  }, [isOpen, searchable]);

  // Reset highlighted index when filtering
  useEffect(() => {
    setHighlightedIndex(0);
  }, [search]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (!isOpen) {
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
          e.preventDefault();
          setIsOpen(true);
        }
        return;
      }

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setHighlightedIndex((prev) =>
            Math.min(prev + 1, filteredOptions.length - 1),
          );
          break;
        case "ArrowUp":
          e.preventDefault();
          setHighlightedIndex((prev) => Math.max(prev - 1, 0));
          break;
        case "Enter":
          e.preventDefault();
          if (filteredOptions[highlightedIndex]) {
            const option = filteredOptions[highlightedIndex];
            if (!option.disabled) {
              onChange(option.value);
              setIsOpen(false);
              setSearch("");
            }
          }
          break;
        case "Escape":
          e.preventDefault();
          setIsOpen(false);
          setSearch("");
          break;
      }
    },
    [isOpen, filteredOptions, highlightedIndex, onChange],
  );

  // Handle option selection
  const handleSelect = (option: DropdownOption<T>) => {
    if (option.disabled) return;
    onChange(option.value);
    setIsOpen(false);
    setSearch("");
  };

  // Handle clear
  const handleClear = () => {
    onChange(null as T);
    setIsOpen(false);
    setSearch("");
  };

  return (
    <div ref={containerRef} className={cn("relative", className)}>
      {/* Trigger button */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen(!isOpen)}
        onKeyDown={handleKeyDown}
        disabled={disabled}
        className={cn(
          "dropdown-trigger",
          isOpen && "open",
          disabled && "opacity-50 cursor-not-allowed",
        )}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="flex items-center gap-2 truncate">
          {selectedOption?.icon}
          <span className={!selectedOption ? "text-text-muted" : ""}>
            {selectedOption?.label || placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "w-4 h-4 text-text-muted dropdown-trigger-icon",
            isOpen && "rotate-180",
          )}
        />
      </button>

      {/* Dropdown menu */}
      {isOpen && (
        <div className="dropdown-menu">
          {/* Search input */}
          {searchable && (
            <div className="dropdown-search">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={searchPlaceholder}
                  className="dropdown-search-input"
                />
              </div>
            </div>
          )}

          {/* Options list */}
          <div ref={optionsRef} className="dropdown-options" role="listbox">
            {/* Clear option */}
            {clearable && !search && (
              <button
                type="button"
                onClick={handleClear}
                className={cn(
                  "dropdown-option w-full text-left",
                  value === null && "selected",
                )}
                role="option"
                aria-selected={value === null}
              >
                <span>{clearLabel}</span>
                {value === null && (
                  <Check className="w-4 h-4 dropdown-option-check" />
                )}
              </button>
            )}

            {/* Filtered options */}
            {filteredOptions.length === 0 ? (
              <div className="dropdown-empty">{emptyMessage}</div>
            ) : (
              filteredOptions.map((option, index) => (
                <button
                  key={String(option.value)}
                  type="button"
                  onClick={() => handleSelect(option)}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  className={cn(
                    "dropdown-option w-full text-left",
                    option.value === value && "selected",
                    index === highlightedIndex && "bg-bg-hover",
                    option.disabled && "opacity-50 cursor-not-allowed",
                  )}
                  role="option"
                  aria-selected={option.value === value}
                  aria-disabled={option.disabled}
                >
                  {renderOption ? (
                    renderOption(option)
                  ) : (
                    <>
                      <span className="flex items-center gap-2 truncate">
                        {option.icon}
                        <span>{option.label}</span>
                        {option.description && (
                          <span className="text-text-muted text-xs">
                            {option.description}
                          </span>
                        )}
                      </span>
                      {option.value === value && (
                        <Check className="w-4 h-4 dropdown-option-check flex-shrink-0" />
                      )}
                    </>
                  )}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default SearchableDropdown;
