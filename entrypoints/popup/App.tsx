/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { browser } from 'wxt/browser';
import logo from '@/assets/logo-96.png';
import {
  addSnippet,
  deleteSnippet,
  duplicateSnippet,
  saveSettings,
  updateSnippet,
  validateContent,
  validateTrigger,
} from '@/lib/storage';
import { useStore, useTheme } from '@/lib/ui/store';
import type { Snippet } from '@/lib/types';
import {
  Button,
  Icon,
  IconButton,
  KeyCap,
  T_BASE,
  T_FAST,
  TextArea,
  TextInput,
  Toast,
  Toggle,
  TriggerInput,
  preview,
} from '@/components/ui';
import { MoreMenu } from '@/components/menu';

export default function App() {
  const { snippets, settings, loaded } = useStore();
  useTheme(settings.theme, loaded);
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const clearToast = useCallback(() => setToast(null), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = [...snippets].sort((a, b) => a.trigger.localeCompare(b.trigger));
    if (!q) return list;
    return list.filter((s) => s.trigger.toLowerCase().includes(q) || s.content.toLowerCase().includes(q));
  }, [snippets, query]);

  const startNew = () => {
    setAdding(true);
    setEditingId(null);
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex w-[380px] flex-col bg-ink text-fg">
        <header className="flex items-center gap-2 px-4 pt-4 pb-3">
          <img src={logo} alt="" className="h-7 w-7" />
          <div className="min-w-0 flex-1 leading-tight">
            <h1 className="text-[14px] font-semibold tracking-tight">RK Snippets</h1>
            <p className="text-[12px] text-muted" data-testid="snippet-count">
              {loaded ? `${snippets.length} snippet${snippets.length === 1 ? '' : 's'}` : '\u00a0'}
            </p>
          </div>
          <span title={settings.enabled ? 'On: triggers expand. Click to pause.' : 'Paused. Click to turn back on.'} className="inline-flex">
          <Toggle
            size="sm"
            checked={settings.enabled}
            onChange={(v) => saveSettings({ enabled: v })}
            label={settings.enabled ? 'Expansion on' : 'Expansion off'}
          />
          </span>
          <IconButton label="New snippet" onClick={() => (adding ? setAdding(false) : startNew())} aria-expanded={adding}>
            <motion.span animate={{ rotate: adding ? 45 : 0 }} transition={T_FAST} className="inline-flex">
              <Icon name="plus" size={17} />
            </motion.span>
          </IconButton>
          <IconButton label="Open dashboard (all snippets and settings)" onClick={() => browser.runtime.openOptionsPage()}>
            <Icon name="settings" size={16} />
          </IconButton>
        </header>

        <AnimatePresence initial={false}>
          {!settings.enabled && loaded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={T_BASE}
              className="overflow-hidden px-4"
            >
              <p className="mb-3 rounded-xl bg-raised px-3 py-2 text-[12.5px] text-muted">
                Paused. Triggers won’t expand until you turn this back on.
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence initial={false}>
          {adding && (
            <motion.div
              key="new"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={T_BASE}
              className="overflow-hidden"
            >
              <div className="px-4 pb-3">
                <SnippetForm
                  prefix={settings.prefix}
                  snippets={snippets}
                  onCancel={() => setAdding(false)}
                  onSave={async (v) => {
                    await addSnippet(v);
                    setAdding(false);
                    setToast(`Added ${settings.prefix}${v.trigger}`);
                  }}
                  submitLabel="Add snippet"
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {loaded && snippets.length > 0 && (
          <div className="relative px-4">
            <Icon name="search" size={15} className="pointer-events-none absolute top-1/2 left-7 -translate-y-1/2 text-muted" />
            <TextInput
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search"
              className="pl-9"
              aria-label="Search snippets"
            />
          </div>
        )}

        <ul className="max-h-[400px] overflow-y-auto px-2 pt-2 pb-2" data-testid="snippet-list">
          <AnimatePresence initial={false}>
            {loaded && snippets.length === 0 && !adding && (
              <motion.li
                key="empty"
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={T_BASE}
                className="px-4 pt-6 pb-8 text-center"
              >
                <p className="text-[14px] font-medium">No snippets yet</p>
                <p className="mx-auto mt-1 max-w-[16rem] text-[12.5px] text-muted">
                  Save text you type often, then type <span className="font-mono text-fg">{settings.prefix}trigger</span> anywhere to insert it.
                </p>
                <Button variant="primary" size="sm" className="mt-4" onClick={startNew}>
                  <Icon name="plus" size={15} />
                  Create a snippet
                </Button>
              </motion.li>
            )}
            {loaded && snippets.length > 0 && filtered.length === 0 && (
              <motion.li
                key="nomatch"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={T_FAST}
                className="px-3 py-6 text-center text-[13px] text-muted"
              >
                Nothing matches “{query}”.
              </motion.li>
            )}
            {filtered.map((s) => (
              <motion.li
                key={s.id}
                layout="position"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                transition={T_BASE}
                data-trigger={s.trigger}
              >
                <SnippetRow
                  snippet={s}
                  prefix={settings.prefix}
                  snippets={snippets}
                  editing={editingId === s.id}
                  onEdit={() => {
                    setEditingId(s.id);
                    setAdding(false);
                  }}
                  onClose={() => setEditingId(null)}
                  onToast={setToast}
                />
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        <footer className="flex items-center justify-between border-t border-line px-4 py-2 text-[11.5px] text-muted">
          <span>
            Made by{' '}
            <a
              href="https://rishankoiry.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-fg/80 outline-none hover:text-fg hover:underline focus-visible:underline"
            >
              Rishan Koiry
            </a>
          </span>
          <span>v{browser.runtime.getManifest().version}</span>
        </footer>
        <Toast message={toast} onDone={clearToast} />
      </div>
    </MotionConfig>
  );
}

function SnippetRow({
  snippet,
  prefix,
  snippets,
  editing,
  onEdit,
  onClose,
  onToast,
}: {
  snippet: Snippet;
  prefix: string;
  snippets: Snippet[];
  editing: boolean;
  onEdit: () => void;
  onClose: () => void;
  onToast: (m: string) => void;
}) {
  if (editing) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.99 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={T_FAST}
        className="my-1 rounded-2xl border border-line bg-panel p-3 shadow-sm"
      >
        <SnippetForm
          prefix={prefix}
          snippets={snippets}
          initial={snippet}
          onCancel={onClose}
          onSave={async (v) => {
            await updateSnippet(snippet.id, v);
            onClose();
            onToast('Saved');
          }}
          submitLabel="Save"
          bare
        />
      </motion.div>
    );
  }
  const name = `${prefix}${snippet.trigger}`;
  return (
    <div className="group relative flex items-center gap-3 rounded-xl px-2.5 py-2 hover:bg-raised/70">
      <button
        type="button"
        onClick={onEdit}
        aria-label={`Edit ${name}`}
        className="absolute inset-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-fg/20 active:scale-100"
      />
      <span className="pointer-events-none flex w-[5.5rem] shrink-0">
        <KeyCap prefix={prefix} trigger={snippet.trigger} size="sm" />
      </span>
      <span className="pointer-events-none line-clamp-2 min-w-0 flex-1 text-[13px] break-words whitespace-pre-line text-muted">
        {preview(snippet.content)}
      </span>
      <span className="relative z-10 text-muted/70 group-hover:text-fg">
        <MoreMenu
          label={`Actions for ${name}`}
          items={[
            { label: 'Edit', icon: 'pencil', onSelect: onEdit },
            {
              label: 'Duplicate',
              icon: 'duplicate',
              onSelect: async () => {
                const c = await duplicateSnippet(snippet.id);
                onToast(`Duplicated as ${prefix}${c.trigger}`);
              },
            },
            {
              label: 'Copy text',
              icon: 'copy',
              onSelect: async () => {
                await navigator.clipboard.writeText(snippet.content);
                onToast('Copied to clipboard');
              },
            },
            'divider',
            {
              label: 'Delete',
              icon: 'trash',
              danger: true,
              confirm: 'Click again to delete',
              onSelect: async () => {
                await deleteSnippet(snippet.id);
                onToast(`Deleted ${name}`);
              },
            },
          ]}
        />
      </span>
    </div>
  );
}

function SnippetForm({
  prefix,
  snippets,
  initial,
  onSave,
  onCancel,
  submitLabel,
  bare,
}: {
  prefix: string;
  snippets: Snippet[];
  initial?: Snippet;
  onSave: (v: { trigger: string; content: string }) => Promise<void>;
  onCancel: () => void;
  submitLabel: string;
  bare?: boolean;
}) {
  const [trigger, setTrigger] = useState(initial?.trigger ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const triggerRef = useRef<HTMLInputElement>(null);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    (initial ? contentRef : triggerRef).current?.focus();
  }, [initial]);

  const triggerError = validateTrigger(trigger, snippets, initial?.id);
  const contentError = validateContent(content);
  const shown = error ?? (touched ? (triggerError ?? contentError) : null);

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (triggerError || contentError) return;
    try {
      await onSave({ trigger, content });
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <form
      onSubmit={submit}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          onCancel();
        } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void submit();
      }}
      className={`space-y-2 ${bare ? '' : 'rounded-2xl border border-line bg-panel p-3 shadow-sm'}`}
      aria-label={initial ? 'Edit snippet' : 'New snippet'}
    >
      <TriggerInput
        ref={triggerRef}
        prefix={prefix}
        value={trigger}
        invalid={touched && !!triggerError}
        onChange={(v) => {
          setTrigger(v);
          setError(null);
        }}
        onBlur={() => trigger && setTouched(true)}
      />
      <TextArea
        ref={contentRef}
        value={content}
        onChange={(e) => {
          setContent(e.target.value);
          setError(null);
        }}
        rows={4}
        placeholder="Text it expands to"
        aria-label="Content"
        invalid={touched && !!contentError}
      />
      <AnimatePresence initial={false}>
        {shown && (
          <motion.p
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={T_FAST}
            className="overflow-hidden text-[12.5px] text-danger"
            role="alert"
          >
            {shown}
          </motion.p>
        )}
      </AnimatePresence>
      <div className="flex items-center justify-end gap-2 pt-0.5">
        <Button size="sm" variant="quiet" onClick={onCancel}>
          Cancel
        </Button>
        <Button size="sm" variant="primary" type="submit">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
