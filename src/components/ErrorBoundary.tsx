/**
 * Error boundary component for catching and displaying React errors.
 */

import { Component, ErrorInfo, ReactNode } from "react";

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  errorInfo?: ErrorInfo;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Error caught by boundary:", error, errorInfo);
    this.setState({ errorInfo });
    
    // Log to monitoring system (configured in lib/monitoring.ts)
    // In production, this would send to Sentry, Datadog, etc.
    // For now, errors are logged to console and could be sent via monitoring.logError()
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }
      
      return (
        <ErrorFallback 
          error={this.state.error} 
          onRetry={() => this.setState({ hasError: false, error: undefined })}
        />
      );
    }

    return this.props.children;
  }
}

interface ErrorFallbackProps {
  error?: Error;
  onRetry?: () => void;
}

export function ErrorFallback({ error, onRetry }: ErrorFallbackProps) {
  return (
    <div className="min-h-screen bg-[--color-bg-main] flex items-center justify-center p-4">
      <div className="max-w-md w-full text-center">
        {/* Icon */}
        <div className="mx-auto w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mb-4">
          <span className="text-3xl">⚠️</span>
        </div>
        
        {/* Title */}
        <h1 className="text-2xl font-bold text-[--color-text-primary] mb-2">
          Something went wrong
        </h1>
        
        {/* Description */}
        <p className="text-[--color-text-secondary] mb-4">
          An unexpected error occurred. Please try again.
        </p>
        
        {/* Error Details (dev only) */}
        {error && import.meta.env.DEV && (
          <div className="bg-red-50 border border-red-200 rounded-md p-4 mb-4 text-left">
            <p className="text-sm font-mono text-red-700 break-all">
              {error.message}
            </p>
            {error.stack && (
              <pre className="mt-2 text-xs text-red-600 overflow-auto max-h-32">
                {error.stack}
              </pre>
            )}
          </div>
        )}
        
        {/* Actions */}
        <div className="flex gap-3 justify-center">
          {onRetry && (
            <button
              onClick={onRetry}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 
                       transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              Try Again
            </button>
          )}
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 bg-[--color-bg-card] text-[--color-text-primary] rounded-md 
                     border border-[--color-border] hover:bg-[--color-bg-main]
                     transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500"
          >
            Reload Page
          </button>
        </div>
      </div>
    </div>
  );
}

export default ErrorBoundary;
