/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, Icon, T_BASE } from '@/components/ui';
import { applyImport, buildExport, exportFileName, parseImport, type ImportMode, type ParsedImport } from '@/lib/transfer';
import type { Category, Snippet } from '@/lib/types';

export function TransferView({
  snippets,
  categories,
  onToast,
}: {
  snippets: Snippet[];
  categories: Category[];
  onToast: (m: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [parsed, setParsed] = useState<ParsedImport | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<ImportMode>('merge');
  const [includeSettings, setIncludeSettings] = useState(false);
  const [dragging, setDragging] = useState(false);

  const doExport = async () => {
    const data = await buildExport();
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName();
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast(`Exported ${data.snippets.length} snippets`);
  };

  const readFile = async (file: File) => {
    setFileName(file.name);
    setParsed(null);
    setError(null);
    try {
      setParsed(parseImport(await file.text()));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  const doImport = async () => {
    if (!parsed) return;
    const r = await applyImport(parsed, mode, includeSettings);
    onToast(
      mode === 'replace'
        ? `Imported ${r.added} snippets`
        : `Imported: ${r.added} added, ${r.updated} updated`,
    );
    setParsed(null);
    setFileName('');
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <section aria-label="Import and export" className="space-y-6">
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Import & export</h1>
        <p className="mt-1 text-sm text-muted">Save a backup file of your snippets, or move them to another browser or computer.</p>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-semibold">Export</h2>
        <p className="mt-1 text-[13px] text-muted">
          Downloads one file with your {snippets.length} snippets, {categories.length} categories and settings. Keep it
          somewhere safe: it’s your backup if you reinstall the extension or switch computers.
        </p>
        <Button className="mt-4" onClick={doExport} id="export-btn">
          <Icon name="transfer" size={15} />
          Download backup
        </Button>
      </div>

      <div className="rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-semibold">Import</h2>
        <p className="mt-1 text-[13px] text-muted">
          Load a backup file you downloaded earlier. You’ll see what’s inside before anything changes.
        </p>
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const f = e.dataTransfer.files[0];
            if (f) void readFile(f);
          }}
          className={`mt-3 flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-8 text-center transition-colors ${
            dragging ? 'border-accent bg-raised' : 'border-line hover:border-fg/30'
          }`}
        >
          <Icon name="upload" size={20} className="text-muted" />
          <span className="mt-2 text-sm font-medium">{fileName || 'Choose a backup file'}</span>
          <span className="mt-0.5 text-xs text-muted">or drop a .json file here</span>
          <input
            ref={fileRef}
            id="import-file"
            type="file"
            accept="application/json,.json"
            className="sr-only"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void readFile(f);
              e.target.value = ''; // allow choosing the same file again (e.g. after fixing it)
            }}
          />
        </label>

        <AnimatePresence initial={false} mode="wait">
          {error && (
            <motion.p
              key="err"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={T_BASE}
              className="mt-3 overflow-hidden text-[13px] text-danger"
              role="alert"
            >
              {error}
            </motion.p>
          )}
          {parsed && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={T_BASE}
              className="overflow-hidden"
            >
              <p className="mt-4 text-sm" data-testid="import-summary">
                Found {parsed.data.snippets.length} snippets and {parsed.data.categories.length} categories.
              </p>
              {parsed.warnings.length > 0 && (
                <ul className="mt-2 list-disc space-y-0.5 pl-5 text-[13px] text-muted">
                  {parsed.warnings.slice(0, 5).map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                  {parsed.warnings.length > 5 && <li>And {parsed.warnings.length - 5} more skipped items.</li>}
                </ul>
              )}

              <fieldset className="mt-4 grid gap-2 sm:grid-cols-2">
                <legend className="sr-only">Import mode</legend>
                <ModeCard
                  active={mode === 'merge'}
                  onClick={() => setMode('merge')}
                  title="Merge"
                  text="Keep your snippets and add the file’s. If both have the same trigger, the file’s text is used."
                />
                <ModeCard
                  active={mode === 'replace'}
                  onClick={() => setMode('replace')}
                  title="Replace"
                  text={`Delete your ${snippets.length} current snippets and use only the file’s. This can’t be undone.`}
                />
              </fieldset>
              <label className="mt-3 flex items-center gap-2 text-[13px]">
                <input
                  type="checkbox"
                  checked={includeSettings}
                  onChange={(e) => setIncludeSettings(e.target.checked)}
                  className="h-4 w-4 accent-(--rk-accent)"
                />
                Also import settings (prefix, keys, theme, blocked sites)
              </label>
              <div className="mt-4 flex gap-2">
                <Button variant={mode === 'replace' ? 'danger' : 'primary'} onClick={doImport} id="import-btn">
                  {mode === 'replace' ? 'Replace snippets' : `Import ${parsed.data.snippets.length} snippets`}
                </Button>
                <Button
                  variant="quiet"
                  onClick={() => {
                    setParsed(null);
                    setFileName('');
                    if (fileRef.current) fileRef.current.value = '';
                  }}
                >
                  Cancel
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

function ModeCard({ active, onClick, title, text }: { active: boolean; onClick: () => void; title: string; text: string }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={active}
      onClick={onClick}
      className={`rounded-2xl border p-3.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-fg/20 active:scale-[0.99] ${
        active ? 'border-accent bg-raised' : 'border-line hover:border-fg/30'
      }`}
    >
      <span className="flex items-center gap-2 text-sm font-medium">
        <span
          className={`flex h-4 w-4 items-center justify-center rounded-full border ${active ? 'border-accent bg-accent text-on-accent' : 'border-line'}`}
        >
          {active && <Icon name="check" size={11} />}
        </span>
        {title}
      </span>
      <span className="mt-1 block text-[13px] text-muted">{text}</span>
    </button>
  );
}
