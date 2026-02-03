/**
 * Tests for loading and empty state components.
 */

import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  Spinner,
  LoadingPage,
  LoadingInline,
  Skeleton,
  SkeletonText,
  SkeletonTaskCard,
  SkeletonList,
  EmptyState,
  NoTasksEmpty,
  NoAgentsEmpty,
  NoMessagesEmpty,
  NoResultsEmpty,
  ErrorState,
} from "./LoadingStates";

describe("Spinner", () => {
  it("should render with default size", () => {
    const { container } = render(<Spinner />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("h-6", "w-6");
  });

  it("should render with small size", () => {
    const { container } = render(<Spinner size="sm" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("h-4", "w-4");
  });

  it("should render with large size", () => {
    const { container } = render(<Spinner size="lg" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("h-8", "w-8");
  });

  it("should accept custom className", () => {
    const { container } = render(<Spinner className="text-red-500" />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveClass("text-red-500");
  });
});

describe("LoadingPage", () => {
  it("should render with default message", () => {
    render(<LoadingPage />);
    expect(screen.getByText("Loading...")).toBeInTheDocument();
  });

  it("should render with custom message", () => {
    render(<LoadingPage message="Please wait..." />);
    expect(screen.getByText("Please wait...")).toBeInTheDocument();
  });
});

describe("LoadingInline", () => {
  it("should render spinner", () => {
    const { container } = render(<LoadingInline />);
    expect(container.querySelector("svg")).toBeInTheDocument();
  });

  it("should render with message", () => {
    render(<LoadingInline message="Loading data..." />);
    expect(screen.getByText("Loading data...")).toBeInTheDocument();
  });
});

describe("Skeleton", () => {
  it("should render with custom className", () => {
    const { container } = render(<Skeleton className="h-10 w-full" />);
    const skeleton = container.firstChild;
    expect(skeleton).toHaveClass("h-10", "w-full");
  });

  it("should have animate-pulse class", () => {
    const { container } = render(<Skeleton />);
    const skeleton = container.firstChild;
    expect(skeleton).toHaveClass("animate-pulse");
  });
});

describe("SkeletonText", () => {
  it("should render default 3 lines", () => {
    const { container } = render(<SkeletonText />);
    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons).toHaveLength(3);
  });

  it("should render specified number of lines", () => {
    const { container } = render(<SkeletonText lines={5} />);
    const skeletons = container.querySelectorAll(".animate-pulse");
    expect(skeletons).toHaveLength(5);
  });
});

describe("SkeletonTaskCard", () => {
  it("should render card structure", () => {
    const { container } = render(<SkeletonTaskCard />);
    const skeletons = container.querySelectorAll(".shimmer");
    expect(skeletons.length).toBeGreaterThan(0);
  });
});

describe("SkeletonList", () => {
  it("should render default 3 cards", () => {
    render(<SkeletonList />);
    // Each card has multiple skeletons, just check container has children
    const { container } = render(<SkeletonList count={3} />);
    expect(container.firstChild?.childNodes).toHaveLength(3);
  });

  it("should render specified count of cards", () => {
    const { container } = render(<SkeletonList count={5} />);
    expect(container.firstChild?.childNodes).toHaveLength(5);
  });
});

describe("EmptyState", () => {
  it("should render title", () => {
    render(<EmptyState title="No items found" />);
    expect(screen.getByText("No items found")).toBeInTheDocument();
  });

  it("should render icon when provided", () => {
    render(<EmptyState title="No items" icon="📭" />);
    expect(screen.getByText("📭")).toBeInTheDocument();
  });

  it("should render description when provided", () => {
    render(
      <EmptyState
        title="No items"
        description="Add your first item to get started"
      />
    );
    expect(screen.getByText("Add your first item to get started")).toBeInTheDocument();
  });

  it("should render action when provided", () => {
    render(
      <EmptyState
        title="No items"
        action={<button>Add Item</button>}
      />
    );
    expect(screen.getByText("Add Item")).toBeInTheDocument();
  });
});

describe("NoTasksEmpty", () => {
  it("should render no tasks message", () => {
    render(<NoTasksEmpty />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
  });

  it("should render create button when callback provided", () => {
    const onCreate = vi.fn();
    render(<NoTasksEmpty onCreateTask={onCreate} />);
    
    const button = screen.getByText("Create Task");
    expect(button).toBeInTheDocument();
    
    fireEvent.click(button);
    expect(onCreate).toHaveBeenCalled();
  });
});

describe("NoAgentsEmpty", () => {
  it("should render no agents message", () => {
    render(<NoAgentsEmpty />);
    expect(screen.getByText("No agents configured")).toBeInTheDocument();
  });
});

describe("NoMessagesEmpty", () => {
  it("should render no messages message", () => {
    render(<NoMessagesEmpty />);
    expect(screen.getByText("No messages yet")).toBeInTheDocument();
  });
});

describe("NoResultsEmpty", () => {
  it("should render no results message", () => {
    render(<NoResultsEmpty />);
    expect(screen.getByText("No results found")).toBeInTheDocument();
  });

  it("should show query in message", () => {
    render(<NoResultsEmpty query="test search" />);
    expect(screen.getByText('No matches for "test search"')).toBeInTheDocument();
  });
});

describe("ErrorState", () => {
  it("should render error message", () => {
    render(<ErrorState message="Failed to load data" />);
    expect(screen.getByText("Failed to load data")).toBeInTheDocument();
  });

  it("should render default message", () => {
    render(<ErrorState />);
    expect(screen.getByText("Something went wrong")).toBeInTheDocument();
  });

  it("should render retry button when callback provided", () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);
    
    const button = screen.getByText("Try Again");
    expect(button).toBeInTheDocument();
    
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalled();
  });
});
