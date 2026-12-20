/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { CATEGORY_COLORS, MAX_TRIGGER, SCHEMA_VERSION, getStore, migrateData, newId, writeStore } from './storage';
import type { Category, Settings, Snippet, StoreShape } from './types';

export const EXPORT_APP = 'rk-snippets';

export interface ExportFile {
  app: typeof EXPORT_APP;
  version: number;
  exportedAt: string;
  snippets: Snippet[];
  categories: Category[];
  settings: Settings;
}

export async function buildExport(): Promise<ExportFile> {
  const s = await getStore();
  return {
    app: EXPORT_APP,
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    snippets: s.snippets,
    categories: s.categories,
    settings: s.settings,
  };
}

export function exportFileName(d = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `rk-snippets-${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}.json`;
}

export interface ParsedImport {
  data: StoreShape;
  fileVersion: number;
  /** Problems that caused items to be skipped (file is still usable). */
  warnings: string[];
}

/** Parse + validate an export file. Throws an Error with a readable message if unusable. */
export function parseImport(text: string): ParsedImport {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error('This file isn’t valid JSON. Choose a file exported from RK Snippets.');
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('This file doesn’t look like an RK Snippets export.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== undefined && obj.app !== EXPORT_APP) {
    throw new Error('This file was exported by a different app.');
  }
  if (!Array.isArray(obj.snippets)) throw new Error('The file has no “snippets” list.');
  const fileVersion = typeof obj.version === 'number' ? obj.version : 1;
  if (fileVersion > SCHEMA_VERSION) {
    throw new Error(`This file is from a newer version (v${fileVersion}). Update the extension, then import it.`);
  }

  const warnings: string[] = [];
  const now = Date.now();

  const categories: Category[] = [];
  if (Array.isArray(obj.categories)) {
    for (const c of obj.categories as Array<Partial<Category>>) {
      if (!c || typeof c.name !== 'string' || !c.name.trim()) {
        warnings.push('Skipped a category without a name.');
        continue;
      }
      categories.push({
        id: typeof c.id === 'string' && c.id ? c.id : newId(),
        name: c.name.trim(),
        color: typeof c.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(c.color) ? c.color : CATEGORY_COLORS[0]!,
      });
    }
  }
  const catIds = new Set(categories.map((c) => c.id));

  // Validate snippets, then run them through the same migration as stored data.
  const rawSnippets: Snippet[] = [];
  (obj.snippets as Array<Partial<Snippet>>).forEach((s, i) => {
    if (!s || typeof s.trigger !== 'string' || typeof s.content !== 'string') {
      warnings.push(`Skipped item ${i + 1}: it needs a text trigger and content.`);
      return;
    }
    rawSnippets.push({
      id: typeof s.id === 'string' && s.id ? s.id : newId(),
      trigger: s.trigger,
      content: s.content,
      categoryId: typeof s.categoryId === 'string' && catIds.has(s.categoryId) ? s.categoryId : null,
      createdAt: typeof s.createdAt === 'number' ? s.createdAt : now,
      updatedAt: typeof s.updatedAt === 'number' ? s.updatedAt : now,
      useCount: typeof s.useCount === 'number' && s.useCount >= 0 ? s.useCount : 0,
      lastUsedAt: typeof s.lastUsedAt === 'number' ? s.lastUsedAt : null,
      ...(s.mode === 'instant' || s.mode === 'key' ? { mode: s.mode } : {}),
    });
  });

  const migrated = migrateData({
    version: fileVersion,
    snippets: rawSnippets,
    categories,
    settings: obj.settings ?? {},
  });

  // Post-migration trigger checks + de-duplication within the file (first one wins).
  const seen = new Set<string>();
  const snippets = migrated.snippets.filter((s) => {
    if (!s.trigger || /\s/.test(s.trigger) || s.trigger.length > MAX_TRIGGER || !s.content) {
      warnings.push(`Skipped “${s.trigger || '(empty)'}”: invalid trigger or empty content.`);
      return false;
    }
    if (seen.has(s.trigger)) {
      warnings.push(`Skipped a duplicate of “${s.trigger}”.`);
      return false;
    }
    seen.add(s.trigger);
    return true;
  });

  return { data: { ...migrated, snippets }, fileVersion, warnings };
}

export type ImportMode = 'merge' | 'replace';

export interface ImportResult {
  added: number;
  updated: number;
  total: number;
}

/**
 * merge:   imported snippets are added; one with the same trigger as an existing
 *          snippet updates that snippet (keeping its usage stats). Categories merge by name.
 * replace: snippets and categories are replaced by the file's.
 * Settings are only imported when `includeSettings` is true.
 */
export async function applyImport(p: ParsedImport, mode: ImportMode, includeSettings: boolean): Promise<ImportResult> {
  const incoming = p.data;
  const settings = includeSettings ? incoming.settings : undefined;

  if (mode === 'replace') {
    await writeStore({ snippets: incoming.snippets, categories: incoming.categories, settings });
    return { added: incoming.snippets.length, updated: 0, total: incoming.snippets.length };
  }

  const cur = await getStore();
  // Categories by (case-insensitive) name.
  const categories = [...cur.categories];
  const catMap = new Map<string, string>(); // imported id -> resulting id
  for (const c of incoming.categories) {
    const existing = categories.find((x) => x.name.toLowerCase() === c.name.toLowerCase());
    if (existing) catMap.set(c.id, existing.id);
    else {
      const id = categories.some((x) => x.id === c.id) ? newId() : c.id;
      categories.push({ ...c, id });
      catMap.set(c.id, id);
    }
  }

  const snippets = [...cur.snippets];
  const ids = new Set(snippets.map((s) => s.id));
  let added = 0;
  let updated = 0;
  for (const s of incoming.snippets) {
    const categoryId = s.categoryId ? (catMap.get(s.categoryId) ?? null) : null;
    const idx = snippets.findIndex((x) => x.trigger === s.trigger);
    const existing = snippets[idx];
    if (existing) {
      snippets[idx] = { ...existing, content: s.content, categoryId: categoryId ?? existing.categoryId, updatedAt: Date.now() };
      updated++;
    } else {
      const id = ids.has(s.id) ? newId() : s.id;
      ids.add(id);
      snippets.push({ ...s, id, categoryId });
      added++;
    }
  }
  await writeStore({ snippets, categories, settings });
  return { added, updated, total: snippets.length };
}
