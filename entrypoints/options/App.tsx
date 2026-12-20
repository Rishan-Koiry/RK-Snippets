/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import logo from '@/assets/logo-96.png';
import { useStore, useTheme } from '@/lib/ui/store';
import { Icon, T_BASE, Toast } from '@/components/ui';
import { SnippetsView, type CategoryFilter } from './SnippetsView';
import { SettingsView } from './SettingsView';
import { TransferView } from './TransferView';
import { HelpView } from './HelpView';
import { DeveloperView } from './DeveloperView';
import { CategoryDialog } from './CategoryDialog';
import type { Category } from '@/lib/types';

type Section = 'snippets' | 'settings' | 'transfer' | 'help' | 'developer';
type NavIcon = 'list' | 'sliders' | 'transfer' | 'info' | 'user';
const SECTIONS: Array<{ id: Section; label: string; icon: NavIcon }> = [
  { id: 'snippets', label: 'Snippets', icon: 'list' },
  { id: 'settings', label: 'Settings', icon: 'sliders' },
  { id: 'transfer', label: 'Import & export', icon: 'transfer' },
  { id: 'help', label: 'Help', icon: 'info' },
  { id: 'developer', label: 'Developer', icon: 'user' },
];

function sectionFromHash(): Section {
  const h = location.hash.slice(1);
  return h === 'settings' || h === 'transfer' || h === 'help' || h === 'developer' ? h : 'snippets';
}

