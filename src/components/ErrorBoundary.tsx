import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-zinc-200 rounded-xl p-8">
            <h2 className="font-serif text-2xl font-semibold text-zinc-900 mb-2">
              Something went wrong
            </h2>
            <p className="text-sm text-zinc-600 mb-4">
              The application encountered an error while syncing or rendering your workbook.
            </p>
            <pre className="text-xs font-mono bg-zinc-50 border border-zinc-200 rounded-lg p-3 text-zinc-700 overflow-auto max-h-40 mb-5">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-700 text-white text-sm font-medium rounded-lg hover:bg-blue-800 transition-colors whitespace-nowrap"
            >
              Reload Workbook
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
