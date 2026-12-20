/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Drawer } from '@/components/overlay';
import { Button, Icon, KeyCap, Segmented, T_BASE, T_FAST, TextArea, TextInput, TriggerInput, preview, relativeTime } from '@/components/ui';
import { MoreMenu, type MenuEntry } from '@/components/menu';
import { addSnippet, deleteSnippet, duplicateSnippet, updateSnippet, validateContent, validateTrigger } from '@/lib/storage';
import type { Category, ExpandMode, Settings, Snippet } from '@/lib/types';

export type CategoryFilter = 'all' | 'none' | string;
type View = 'all' | 'recent' | 'most';

export function SnippetsView({
  snippets,
  categories,
  settings,
  loaded,
  filter,
  onToast,
}: {
  snippets: Snippet[];
  categories: Category[];
  settings: Settings;
  loaded: boolean;
  filter: CategoryFilter;
  onToast: (m: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [view, setView] = useState<View>('all');
  const [editing, setEditing] = useState<{ open: boolean; snippet?: Snippet }>({ open: false });
  const catById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    let l = snippets.filter((s) => (filter === 'all' ? true : filter === 'none' ? !s.categoryId : s.categoryId === filter));
    if (q) l = l.filter((s) => s.trigger.toLowerCase().includes(q) || s.content.toLowerCase().includes(q));
    if (view === 'recent') l = l.filter((s) => s.lastUsedAt).sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0));
    else if (view === 'most') l = l.filter((s) => s.useCount > 0).sort((a, b) => b.useCount - a.useCount);
    else l = [...l].sort((a, b) => a.trigger.localeCompare(b.trigger));
    return l;
  }, [snippets, filter, query, view]);

  const heading =
    filter === 'all' ? 'Snippets' : filter === 'none' ? 'Uncategorized' : (catById.get(filter)?.name ?? 'Snippets');

  return (
    <section aria-label="Snippets">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight">{heading}</h1>
          <p className="mt-1 text-sm text-muted">
            {loaded ? (list.length === snippets.length ? `${snippets.length} snippet${snippets.length === 1 ? '' : 's'}` : `${list.length} of ${snippets.length}`) : '\u00a0'}
          </p>
        </div>
        <Button variant="primary" onClick={() => setEditing({ open: true })}>
          <Icon name="plus" size={16} />
          New snippet
        </Button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Icon name="search" size={15} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted" />
          <TextInput
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search triggers and text"
            aria-label="Search snippets"
            className="pl-8"
          />
        </div>
        <Segmented<View>
          label="Sort"
          layoutId="view-seg"
          value={view}
          onChange={setView}
          options={[
            { value: 'all', label: 'A–Z' },
            { value: 'recent', label: 'Recently used' },
            { value: 'most', label: 'Most used' },
          ]}
        />
      </div>

      <AnimatePresence initial={false} mode="wait">
        {loaded && list.length === 0 ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={T_BASE}
            className="rounded-2xl border border-dashed border-line px-6 py-14 text-center"
          >
            <EmptyState hasAny={snippets.length > 0} query={query} view={view} onNew={() => setEditing({ open: true })} />
          </motion.div>
        ) : (
          <motion.ul
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={T_FAST}
            className="overflow-hidden rounded-2xl border border-line bg-panel shadow-sm"
            data-testid="dashboard-list"
          >
            <AnimatePresence initial={false}>
              {list.map((s, i) => (
                <motion.li
                  key={s.id}
                  layout="position"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={T_BASE}
                  className={i > 0 ? 'border-t border-line' : ''}
                  data-trigger={s.trigger}
                >
                  <SnippetRow
                    snippet={s}
                    prefix={settings.prefix}
                    category={s.categoryId ? catById.get(s.categoryId) : undefined}
                    categories={categories}
                    defaultMode={settings.expandMode}
                    view={view}
                    onOpen={() => setEditing({ open: true, snippet: s })}
                    onToast={onToast}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        )}
      </AnimatePresence>

      <SnippetDrawer
        open={editing.open}
        snippet={editing.snippet}
        snippets={snippets}
        categories={categories}
        prefix={settings.prefix}
        defaultCategory={filter !== 'all' && filter !== 'none' ? filter : null}
        defaultMode={settings.expandMode}
        onClose={() => setEditing({ open: false })}
        onToast={onToast}
      />
    </section>
  );
}

function EmptyState({ hasAny, query, view, onNew }: { hasAny: boolean; query: string; view: View; onNew: () => void }) {
  if (!hasAny) {
    return (
      <>
        <p className="font-medium">No snippets yet</p>
        <p className="mx-auto mt-1 max-w-sm text-sm text-muted">
          A snippet is text you use often, like your email or address, saved behind a short trigger.
        </p>
        <ol className="mx-auto mt-5 grid max-w-xl gap-2 text-left text-[13px] sm:grid-cols-3">
          {[
            ['Create a snippet', 'Pick a trigger, like “email”, and the text it should become.'],
            ['Type it anywhere', 'In any text box on any site, type the prefix and trigger: /email.'],
            ['Watch it expand', 'Press Space (or turn on “As I type”) and it’s replaced with your text.'],
          ].map(([title, text], i) => (
            <li key={title} className="rounded-xl bg-raised px-3.5 py-3">
              <span className="text-xs text-muted">Step {i + 1}</span>
              <span className="mt-0.5 block font-medium">{title}</span>
              <span className="mt-0.5 block text-muted">{text}</span>
            </li>
          ))}
        </ol>
        <Button variant="primary" className="mt-5" onClick={onNew}>
          <Icon name="plus" size={16} />
          Create your first snippet
        </Button>
      </>
    );
  }
  if (query) return <p className="text-sm text-muted">Nothing matches “{query}”. Try a shorter search.</p>;
  if (view !== 'all') return <p className="text-sm text-muted">Snippets show up here once you’ve used them at least once.</p>;
  return (
    <p className="text-sm text-muted">
      No snippets in this category yet. Open a snippet and pick this category, or use ⋯ → Move to.
    </p>
  );
}

function SnippetRow({
  snippet,
  prefix,
  category,
  categories,
  defaultMode,
  view,
  onOpen,
  onToast,
}: {
  snippet: Snippet;
  prefix: string;
  category?: Category;
  categories: Category[];
  defaultMode: ExpandMode;
  view: View;
  onOpen: () => void;
  onToast: (m: string) => void;
}) {
  const name = `${prefix}${snippet.trigger}`;
  const usage =
    view === 'most'
      ? `${snippet.useCount} use${snippet.useCount === 1 ? '' : 's'}`
      : snippet.useCount
        ? relativeTime(snippet.lastUsedAt)
        : 'Never used';
  const instant = (snippet.mode ?? defaultMode) === 'instant';

  const items: MenuEntry[] = [
    { label: 'Edit', icon: 'pencil', onSelect: onOpen },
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
  ];
  if (categories.length) {
    items.push('divider', { heading: 'Move to' });
    items.push({
      label: 'No category',
      checked: !snippet.categoryId,
      onSelect: () => updateSnippet(snippet.id, { categoryId: null }).then(() => onToast(`Moved ${name} out of its category`)),
    });
    for (const c of categories) {
      items.push({
        label: c.name,
        checked: snippet.categoryId === c.id,
        onSelect: () => updateSnippet(snippet.id, { categoryId: c.id }).then(() => onToast(`Moved ${name} to ${c.name}`)),
      });
    }
  }
  items.push('divider', {
    label: 'Delete',
    icon: 'trash',
    danger: true,
    confirm: 'Click again to delete',
    onSelect: async () => {
      await deleteSnippet(snippet.id);
      onToast(`Deleted ${name}`);
    },
  });

  return (
    <div className="group relative grid grid-cols-[minmax(7rem,10rem)_1fr_auto_auto] items-center gap-4 px-4 py-3 transition-colors duration-150 hover:bg-raised/50">
      <button
        type="button"
        onClick={onOpen}
        aria-label={`Edit ${name}`}
        className="absolute inset-0 outline-none focus-visible:bg-raised/60 focus-visible:ring-2 focus-visible:ring-fg/15 focus-visible:ring-inset active:scale-100"
      />
      <span className="pointer-events-none flex min-w-0 items-center gap-1.5">
        <KeyCap prefix={prefix} trigger={snippet.trigger} />
        {instant && (
          <span title="Expands as you type" className="text-muted">
            <Icon name="bolt" size={13} />
          </span>
        )}
      </span>
      <span className="pointer-events-none line-clamp-2 min-w-0 text-[13.5px] break-words whitespace-pre-line text-fg/90">
        {preview(snippet.content)}
      </span>
      <span className="pointer-events-none flex items-center gap-3 text-right">
        {category && (
          <span className="inline-flex items-center gap-1.5 rounded-md bg-raised px-2 py-0.5 text-[12px] text-muted">
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: category.color }} />
            {category.name}
          </span>
        )}
        <span className="w-20 text-[12px] whitespace-nowrap text-muted tabular-nums">{usage}</span>
      </span>
      <span className="relative z-10 text-muted group-hover:text-fg">
        <MoreMenu label={`Actions for ${name}`} items={items} />
      </span>
    </div>
  );
}

