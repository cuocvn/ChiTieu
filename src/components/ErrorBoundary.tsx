import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Lỗi không xác định.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[ErrorBoundary] Lỗi runtime chưa được bắt:', error, info.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main className="page-center">
          <section className="auth-card error-boundary-card" role="alert">
            <div className="empty-icon" aria-hidden="true">
              ⚠️
            </div>
            <h1>Đã xảy ra lỗi hiển thị</h1>
            <p className="subtitle">
              Ứng dụng vừa gặp sự cố ngoài ý muốn. Dữ liệu đã lưu của bạn vẫn an toàn.
            </p>
            {this.state.errorMessage && (
              <p className="error-boundary-detail">
                <code>{this.state.errorMessage}</code>
              </p>
            )}
            <div className="error-boundary-actions">
              <button type="button" className="secondary-btn" onClick={this.handleReset}>
                Thử lại
              </button>
              <button type="button" className="primary-btn" onClick={this.handleReload}>
                Tải lại trang
              </button>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}
