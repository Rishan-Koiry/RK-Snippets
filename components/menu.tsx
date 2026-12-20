/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { EASE, Icon, IconButton, type IconName } from './ui';

export type MenuEntry =
  | {
      label: string;
      icon?: IconName;
      onSelect: () => void | Promise<void>;
      danger?: boolean;
      /** Two-step: first click shows this label, second click runs onSelect. */
      confirm?: string;
      checked?: boolean;
    }
  | { heading: string }
  | 'divider';

const WIDTH = 208;
const GAP = 6;
const EDGE = 8;

/**
 * "⋯" button with a floating menu (portal, fixed position, flips above when there's no
 * room below). Keyboard: arrows move, Enter/Space select, Escape closes.
 */
export function MoreMenu({ items, label = 'More actions' }: { items: MenuEntry[]; label?: string }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; up: boolean }>({ top: 0, left: 0, up: false });
  const [confirming, setConfirming] = useState<number | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);

  const close = useCallback((refocus = false) => {
    setOpen(false);
    setConfirming(null);
    document.body.style.minHeight = '';
    if (refocus) btn.current?.focus();
  }, []);

  // Position after the menu has rendered (we need its height).
  useLayoutEffect(() => {
    if (!open || !btn.current || !menu.current) return;
    const r = btn.current.getBoundingClientRect();
    const h = menu.current.offsetHeight;
    const vh = innerHeight;
    // Small windows (the popup) grow to fit the menu instead of clipping it.
    if (vh < h + EDGE * 2) document.body.style.minHeight = `${h + EDGE * 2}px`;
    const room = Math.max(vh, h + EDGE * 2);
    let top = r.bottom + GAP;
    let up = false;
    if (top + h > room - EDGE) {
      if (r.top - GAP - h >= EDGE) {
        top = r.top - GAP - h;
        up = true;
      } else top = Math.max(EDGE, room - h - EDGE);
    }
    const left = Math.min(Math.max(EDGE, r.right - WIDTH), innerWidth - WIDTH - EDGE);
    setPos({ top, left, up });
    menu.current.querySelector<HTMLElement>('[role^=menuitem]')?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !btn.current?.contains(t)) close();
    };
    // Close only if the ⋯ button really moved (page scrolled / list re-flowed). Plain resizes
    // happen whenever the popup window grows to fit its content, so they don't count.
    const start = btn.current?.getBoundingClientRect();
    const onMove = () => {
      const r = btn.current?.getBoundingClientRect();
      if (!r || !start || Math.abs(r.top - start.top) > 2 || Math.abs(r.left - start.left) > 2) close();
    };
    document.addEventListener('pointerdown', onDown, true);
    addEventListener('scroll', onMove, true);
    addEventListener('resize', onMove);
    return () => {
      document.removeEventListener('pointerdown', onDown, true);
      removeEventListener('scroll', onMove, true);
      removeEventListener('resize', onMove);
    };
  }, [open, close]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const els = [...(menu.current?.querySelectorAll<HTMLElement>('[role^=menuitem]') ?? [])];
    const i = els.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      els[(i + 1) % els.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      els[(i - 1 + els.length) % els.length]?.focus();
    } else if (e.key === 'Tab') close();
  };

  const select = async (idx: number, entry: Exclude<MenuEntry, 'divider' | { heading: string }>) => {
    if (entry.confirm && confirming !== idx) {
      setConfirming(idx);
      return;
    }
    close(true);
    await entry.onSelect();
  };

  return (
    <>
      <IconButton
        ref={btn}
        label={label}
        size="sm"
        aria-haspopup="menu"
        aria-expanded={open}
        data-menu-button
        onClick={(e) => {
          e.stopPropagation();
          if (open) close();
          else setOpen(true);
        }}
        className={open ? 'bg-raised text-fg' : ''}
      >
        <Icon name="more" size={16} />
      </IconButton>
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              ref={menu}
              role="menu"
              aria-label={label}
              onKeyDown={onKeyDown}
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, scale: 0.96, y: pos.up ? 4 : -4 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.12 } }}
              transition={{ duration: 0.16, ease: EASE }}
              style={{ top: pos.top, left: pos.left, width: WIDTH, transformOrigin: pos.up ? 'bottom right' : 'top right' }}
              className="fixed z-[70] rounded-xl border border-line bg-panel p-1 text-[13px] text-fg shadow-(--shadow-float)"
            >
              {items.map((entry, idx) => {
                if (entry === 'divider') return <div key={idx} className="mx-1 my-1 h-px bg-line" role="separator" />;
                if ('heading' in entry)
                  return (
                    <div key={idx} className="px-2.5 pt-1.5 pb-1 text-[11.5px] text-muted">
                      {entry.heading}
                    </div>
                  );
                const armed = confirming === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    role={entry.checked === undefined ? 'menuitem' : 'menuitemradio'}
                    aria-checked={entry.checked}
                    onClick={() => void select(idx, entry)}
                    className={`flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-left outline-none active:scale-100 ${
                      entry.danger
                        ? armed
                          ? 'bg-danger text-white'
                          : 'text-danger hover:bg-danger/10 focus:bg-danger/10'
                        : 'hover:bg-raised focus:bg-raised'
                    }`}
                  >
                    {entry.icon && <Icon name={entry.icon} size={15} className={entry.danger ? '' : 'text-muted'} />}
                    {entry.checked !== undefined && !entry.icon && (
                      <span className="flex w-[15px] justify-center">{entry.checked && <Icon name="check" size={14} />}</span>
                    )}
                    <span className="truncate">{armed && entry.confirm ? entry.confirm : entry.label}</span>
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </>
  );
}