function SnippetDrawer({
  open,
  snippet,
  snippets,
  categories,
  prefix,
  defaultCategory,
  defaultMode,
  onClose,
  onToast,
}: {
  open: boolean;
  defaultMode: ExpandMode;
  snippet?: Snippet;
  snippets: Snippet[];
  categories: Category[];
  prefix: string;
  defaultCategory: string | null;
  onClose: () => void;
  onToast: (m: string) => void;
}) {
  const [trigger, setTrigger] = useState('');
  const [content, setContent] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [mode, setMode] = useState<ExpandMode | 'default'>('default');
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const triggerRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTrigger(snippet?.trigger ?? '');
    setContent(snippet?.content ?? '');
    setCategoryId(snippet ? snippet.categoryId : defaultCategory);
    setMode(snippet?.mode ?? 'default');
    setTouched(false);
    setError(null);
    setConfirmDelete(false);
    const t = setTimeout(() => triggerRef.current?.focus(), 60);
    return () => clearTimeout(t);
  }, [open, snippet, defaultCategory]);

  const triggerError = validateTrigger(trigger, snippets, snippet?.id);
  const contentError = validateContent(content);
  const shown = error ?? (touched ? (triggerError ?? contentError) : null);

  const save = async () => {
    setTouched(true);
    if (triggerError || contentError) return;
    try {
      if (snippet) {
        await updateSnippet(snippet.id, { trigger, content, categoryId, mode: mode === 'default' ? undefined : mode });
        onToast(`Saved ${prefix}${trigger}`);
      } else {
        await addSnippet({ trigger, content, categoryId, ...(mode !== 'default' ? { mode } : {}) });
        onToast(`Created ${prefix}${trigger}`);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const remove = async () => {
    if (!snippet) return;
    if (!confirmDelete) return setConfirmDelete(true);
    await deleteSnippet(snippet.id);
    onToast(`Deleted ${prefix}${snippet.trigger}`);
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={snippet ? 'Edit snippet' : 'New snippet'}
      footer={
        <>
          {snippet && (
            <Button variant={confirmDelete ? 'danger' : 'quiet'} onClick={remove}>
              <Icon name="trash" size={15} />
              {confirmDelete ? 'Delete snippet?' : 'Delete'}
            </Button>
          )}
          <span className="flex-1" />
          <Button variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={save}>
            {snippet ? 'Save changes' : 'Create snippet'}
          </Button>
        </>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) void save();
        }}
      >
        <label className="block">
          <span className="block text-[13px] font-medium">Trigger</span>
          <span className="mb-1.5 block text-xs text-muted">The short word you type to insert this text. No spaces.</span>
          <TriggerInput
            ref={triggerRef}
            id="drawer-trigger"
            prefix={prefix}
            value={trigger}
            invalid={touched && !!triggerError}
            onChange={(v) => {
              setTrigger(v);
              setError(null);
            }}
            onBlur={() => trigger && setTouched(true)}
          />
        </label>

        <label className="block">
          <span className="block text-[13px] font-medium">Expands to</span>
          <span className="mb-1.5 block text-xs text-muted">
            What appears instead of {prefix}
            {trigger || 'trigger'}. Line breaks are kept.
          </span>
          <TextArea
            id="drawer-content"
            value={content}
            rows={9}
            onChange={(e) => {
              setContent(e.target.value);
              setError(null);
            }}
            invalid={touched && !!contentError}
            placeholder="The full text, as many lines as you need"
          />
        </label>

        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">When it expands</legend>
          <Segmented<ExpandMode | 'default'>
            label="Expands"
            layoutId="drawer-mode"
            value={mode}
            onChange={setMode}
            options={[
              { value: 'default', label: 'Default' },
              { value: 'instant', label: 'As I type' },
              { value: 'key', label: 'After a key' },
            ]}
          />
          <p className="mt-1.5 text-xs text-muted">
            {(mode === 'default' ? defaultMode : mode) === 'instant'
              ? `Expands the moment you finish typing ${prefix}${trigger || 'trigger'}.`
              : `Type ${prefix}${trigger || 'trigger'}, then press Space or Tab to expand it.`}
            {mode === 'default' &&
              ` “Default” follows Settings → When to expand (now: ${defaultMode === 'instant' ? 'As I type' : 'After a key'}).`}
          </p>
        </fieldset>

        <fieldset>
          <legend className="text-[13px] font-medium">
            Category <span className="font-normal text-muted">(optional)</span>
          </legend>
          <p className="mb-1.5 text-xs text-muted">
            Like a folder, it only keeps your list tidy. It doesn’t change how the snippet works.
          </p>
          <div className="flex flex-wrap gap-1.5">
            <CategoryChip active={categoryId === null} onClick={() => setCategoryId(null)} label="None" />
            {categories.map((c) => (
              <CategoryChip
                key={c.id}
                active={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
                label={c.name}
                color={c.color}
              />
            ))}
          </div>
          {categories.length === 0 && (
            <p className="mt-1.5 text-xs text-muted">
              “None” means no folder. To make one, click <span className="font-medium text-fg">+</span> next to
              “Categories” in the left sidebar. It shows up here right away.
            </p>
          )}
        </fieldset>

        <AnimatePresence initial={false}>
          {shown && (
            <motion.p
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={T_FAST}
              className="overflow-hidden text-[13px] text-danger"
              role="alert"
            >
              {shown}
            </motion.p>
          )}
        </AnimatePresence>

        {snippet && (
          <dl className="grid grid-cols-2 gap-3 rounded-xl bg-raised px-4 py-3 text-xs">
            <div>
              <dt className="text-muted">Used</dt>
              <dd className="mt-0.5 font-medium tabular-nums">
                {snippet.useCount} time{snippet.useCount === 1 ? '' : 's'}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Last used</dt>
              <dd className="mt-0.5 font-medium">{relativeTime(snippet.lastUsedAt)}</dd>
            </div>
          </dl>
        )}
        <button type="submit" hidden />
      </form>
    </Drawer>
  );
}

function CategoryChip({ active, onClick, label, color }: { active: boolean; onClick: () => void; label: string; color?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-fg/20 ${
        active ? 'border-fg/40 bg-raised font-medium text-fg' : 'border-line text-muted hover:text-fg'
      }`}
    >
      {color && <span className="h-2 w-2 rounded-full" style={{ background: color }} />}
      {label}
    </button>
  );
}