export default function App() {
  const store = useStore();
  useTheme(store.settings.theme, store.loaded);
  const [section, setSection] = useState<Section>(sectionFromHash);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [toast, setToast] = useState<string | null>(null);
  const [catDialog, setCatDialog] = useState<{ open: boolean; category?: Category }>({ open: false });
  const clearToast = useCallback(() => setToast(null), []);

  useEffect(() => {
    const onHash = () => setSection(sectionFromHash());
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);
  const go = (s: Section) => {
    history.replaceState(null, '', `#${s}`);
    setSection(s);
  };

  // If the filtered category is deleted, fall back to all.
  useEffect(() => {
    if (filter !== 'all' && filter !== 'none' && !store.categories.some((c) => c.id === filter)) setFilter('all');
  }, [store.categories, filter]);

  const counts = new Map<string, number>();
  for (const s of store.snippets) counts.set(s.categoryId ?? 'none', (counts.get(s.categoryId ?? 'none') ?? 0) + 1);

  return (
    <MotionConfig reducedMotion="user">
      <div className="flex min-h-screen bg-ink text-fg">
        <aside className="sticky top-3 my-3 ml-3 flex h-[calc(100vh-1.5rem)] w-60 shrink-0 flex-col rounded-2xl border border-line bg-panel px-3 py-5 shadow-sm max-md:hidden">
          <div className="mb-6 flex items-center gap-2.5 px-2">
            <img src={logo} alt="" className="h-8 w-8" />
            <span className="text-[15px] font-semibold tracking-tight">RK Snippets</span>
          </div>
          <nav aria-label="Sections" className="space-y-0.5">
            {SECTIONS.map((s) => (
              <NavItem key={s.id} active={section === s.id} onClick={() => go(s.id)} icon={s.icon}>
                {s.label}
              </NavItem>
            ))}
          </nav>

          <div className="mt-7 flex items-center justify-between px-2.5">
            <h2 className="text-[13px] font-medium text-muted">Categories</h2>
            <button
              type="button"
              onClick={() => setCatDialog({ open: true })}
              className="rounded-lg p-1 text-muted outline-none hover:bg-raised hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/20"
              aria-label="New category"
              title="New category"
            >
              <Icon name="plus" size={15} />
            </button>
          </div>
          <ul className="mt-1.5 min-h-0 flex-1 space-y-0.5 overflow-y-auto" aria-label="Filter by category">
            <CategoryItem
              label="All snippets"
              count={store.snippets.length}
              active={section === 'snippets' && filter === 'all'}
              onClick={() => {
                setFilter('all');
                go('snippets');
              }}
            />
            <AnimatePresence initial={false}>
              {store.categories.map((c) => (
                <motion.li
                  key={c.id}
                  layout="position"
                  initial={{ opacity: 0, x: -6 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={T_BASE}
                >
                  <CategoryItem
                    as="div"
                    label={c.name}
                    color={c.color}
                    count={counts.get(c.id) ?? 0}
                    active={section === 'snippets' && filter === c.id}
                    onClick={() => {
                      setFilter(c.id);
                      go('snippets');
                    }}
                    onEdit={() => setCatDialog({ open: true, category: c })}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
            {store.categories.length > 0 && (
              <CategoryItem
                label="Uncategorized"
                count={counts.get('none') ?? 0}
                active={section === 'snippets' && filter === 'none'}
                onClick={() => {
                  setFilter('none');
                  go('snippets');
                }}
              />
            )}
          </ul>
          <p className="mt-4 px-2.5 text-xs text-muted">
            {store.settings.expandMode === 'instant' ? (
              <>
                Type <kbd className="font-mono text-fg">{store.settings.prefix}</kbd> plus a trigger and it expands right away.
              </>
            ) : (
              <>
                Type <kbd className="font-mono text-fg">{store.settings.prefix}</kbd> plus a trigger, then press Space.
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => go('developer')}
            className="mt-3 rounded-lg px-2.5 py-1 text-left text-xs text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/20 active:scale-100"
          >
            Made by <span className="font-medium text-fg/80">Rishan Koiry</span>
          </button>
        </aside>

        <main className="min-w-0 flex-1">
          {/* Small-screen section switcher */}
          <nav className="flex gap-1 border-b border-line px-4 py-2 md:hidden" aria-label="Sections">
            {SECTIONS.map((s) => (
              <NavItem key={s.id} active={section === s.id} onClick={() => go(s.id)} icon={s.icon}>
                {s.label}
              </NavItem>
            ))}
          </nav>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={section}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.18, ease: [0.2, 0.8, 0.2, 1] }}
              className="mx-auto max-w-4xl px-6 py-8 md:px-10"
            >
              {section === 'snippets' && (
                <SnippetsView
                  {...store}
                  filter={filter}
                  onToast={setToast}
                />
              )}
              {section === 'settings' && <SettingsView settings={store.settings} loaded={store.loaded} />}
              {section === 'transfer' && <TransferView {...store} onToast={setToast} />}
              {section === 'help' && <HelpView settings={store.settings} />}
              {section === 'developer' && <DeveloperView onToast={setToast} />}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <CategoryDialog
        open={catDialog.open}
        category={catDialog.category}
        onClose={() => setCatDialog({ open: false })}
        onToast={setToast}
      />
      <Toast message={toast} onDone={clearToast} />
    </MotionConfig>
  );
}

function NavItem({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: NavIcon;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={`relative flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-fg/20 max-md:w-auto active:scale-100 ${
        active ? 'text-fg' : 'text-muted hover:text-fg'
      }`}
    >
      {active && (
        <motion.span
          layoutId="nav-active"
          transition={T_BASE}
          className="absolute inset-0 rounded-xl bg-raised"
        />
      )}
      <Icon name={icon} size={16} className="relative" />
      <span className="relative">{children}</span>
    </button>
  );
}

function CategoryItem({
  label,
  count,
  color,
  active,
  onClick,
  onEdit,
  as = 'li',
}: {
  label: string;
  count: number;
  color?: string;
  active: boolean;
  onClick: () => void;
  onEdit?: () => void;
  as?: 'li' | 'div';
}) {
  const Tag = as;
  return (
    <Tag className="group relative flex items-center">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={active}
        className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-left text-[13.5px] outline-none focus-visible:ring-2 focus-visible:ring-fg/20 active:scale-100 ${
          active ? 'bg-raised text-fg' : 'text-muted hover:bg-raised/60 hover:text-fg'
        }`}
      >
        <span
          className="h-2.5 w-2.5 shrink-0 rounded-full border border-line"
          style={color ? { background: color, borderColor: color } : undefined}
        />
        <span className="truncate">{label}</span>
        <span className={`ml-auto text-xs tabular-nums ${onEdit ? 'group-hover:opacity-0 group-focus-within:opacity-0' : ''}`}>
          {count}
        </span>
      </button>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit category ${label}`}
          title="Edit category"
          className="absolute right-1.5 rounded-md p-1 text-muted opacity-0 outline-none group-hover:opacity-100 hover:text-fg focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-fg/20"
        >
          <Icon name="pencil" size={13} />
        </button>
      )}
    </Tag>
  );
}
