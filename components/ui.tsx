/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { forwardRef, useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';

export const EASE = [0.2, 0.8, 0.2, 1] as const;
export const T_FAST = { duration: 0.16, ease: EASE };
export const T_BASE = { duration: 0.22, ease: EASE };

const RING = 'outline-none focus-visible:ring-2 focus-visible:ring-fg/20 focus-visible:ring-offset-1 focus-visible:ring-offset-ink';

// ---------------------------------------------------------------------------
// Trigger chip: the trigger is something you type, so it's shown as a quiet key.
// ---------------------------------------------------------------------------
export function KeyCap({ prefix, trigger, size = 'md' }: { prefix: string; trigger: string; size?: 'sm' | 'md' }) {
  return (
    <kbd
      className={`inline-flex max-w-full min-w-0 shrink-0 items-baseline rounded-lg border border-line bg-raised font-mono font-medium text-fg ${
        size === 'sm' ? 'px-1.5 py-0.5 text-[11.5px]' : 'px-2 py-0.5 text-[12.5px]'
      }`}
    >
      <span className="text-muted">{prefix}</span>
      <span className="truncate">{trigger}</span>
    </kbd>
  );
}

// ---------------------------------------------------------------------------
// Toggle switch
// ---------------------------------------------------------------------------
export function Toggle({
  checked,
  onChange,
  label,
  disabled,
  id,
  size = 'md',
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
  size?: 'sm' | 'md';
}) {
  const sm = size === 'sm';
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-block shrink-0 rounded-full disabled:opacity-40 active:scale-100 ${RING} ${
        sm ? 'h-5 w-9' : 'h-6 w-11'
      } ${checked ? 'bg-accent' : 'bg-line'}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 block rounded-full bg-panel shadow-sm transition-transform duration-200 ease-(--ease-out-soft) dark:bg-ink ${
          sm ? 'h-4 w-4' : 'h-5 w-5'
        } ${checked ? (sm ? 'translate-x-4' : 'translate-x-5') : 'translate-x-0'} ${checked ? 'dark:bg-on-accent' : 'dark:bg-muted'}`}
      />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Buttons
// ---------------------------------------------------------------------------
type BtnVariant = 'primary' | 'ghost' | 'quiet' | 'danger';
const BTN: Record<BtnVariant, string> = {
  primary: 'bg-accent text-on-accent font-medium hover:bg-accent-strong shadow-sm',
  ghost: 'border border-line bg-panel text-fg hover:bg-raised',
  quiet: 'text-muted hover:text-fg hover:bg-raised',
  danger: 'bg-danger text-white font-medium hover:brightness-110',
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: 'sm' | 'md' }
>(function Button({ variant = 'ghost', size = 'md', className = '', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      {...rest}
      className={`inline-flex items-center justify-center gap-1.5 rounded-xl whitespace-nowrap disabled:pointer-events-none disabled:opacity-50 ${RING} ${
        size === 'sm' ? 'h-8 px-3 text-[13px]' : 'h-9 px-4 text-sm'
      } ${BTN[variant]} ${className}`}
    />
  );
});

export const IconButton = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { label: string; size?: 'sm' | 'md' }
>(function IconButton({ label, children, className = '', size = 'md', ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className={`inline-flex shrink-0 items-center justify-center rounded-xl text-muted hover:bg-raised hover:text-fg ${RING} ${
        size === 'sm' ? 'h-7 w-7' : 'h-8 w-8'
      } ${className}`}
    >
      {children}
    </button>
  );
});

// ---------------------------------------------------------------------------
// Form fields
// ---------------------------------------------------------------------------
export const inputClass =
  'w-full rounded-xl border border-line bg-panel px-3 text-sm text-fg outline-none placeholder:text-muted/70 focus:border-fg/30 focus:ring-4 focus:ring-fg/5';

export const TextInput = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(
  function TextInput({ className = '', invalid, ...rest }, ref) {
    return (
      <input
        ref={ref}
        {...rest}
        aria-invalid={invalid || undefined}
        className={`h-9 ${inputClass} ${invalid ? 'border-danger! focus:ring-danger/10!' : ''} ${className}`}
      />
    );
  },
);

export const TextArea = forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }>(
  function TextArea({ className = '', invalid, ...rest }, ref) {
    return (
      <textarea
        ref={ref}
        {...rest}
        aria-invalid={invalid || undefined}
        className={`resize-y py-2 leading-relaxed ${inputClass} ${invalid ? 'border-danger!' : ''} ${className}`}
      />
    );
  },
);

/** Trigger input with the prefix shown as a fixed adornment. */
export const TriggerInput = forwardRef<
  HTMLInputElement,
  { prefix: string; value: string; onChange: (v: string) => void; invalid?: boolean; id?: string; onBlur?: () => void }
>(function TriggerInput({ prefix, value, onChange, invalid, id, onBlur }, ref) {
  return (
    <div
      className={`flex h-9 items-center rounded-xl border bg-panel font-mono text-sm transition-[border-color,box-shadow] duration-150 focus-within:ring-4 ${
        invalid ? 'border-danger focus-within:ring-danger/10' : 'border-line focus-within:border-fg/30 focus-within:ring-fg/5'
      }`}
    >
      <span className="pl-3 text-muted select-none">{prefix}</span>
      <input
        ref={ref}
        id={id}
        value={value}
        spellCheck={false}
        autoComplete="off"
        onBlur={onBlur}
        onChange={(e) => {
          // Strip whitespace, and a typed/pasted leading prefix (people often type "/email").
          let v = e.target.value.replace(/\s/g, '');
          if (prefix && v.startsWith(prefix) && value === '') v = v.slice(prefix.length);
          onChange(v);
        }}
        aria-invalid={invalid || undefined}
        aria-label="Trigger"
        className="h-full min-w-0 flex-1 bg-transparent pr-3 text-fg outline-none placeholder:text-muted/60"
        placeholder="trigger"
      />
    </div>
  );
});

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  layoutId,
  size = 'md',
}: {
  value: T;
  options: Array<{ value: T; label: ReactNode }>;
  onChange: (v: T) => void;
  label: string;
  layoutId: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex shrink-0 rounded-xl bg-raised p-1">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative rounded-lg px-3 whitespace-nowrap active:scale-100 ${RING} ${
              size === 'sm' ? 'h-6 text-[12px]' : 'h-7 text-[13px]'
            } ${active ? 'font-medium text-fg' : 'text-muted hover:text-fg'}`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={T_BASE}
                className="absolute inset-0 rounded-lg bg-panel shadow-sm ring-1 ring-line dark:bg-line dark:ring-0"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------
export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onDone, 2400);
    return () => clearTimeout(t);
  }, [message, onDone]);
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-[60] flex justify-center" aria-live="polite">
      <AnimatePresence>
        {message && (
          <motion.div
            key={message}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={T_BASE}
            className="flex items-center gap-2 rounded-xl bg-accent px-4 py-2.5 text-[13px] font-medium text-on-accent shadow-(--shadow-float)"
            role="status"
          >
            <Icon name="check" size={15} />
            {message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Icons (inline, 1.75 stroke)
// ---------------------------------------------------------------------------
const PATHS = {
  plus: 'M12 5v14M5 12h14',
  search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14ZM20 20l-3.5-3.5',
  x: 'M6 6l12 12M18 6 6 18',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3',
  settings:
    'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  sliders: 'M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6',
  transfer: 'M7 10l5 5 5-5M12 15V3M5 21h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
  pencil: 'M4 20h4L19 9l-4-4L4 16v4ZM13.5 6.5l4 4',
  upload: 'M17 8l-5-5-5 5M12 3v12M5 21h14',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  copy: 'M9 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2ZM5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
  duplicate: 'M8 8h11a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V8ZM16 4H5a2 2 0 0 0-2 2v10M14.5 12v6M11.5 15h6',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
  play: 'M7 5v14l11-7L7 5Z',
  bolt: 'M13 3 5 14h6l-1 7 8-11h-6l1-7Z',
  keyboard: 'M3 7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7ZM7 10h.01M11 10h.01M15 10h.01M8 14h8',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21a8 8 0 0 1 16 0',
  mail: 'M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1ZM3.5 7l8.5 6 8.5-6',
  pin: 'M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21ZM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5M12 7.5h.01',
  external: 'M14 4h6v6M20 4l-9 9M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4',
  music: 'M9 18V5l12-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM21 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 16, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'more' ? 3 : 1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** Preview text for lists: blank lines collapsed so two clamped lines show real content. */
export function preview(content: string): string {
  return content.replace(/\n\s*\n+/g, '\n').trim();
}

/** "3 min ago", "yesterday", "12 Mar". */
export function relativeTime(ts: number | null): string {
  if (!ts) return 'Never used';
  const s = Math.round((Date.now() - ts) / 1000);
  if (s < 60) return 'Just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'Yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
