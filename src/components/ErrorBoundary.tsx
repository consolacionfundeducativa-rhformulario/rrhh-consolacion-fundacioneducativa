import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw, Home } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    this.setState({ errorInfo });
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetDataAndReload = () => {
    try {
      localStorage.removeItem('claustro_schools_list_v3');
      localStorage.removeItem('claustro_schools_list_v2');
      localStorage.removeItem('claustro_schools_list');
    } catch (e) {
      // ignore
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-neutral-100 flex items-center justify-center p-6 text-neutral-900 font-sans">
          <div className="max-w-lg w-full bg-white rounded-2xl border-2 border-neutral-200 shadow-xl p-8 text-center space-y-6">
            <div className="w-16 h-16 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto border border-amber-200 shadow-xs">
              <AlertTriangle className="w-8 h-8" />
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-neutral-950">
                Se ha producido un error al cargar la vista
              </h2>
              <p className="text-sm text-neutral-600 leading-relaxed">
                La plataforma de selección y talento de la Fundación Educativa Consolación se ha detenido para proteger los datos.
              </p>
            </div>

            {this.state.error && (
              <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200 text-left font-mono text-xs text-neutral-700 overflow-x-auto max-h-32">
                <span className="font-bold text-red-600">Detalle: </span>
                {this.state.error.message || String(this.state.error)}
              </div>
            )}

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-bold text-sm shadow-xs transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Recargar página</span>
              </button>

              <button
                type="button"
                onClick={this.handleResetDataAndReload}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-bold text-sm border border-neutral-300 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4 text-neutral-600" />
                <span>Restablecer datos maestros</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
