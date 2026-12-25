import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string };
      if (parsed.error) {
        message = parsed.operationType
          ? `Database ${parsed.operationType} error: ${parsed.error}`
          : parsed.error;
      }
    } catch {
      // keep raw message
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught error:', error, info);
  }

  handleReset = () => {
    this.setState({ hasError: false, message: '' });
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <main className="min-h-screen bg-[#FFFFFF] text-[#111111] flex items-center justify-center p-6">
        <section className="theme-card-sand max-w-lg w-full p-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-10 h-10 rounded-full bg-[#F25C1F] border-[1.5px] border-[#111111] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
            <h1 className="font-display text-2xl font-medium tracking-tight">
              Something interrupted this view
            </h1>
          </div>
          <p className="text-[15px] text-[#5C574E] leading-relaxed mb-6">{this.state.message}</p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="theme-btn bg-[#111111] text-white font-medium text-sm px-5 py-2.5 inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="theme-btn bg-white text-[#111111] font-medium text-sm px-5 py-2.5 whitespace-nowrap cursor-pointer"
            >
              Reload App
            </button>
          </div>
        </section>
      </main>
    );
  }
}
