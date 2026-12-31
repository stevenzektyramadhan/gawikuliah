import { useEffect, useId, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({ isOpen, title, footer = null, onClose, children }) {
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const panel = panelRef.current;

    if (panel) {
      const explicitAutofocus = panel.querySelector(
        '[data-autofocus="true"]:not([disabled])'
      );
      if (explicitAutofocus && typeof explicitAutofocus.focus === 'function') {
        explicitAutofocus.focus();
      } else {
        const focusables = panel.querySelectorAll(FOCUSABLE_SELECTOR);
        // Pindahkan fokus ke field/tombol pertama di dalam konten modal
        const targetFocus =
          Array.from(focusables).find(
            (el) => !el.classList.contains('modal-close')
          ) || focusables[0];
        if (targetFocus && typeof targetFocus.focus === 'function') {
          targetFocus.focus();
        }
      }
    }

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }

      if (event.key === 'Tab' && panel) {
        const focusables = Array.from(
          panel.querySelectorAll(FOCUSABLE_SELECTOR)
        );
        if (focusables.length === 0) {
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      if (previousFocus && typeof previousFocus.focus === 'function') {
        previousFocus.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={panelRef}
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-header">
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
          <button
            type="button"
            className="btn btn-ghost modal-close"
            onClick={onClose}
            aria-label="Tutup dialog"
          >
            ×
          </button>
        </div>
        {footer ? (
          <>
            <div className="modal-body">{children}</div>
            <div className="modal-footer">{footer}</div>
          </>
        ) : (
          <div className="modal-slot">{children}</div>
        )}
      </div>
    </div>
  );
}

export default Modal;
