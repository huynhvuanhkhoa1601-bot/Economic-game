import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

interface BoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<{ children: React.ReactNode }, BoundaryState> {
  state: BoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { hasError: true, message: error?.message ?? 'Unexpected display error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paper flex items-center justify-center p-6">
          <div className="paper-card max-w-md w-full p-6 text-center space-y-3">
            <h1 className="text-xl font-extrabold text-brick">Màn hình gặp sự cố tạm thời</h1>
            <p className="text-sm text-muted">
              Phiên chơi và ví tiền đội của bạn trên máy chủ vẫn an toàn. Bấm nút bên dưới để khôi phục ngay mà không mất dữ liệu.
            </p>
            <div className="font-mono text-xs bg-paper p-2 rounded border border-[#E2DACB] text-muted break-all">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-3 rounded-xl bg-brick text-white font-bold text-sm"
            >
              Khôi phục lại phòng chơi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </React.StrictMode>
);
