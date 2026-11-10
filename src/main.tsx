import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import './index.css';

const rootElement = document.getElementById('root');
if (rootElement) {
  try {
    const root = createRoot(rootElement);
    root.render(
      <ErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ErrorBoundary>
    );
  } catch (err) {
    console.error('Fatal initialization error in main.tsx:', err);
    rootElement.innerHTML = `
      <div style="min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; font-family: system-ui, sans-serif; background: #fff1f2; color: #9f1239; padding: 24px; text-align: center;">
        <h2 style="font-size: 20px; font-weight: 800; margin-bottom: 8px;">Error al inicializar la aplicación</h2>
        <p style="font-size: 14px; margin-bottom: 16px; color: #be123c;">${err instanceof Error ? err.message : String(err)}</p>
        <button onclick="window.location.reload()" style="background: #e11d48; color: white; border: none; padding: 10px 20px; border-radius: 12px; font-weight: 700; cursor: pointer;">Recargar</button>
      </div>
    `;
  }
} else {
  console.error('Element #root not found in document');
}

