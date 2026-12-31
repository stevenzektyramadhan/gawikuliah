import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocation } from 'react-router-dom';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const location = useLocation();
  const prevPathnameRef = useRef(location.pathname);

  const removeToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success', options = {}) => {
      const { action = null, duration, persistOnNavigate = false } = options;
      const timeoutMs = duration ?? (action ? 5000 : 4000);
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [
        ...prev,
        { id, message, type, action, persistOnNavigate },
      ]);

      const timer = setTimeout(() => {
        removeToast(id);
      }, timeoutMs);
      timersRef.current.set(id, timer);
    },
    [removeToast]
  );

  useEffect(() => {
    if (prevPathnameRef.current !== location.pathname) {
      prevPathnameRef.current = location.pathname;
      setToasts((prev) => {
        const next = [];
        for (const item of prev) {
          if (item.persistOnNavigate) {
            next.push({ ...item, persistOnNavigate: false });
          } else {
            const timer = timersRef.current.get(item.id);
            if (timer) {
              clearTimeout(timer);
              timersRef.current.delete(item.id);
            }
          }
        }
        return next;
      });
    }
  }, [location.pathname]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="toast-stack" aria-live="polite" aria-atomic="true">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className={`toast-item ${
              toast.type === 'error' ? 'toast-error' : 'toast-success'
            }`}
          >
            <span className="toast-message">{toast.message}</span>
            <div className="toast-controls">
              {toast.action && (
                <button
                  type="button"
                  className="btn toast-action-btn"
                  onClick={() => {
                    removeToast(toast.id);
                    toast.action.onClick?.();
                  }}
                >
                  {toast.action.label}
                </button>
              )}
              <button
                type="button"
                className="btn btn-ghost toast-close-btn"
                onClick={() => removeToast(toast.id)}
                aria-label="Tutup notifikasi"
              >
                ×
              </button>
            </div>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast harus digunakan di dalam ToastProvider.');
  }
  return ctx;
}
