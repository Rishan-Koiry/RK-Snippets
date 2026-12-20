/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useEffect, useState } from 'react';
import { Modal } from '@/components/overlay';
import { Button, TextInput } from '@/components/ui';
import { CATEGORY_COLORS, addCategory, deleteCategory, updateCategory } from '@/lib/storage';
import type { Category } from '@/lib/types';

export function CategoryDialog({
  open,
  category,
  onClose,
  onToast,
}: {
  open: boolean;
  category?: Category;
  onClose: () => void;
  onToast: (m: string) => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(CATEGORY_COLORS[0]!);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(category?.name ?? '');
    setColor(category?.color ?? CATEGORY_COLORS[0]!);
    setError(null);
    setConfirmDelete(false);
  }, [open, category]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (category) {
        await updateCategory(category.id, { name, color });
        onToast('Category saved');
      } else {
        await addCategory(name, color);
        onToast(`Created “${name.trim()}”`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={category ? 'Edit category' : 'New category'}>
      <form onSubmit={save} className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-medium">Name</span>
          <TextInput
            autoFocus
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder="Work, Support, Personal…"
            invalid={!!error}
          />
        </label>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-medium">Color</legend>
          <div className="flex gap-2">
            {CATEGORY_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setColor(c)}
                aria-label={`Color ${c}`}
                aria-pressed={color === c}
                className={`h-7 w-7 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-fg/30 ${
                  color === c ? 'ring-2 ring-fg ring-offset-2 ring-offset-panel' : ''
                }`}
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        {error && (
          <p className="text-xs text-danger" role="alert">
            {error}
          </p>
        )}
        <div className="flex items-center gap-2 pt-1">
          {category && (
            <Button
              size="sm"
              variant={confirmDelete ? 'danger' : 'quiet'}
              onClick={async () => {
                if (!confirmDelete) return setConfirmDelete(true);
                await deleteCategory(category.id);
                onToast(`Deleted “${category.name}”. Its snippets are now uncategorized.`);
                onClose();
              }}
            >
              {confirmDelete ? 'Delete category?' : 'Delete'}
            </Button>
          )}
          <span className="flex-1" />
          <Button size="sm" variant="quiet" onClick={onClose}>
            Cancel
          </Button>
          <Button size="sm" variant="primary" type="submit">
            {category ? 'Save category' : 'Create category'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
