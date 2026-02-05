/**
 * Monitoring utilities for tracking performance and errors.
 * Integrates with external monitoring services.
 */

// Types
interface PerformanceMetric {
  name: string;
  value: number;
  unit: "ms" | "count" | "percent" | "bytes";
  tags?: Record<string, string>;
  timestamp: number;
}

interface ErrorEvent {
  message: string;
  stack?: string;
  context?: Record<string, unknown>;
  severity: "error" | "warning" | "info";
  timestamp: number;
}

interface UserAction {
  action: string;
  category: string;
  label?: string;
  value?: number;
  timestamp: number;
}

// Configuration
const config = {
  enabled: import.meta.env.VITE_ENABLE_ANALYTICS === "true",
  debug: import.meta.env.VITE_ENABLE_DEBUG === "true",
  sampleRate: 0.1, // 10% sampling for performance metrics
};

// Metric buffer for batching
const metricBuffer: PerformanceMetric[] = [];
const errorBuffer: ErrorEvent[] = [];
const FLUSH_INTERVAL = 30000; // 30 seconds
const MAX_BUFFER_SIZE = 100;

// Track cleanup resources
let flushInterval: ReturnType<typeof setInterval> | null = null;
let errorHandler: ((event: globalThis.ErrorEvent) => void) | null = null;
let rejectionHandler: ((event: PromiseRejectionEvent) => void) | null = null;
let visibilityHandler: (() => void) | null = null;

/**
 * Initialize monitoring.
 * Call this once at app startup.
 * Returns a cleanup function to remove listeners.
 */
export function initMonitoring(): (() => void) | void {
  if (!config.enabled) {
    if (config.debug) {
      console.log("[Monitoring] Disabled");
    }
    return;
  }

  // Set up periodic flush
  flushInterval = setInterval(flushMetrics, FLUSH_INTERVAL);

  // Set up error handlers
  errorHandler = (event: globalThis.ErrorEvent) => {
    trackError({
      message: event.message,
      stack: event.error?.stack,
      context: {
        filename: event.filename,
        lineno: event.lineno,
        colno: event.colno,
      },
      severity: "error",
    });
  };
  window.addEventListener("error", errorHandler);

  rejectionHandler = (event: PromiseRejectionEvent) => {
    trackError({
      message: `Unhandled Promise Rejection: ${event.reason}`,
      stack: event.reason?.stack,
      severity: "error",
    });
  };
  window.addEventListener("unhandledrejection", rejectionHandler);

  // Track page visibility changes
  visibilityHandler = () => {
    if (document.visibilityState === "hidden") {
      flushMetrics();
    }
  };
  document.addEventListener("visibilitychange", visibilityHandler);

  if (config.debug) {
    console.log("[Monitoring] Initialized");
  }

  // Return cleanup function
  return () => {
    if (flushInterval) {
      clearInterval(flushInterval);
      flushInterval = null;
    }
    if (errorHandler) {
      window.removeEventListener("error", errorHandler);
      errorHandler = null;
    }
    if (rejectionHandler) {
      window.removeEventListener("unhandledrejection", rejectionHandler);
      rejectionHandler = null;
    }
    if (visibilityHandler) {
      document.removeEventListener("visibilitychange", visibilityHandler);
      visibilityHandler = null;
    }
    if (config.debug) {
      console.log("[Monitoring] Cleaned up");
    }
  };
}

/**
 * Track a performance metric.
 */
export function trackMetric(
  name: string,
  value: number,
  unit: PerformanceMetric["unit"] = "ms",
  tags?: Record<string, string>,
): void {
  if (!config.enabled) return;

  // Apply sampling
  if (Math.random() > config.sampleRate) return;

  const metric: PerformanceMetric = {
    name,
    value,
    unit,
    tags,
    timestamp: Date.now(),
  };

  metricBuffer.push(metric);

  if (config.debug) {
    console.log("[Metric]", name, value, unit, tags);
  }

  if (metricBuffer.length >= MAX_BUFFER_SIZE) {
    flushMetrics();
  }
}

/**
 * Track a timing metric using Performance API.
 */
export function trackTiming(name: string, startMark: string): void {
  if (!config.enabled) return;

  try {
    const endMark = `${name}_end`;
    performance.mark(endMark);
    performance.measure(name, startMark, endMark);

    const entries = performance.getEntriesByName(name);
    const entry = entries[entries.length - 1];

    if (entry) {
      trackMetric(name, entry.duration, "ms");
    }

    // Cleanup
    performance.clearMarks(endMark);
    performance.clearMeasures(name);
  } catch (error) {
    if (config.debug) {
      console.error("[Monitoring] Timing error:", error);
    }
  }
}

/**
 * Start a timing measurement.
 */
export function startTiming(name: string): string {
  const markName = `${name}_start_${Date.now()}`;
  performance.mark(markName);
  return markName;
}

/**
 * End a timing measurement and record it.
 */
export function endTiming(name: string, startMark: string): number {
  try {
    const endMark = `${name}_end`;
    performance.mark(endMark);
    performance.measure(name, startMark, endMark);

    const entries = performance.getEntriesByName(name);
    const entry = entries[entries.length - 1];
    const duration = entry?.duration || 0;

    trackMetric(name, duration, "ms");

    // Cleanup
    performance.clearMarks(startMark);
    performance.clearMarks(endMark);
    performance.clearMeasures(name);

    return duration;
  } catch {
    return 0;
  }
}

/**
 * Track an error event.
 */
export function trackError(error: Omit<ErrorEvent, "timestamp"> | Error): void {
  if (!config.enabled) return;

  const errorEvent: ErrorEvent =
    error instanceof Error
      ? {
          message: error.message,
          stack: error.stack,
          severity: "error",
          timestamp: Date.now(),
        }
      : {
          ...error,
          timestamp: Date.now(),
        };

  errorBuffer.push(errorEvent);

  if (config.debug) {
    console.error("[Error]", errorEvent);
  }

  // Flush errors immediately
  flushErrors();
}

