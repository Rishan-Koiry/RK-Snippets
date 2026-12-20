/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { EASE, Icon, IconButton } from './ui';

function useEscape(open: boolean, onClose: () => void) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [open, onClose]);
}

/** Return focus to whatever opened the overlay. */
function useRestoreFocus(open: boolean) {
  const prev = useRef<Element | null>(null);
  useEffect(() => {
    if (open) prev.current = document.activeElement;
    else if (prev.current instanceof HTMLElement) prev.current.focus();
  }, [open]);
}

const backdrop = (onClose: () => void) => (
  <motion.div
    key="backdrop"
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    transition={{ duration: 0.2, ease: EASE }}
    onClick={onClose}
    className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[3px] dark:bg-black/50"
  />
);

export function Drawer({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEscape(open, onClose);
  useRestoreFocus(open);
  return (
    <AnimatePresence>
      {open && backdrop(onClose)}
      {open && (
        <motion.aside
          key="drawer"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          initial={{ x: 40, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: 40, opacity: 0 }}
          transition={{ duration: 0.24, ease: EASE }}
          className="fixed inset-y-3 right-3 z-50 flex w-[calc(100%-1.5rem)] max-w-[460px] flex-col overflow-hidden rounded-2xl border border-line bg-panel shadow-(--shadow-float)"
        >
          <header className="flex items-center justify-between px-6 pt-5 pb-3">
            <h2 className="text-[16px] font-semibold tracking-tight">{title}</h2>
            <IconButton label="Close" onClick={onClose}>
              <Icon name="x" size={18} />
            </IconButton>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pt-2 pb-6">{children}</div>
          {footer && <footer className="flex items-center gap-2 border-t border-line bg-ink/40 px-6 py-3.5">{footer}</footer>}
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  useEscape(open, onClose);
  useRestoreFocus(open);
  return (
    <AnimatePresence>
      {open && backdrop(onClose)}
      {open && (
        <div key="modal-wrap" className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 4 }}
            transition={{ duration: 0.2, ease: EASE }}
            className="pointer-events-auto w-full max-w-sm rounded-2xl border border-line bg-panel p-6 shadow-(--shadow-float)"
          >
            <h2 className="mb-4 text-[16px] font-semibold tracking-tight">{title}</h2>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
