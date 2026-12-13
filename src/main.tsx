import { Component, ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
}

class GameErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Aamoza runtime error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          dir="rtl"
          className="min-h-screen bg-[#071B18] text-[#FBF4E4] flex flex-col items-center justify-center p-6 text-center gap-4"
        >
          <h1 className="text-xl font-black text-[#F5C451]">خطایی در اجرای صفحه رخ داد</h1>
          <p className="text-sm text-[#BDD3CC]">لطفاً صفحه را یک بار دیگر بارگذاری کنید.</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="rounded-xl bg-[#F5C451] text-[#17221E] font-black px-5 py-2.5 cursor-pointer"
          >
            بارگذاری مجدد
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <GameErrorBoundary>
    <App />
  </GameErrorBoundary>,
);