/**
 * Track a user action for analytics.
 */
export function trackAction(
  action: string,
  category: string,
  label?: string,
  value?: number,
): void {
  if (!config.enabled) return;

  const userAction: UserAction = {
    action,
    category,
    label,
    value,
    timestamp: Date.now(),
  };

  if (config.debug) {
    console.log("[Action]", userAction);
  }

  // Send to analytics service
  sendToAnalytics(userAction);
}

/**
 * Track a page view.
 */
export function trackPageView(path: string, title?: string): void {
  if (!config.enabled) return;

  trackAction("page_view", "navigation", path);

  if (config.debug) {
    console.log("[PageView]", path, title);
  }
}

/**
 * Flush buffered metrics to the monitoring service.
 */
function flushMetrics(): void {
  if (metricBuffer.length === 0) return;

  const metrics = [...metricBuffer];
  metricBuffer.length = 0;

  // Send to monitoring service
  sendMetrics(metrics);
}

/**
 * Flush buffered errors to the monitoring service.
 */
function flushErrors(): void {
  if (errorBuffer.length === 0) return;

  const errors = [...errorBuffer];
  errorBuffer.length = 0;

  // Send to error tracking service
  sendErrors(errors);
}

/**
 * Send metrics to monitoring service.
 * Replace with actual service integration.
 */
function sendMetrics(metrics: PerformanceMetric[]): void {
  if (config.debug) {
    console.log("[Monitoring] Sending metrics:", metrics.length);
  }

  // TODO: Replace with actual monitoring service
  // Examples:
  // - Vercel Analytics: import { track } from '@vercel/analytics'
  // - Datadog: datadogRum.addTiming(name, value)
  // - Axiom: axiom.ingest(metrics)

  // For now, just log in debug mode
  if (config.debug && metrics.length > 0) {
    console.table(
      metrics.map((m) => ({
        name: m.name,
        value: `${m.value}${m.unit}`,
        time: new Date(m.timestamp).toISOString(),
      })),
    );
  }
}

/**
 * Send errors to error tracking service.
 * Replace with actual service integration.
 */
function sendErrors(errors: ErrorEvent[]): void {
  if (config.debug) {
    console.log("[Monitoring] Sending errors:", errors.length);
  }

  // TODO: Replace with actual error tracking service
  // Examples:
  // - Sentry: Sentry.captureException(error)
  // - Datadog: datadogRum.addError(error)
  // - LogRocket: LogRocket.captureException(error)
}

/**
 * Send user action to analytics service.
 * Replace with actual service integration.
 */
function sendToAnalytics(_action: UserAction): void {
  // TODO: Replace with actual analytics service
  // Examples:
  // - Vercel Analytics: track(action.action, {...})
  // - Google Analytics: gtag('event', action.action, {...})
  // - Mixpanel: mixpanel.track(action.action, {...})
  // - Posthog: posthog.capture(action.action, {...})
}

/**
 * Web Vitals tracking.
 * Call this to track Core Web Vitals.
 */
export function trackWebVitals(): void {
  if (!config.enabled) return;

  // Track First Contentful Paint
  try {
    const paintEntries = performance.getEntriesByType("paint");
    const fcp = paintEntries.find((e) => e.name === "first-contentful-paint");
    if (fcp) {
      trackMetric("web_vital_fcp", fcp.startTime, "ms");
    }
  } catch {
    // Ignore if not supported
  }

  // Track Largest Contentful Paint
  try {
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      const lastEntry = entries[entries.length - 1];
      if (lastEntry) {
        trackMetric("web_vital_lcp", lastEntry.startTime, "ms");
      }
    });
    observer.observe({ type: "largest-contentful-paint", buffered: true });
  } catch {
    // Ignore if not supported
  }

  // Track First Input Delay
  try {
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      entries.forEach((entry) => {
        // @ts-expect-error - processingStart is available on PerformanceEventTiming
        const fid = entry.processingStart - entry.startTime;
        trackMetric("web_vital_fid", fid, "ms");
      });
    });
    observer.observe({ type: "first-input", buffered: true });
  } catch {
    // Ignore if not supported
  }

  // Track Cumulative Layout Shift
  try {
    let clsValue = 0;
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        // @ts-expect-error - hadRecentInput/value are available on LayoutShift entries but not in TypeScript types
        if (!entry.hadRecentInput) {
          // @ts-expect-error - value is available on LayoutShift entries but not in TypeScript types
          clsValue += entry.value;
        }
      }
      trackMetric("web_vital_cls", clsValue, "count");
    });
    observer.observe({ type: "layout-shift", buffered: true });
  } catch {
    // Ignore if not supported
  }
}

/**
 * Create a performance-tracked function wrapper.
 */
export function withTiming<T extends (...args: unknown[]) => unknown>(
  name: string,
  fn: T,
): T {
  return ((...args: unknown[]) => {
    const start = startTiming(name);
    try {
      const result = fn(...args);
      if (result instanceof Promise) {
        return result.finally(() => endTiming(name, start));
      }
      endTiming(name, start);
      return result;
    } catch (error) {
      endTiming(name, start);
      throw error;
    }
  }) as T;
}

/**
 * React hook for tracking component render performance.
 */
export function useRenderTracking(componentName: string): void {
  if (!config.enabled) return;

  // Track on mount
  const mountTime = performance.now();

  // This would typically use useEffect to track unmount
  // For now, just track the initial render
  trackMetric(`render_${componentName}`, mountTime, "ms");
}
