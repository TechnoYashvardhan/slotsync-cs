import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('SlotSync UI Error caught by boundary:', error, errorInfo);
  }

  public handleReset = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-canvas text-ink flex items-center justify-center p-6 drafting-grid">
          <div className="max-w-md w-full hairline-panel rounded-xl p-8 space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-md bg-crimson/12 border border-crimson/30 flex items-center justify-center text-crimson">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <div className="kicker">Runtime Fault</div>
                <h2 className="font-display text-lg font-bold text-ink">
                  Interface Interrupted
                </h2>
              </div>
            </div>
            <p className="text-xs text-muted leading-relaxed">
              An unexpected rendering error was caught. Your timetable data remains intact in browser storage.
            </p>
            {this.state.error && (
              <div className="p-3 bg-sunken border border-line rounded-md text-[11px] font-mono text-crimson overflow-x-auto max-h-28">
                {this.state.error.message}
              </div>
            )}
            <button
              type="button"
              onClick={this.handleReset}
              className="w-full py-2.5 px-4 rounded-md bg-signal text-signal-ink font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer hover:brightness-110 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload Workspace</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
