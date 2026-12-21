import React, { useEffect, useRef } from 'react';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// A dialog over the page. Closes with Escape or a click on the dark backdrop.
// Keyboard: focus moves into the dialog, Tab stays inside it, and focus goes
// back to the button that opened it when it closes.
const Modal = ({ children, onClose, labelledBy, width = 460 }) => {
  const ref = useRef(null);
  const closeRef = useRef(onClose); // latest onClose, so the effect below runs once
  closeRef.current = onClose;

  useEffect(() => {
    const opener = document.activeElement;
    const box = ref.current;
    if (box && !box.contains(document.activeElement)) {
      (box.querySelector(FOCUSABLE) || box).focus();
    }

    const onKey = (e) => {
      if (e.key === 'Escape') return closeRef.current();
      if (e.key !== 'Tab' || !box) return;
      const items = [...box.querySelectorAll(FOCUSABLE)];
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      if (opener && opener.focus && document.contains(opener)) opener.focus();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} className="modal" role="dialog" aria-modal="true" aria-labelledby={labelledBy} style={{ maxWidth: width }}>
        {children}
      </div>
    </div>
  );
};

export default Modal;
