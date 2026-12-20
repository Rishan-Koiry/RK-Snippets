/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { browser } from 'wxt/browser';
import type { Category, CustomSound, Settings, Snippet, StoreShape } from './types';
import { KEYS, DEFAULT_SETTINGS, normalizeSettings } from './settings';

export { KEYS, DEFAULT_SETTINGS, DEFAULT_PREFIX, normalizeSettings } from './settings';

/**
 * Bump when the stored shape changes and add a step to `migrateData()`.
 *  v1: triggers stored WITH the prefix (";addr"), default prefix ";".
 *  v2: triggers stored WITHOUT the prefix ("addr"), default prefix "/"; confetti/sound settings.
 */
export const SCHEMA_VERSION = 2;

export const MAX_TRIGGER = 64;

const local = () => browser.storage.local;

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export async function getSnippets(): Promise<Snippet[]> {
  const r = await local().get(KEYS.snippets);
  return (r[KEYS.snippets] as Snippet[] | undefined) ?? [];
}

export async function getCategories(): Promise<Category[]> {
  const r = await local().get(KEYS.categories);
  return (r[KEYS.categories] as Category[] | undefined) ?? [];
}

export async function getSettings(): Promise<Settings> {
  const r = await local().get(KEYS.settings);
  return normalizeSettings(r[KEYS.settings]);
}

export async function getStore(): Promise<StoreShape> {
  const r = await local().get(null);
  return {
    version: (r[KEYS.version] as number | undefined) ?? 0,
    snippets: (r[KEYS.snippets] as Snippet[] | undefined) ?? [],
    categories: (r[KEYS.categories] as Category[] | undefined) ?? [],
    settings: normalizeSettings(r[KEYS.settings]),
  };
}

// ---------------------------------------------------------------------------
// Writes (serialized within one extension context to avoid lost updates)
// ---------------------------------------------------------------------------

let writeQueue: Promise<unknown> = Promise.resolve();
function serialized<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn);
  writeQueue = next.catch(() => undefined);
  return next;
}

export function newId(): string {
  return crypto.randomUUID();
}

export class ValidationError extends Error {}

/**
 * Validate a trigger (without prefix). Returns an error message or null.
 * Rules: non-empty, no whitespace, max length, unique.
 */
export function validateTrigger(trigger: string, existing: Snippet[], ignoreId?: string): string | null {
  if (!trigger) return 'Enter a trigger.';
  if (/\s/.test(trigger)) return 'Triggers can’t contain spaces.';
  if (trigger.length > MAX_TRIGGER) return `Keep triggers under ${MAX_TRIGGER} characters.`;
  if (existing.some((s) => s.trigger === trigger && s.id !== ignoreId)) {
    return `“${trigger}” is already used by another snippet.`;
  }
  return null;
}

export function validateContent(content: string): string | null {
  return content.length === 0 ? 'Enter the text this snippet expands to.' : null;
}

export function addSnippet(
  input: Pick<Snippet, 'trigger' | 'content'> & Partial<Pick<Snippet, 'categoryId' | 'mode'>>,
): Promise<Snippet> {
  return serialized(async () => {
    const snippets = await getSnippets();
    const err = validateTrigger(input.trigger, snippets) ?? validateContent(input.content);
    if (err) throw new ValidationError(err);
    const now = Date.now();
    const snippet: Snippet = {
      id: newId(),
      trigger: input.trigger,
      content: input.content,
      categoryId: input.categoryId ?? null,
      createdAt: now,
      updatedAt: now,
      useCount: 0,
      lastUsedAt: null,
      ...(input.mode ? { mode: input.mode } : {}),
    };
    await local().set({ [KEYS.snippets]: [...snippets, snippet] });
    return snippet;
  });
}

/** Copy of a snippet with a free trigger like "email-copy", "email-copy2"… */
export function duplicateSnippet(id: string): Promise<Snippet> {
  return serialized(async () => {
    const snippets = await getSnippets();
    const src = snippets.find((s) => s.id === id);
    if (!src) throw new ValidationError('This snippet no longer exists.');
    const taken = new Set(snippets.map((s) => s.trigger));
    let trigger = `${src.trigger}-copy`;
    for (let n = 2; taken.has(trigger); n++) trigger = `${src.trigger}-copy${n}`;
    const now = Date.now();
    const copy: Snippet = { ...src, id: newId(), trigger, createdAt: now, updatedAt: now, useCount: 0, lastUsedAt: null };
    const idx = snippets.indexOf(src);
    const next = [...snippets.slice(0, idx + 1), copy, ...snippets.slice(idx + 1)];
    await local().set({ [KEYS.snippets]: next });
    return copy;
  });
}

export function updateSnippet(
  id: string,
  patch: Partial<Pick<Snippet, 'trigger' | 'content' | 'categoryId' | 'mode'>>,
): Promise<Snippet> {
  return serialized(async () => {
    const snippets = await getSnippets();
    const idx = snippets.findIndex((s) => s.id === id);
    const cur = snippets[idx];
    if (!cur) throw new ValidationError('This snippet no longer exists.');
    const err =
      (patch.trigger !== undefined ? validateTrigger(patch.trigger, snippets, id) : null) ??
      (patch.content !== undefined ? validateContent(patch.content) : null);
    if (err) throw new ValidationError(err);
    const updated: Snippet = { ...cur, ...patch, updatedAt: Date.now() };
    if ('mode' in patch && !patch.mode) delete updated.mode; // back to the global default
    const next = snippets.slice();
    next[idx] = updated;
    await local().set({ [KEYS.snippets]: next });
    return updated;
  });
}

export function deleteSnippet(id: string): Promise<void> {
  return serialized(async () => {
    const snippets = await getSnippets();
    await local().set({ [KEYS.snippets]: snippets.filter((s) => s.id !== id) });
  });
}

export function recordUsage(id: string): Promise<void> {
  return serialized(async () => {
    const snippets = await getSnippets();
    const idx = snippets.findIndex((s) => s.id === id);
    const cur = snippets[idx];
    if (!cur) return;
    const next = snippets.slice();
    next[idx] = { ...cur, useCount: cur.useCount + 1, lastUsedAt: Date.now() };
    await local().set({ [KEYS.snippets]: next });
  });
}

export function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  return serialized(async () => {
    const next = normalizeSettings({ ...(await getSettings()), ...patch });
    await local().set({ [KEYS.settings]: next });
    return next;
  });
}

// ---------------------------------------------------------------------------
// Custom sound
// ---------------------------------------------------------------------------

export const MAX_SOUND_BYTES = 1024 * 1024;

export async function getCustomSound(): Promise<CustomSound | null> {
  const r = await local().get(KEYS.customSound);
  return (r[KEYS.customSound] as CustomSound | undefined) ?? null;
}

export async function setCustomSound(sound: CustomSound | null): Promise<void> {
  if (sound) await local().set({ [KEYS.customSound]: sound });
  else await local().remove(KEYS.customSound);
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const CATEGORY_COLORS = ['#3ee8b0', '#60a5fa', '#f59e0b', '#f472b6', '#a78bfa', '#f87171', '#94a3b8'];

export function addCategory(name: string, color: string): Promise<Category> {
  return serialized(async () => {
    const cats = await getCategories();
    const clean = name.trim();
    if (!clean) throw new ValidationError('Enter a category name.');
    if (cats.some((c) => c.name.toLowerCase() === clean.toLowerCase())) {
      throw new ValidationError(`There’s already a category called “${clean}”.`);
    }
    const cat: Category = { id: newId(), name: clean, color };
    await local().set({ [KEYS.categories]: [...cats, cat] });
    return cat;
  });
}

export function updateCategory(id: string, patch: Partial<Pick<Category, 'name' | 'color'>>): Promise<void> {
  return serialized(async () => {
    const cats = await getCategories();
    if (patch.name !== undefined) {
      const clean = patch.name.trim();
      if (!clean) throw new ValidationError('Enter a category name.');
      if (cats.some((c) => c.id !== id && c.name.toLowerCase() === clean.toLowerCase())) {
        throw new ValidationError(`There’s already a category called “${clean}”.`);
      }
      patch = { ...patch, name: clean };
    }
    await local().set({ [KEYS.categories]: cats.map((c) => (c.id === id ? { ...c, ...patch } : c)) });
  });
}

/** Deletes a category; its snippets become uncategorized. */
export function deleteCategory(id: string): Promise<void> {
  return serialized(async () => {
    const [cats, snippets] = await Promise.all([getCategories(), getSnippets()]);
    await local().set({
      [KEYS.categories]: cats.filter((c) => c.id !== id),
      [KEYS.snippets]: snippets.map((s) => (s.categoryId === id ? { ...s, categoryId: null } : s)),
    });
  });
}

// ---------------------------------------------------------------------------
// Bulk replace (import)
// ---------------------------------------------------------------------------

export function writeStore(data: Partial<Omit<StoreShape, 'version'>>): Promise<void> {
  return serialized(async () => {
    const patch: Record<string, unknown> = { [KEYS.version]: SCHEMA_VERSION };
    if (data.snippets) patch[KEYS.snippets] = data.snippets;
    if (data.categories) patch[KEYS.categories] = data.categories;
    if (data.settings) patch[KEYS.settings] = normalizeSettings(data.settings);
    await local().set(patch);
  });
}

// ---------------------------------------------------------------------------
// Init / migrations
// ---------------------------------------------------------------------------

/** Fresh install: write the default structure (no sample snippets). Keeps any existing data. */
export function initializeStore(seed: Snippet[] = []): Promise<void> {
  return serialized(async () => {
    const r = await local().get(null);
    const existing = (r[KEYS.snippets] as Snippet[] | undefined) ?? [];
    await local().set({
      [KEYS.version]: SCHEMA_VERSION,
      [KEYS.snippets]: existing.length ? existing : seed,
      [KEYS.categories]: r[KEYS.categories] ?? [],
      [KEYS.settings]: normalizeSettings(r[KEYS.settings]),
    });
  });
}

/** Pure migration of a raw store object to SCHEMA_VERSION (also used for imports). */
export function migrateData(raw: Record<string, unknown>): StoreShape {
  let version = typeof raw[KEYS.version] === 'number' ? (raw[KEYS.version] as number) : 0;
  let snippets = Array.isArray(raw[KEYS.snippets]) ? (raw[KEYS.snippets] as Snippet[]) : [];
  const categories = Array.isArray(raw[KEYS.categories]) ? (raw[KEYS.categories] as Category[]) : [];
  const rawSettings = (raw[KEYS.settings] ?? {}) as Partial<Settings>;
  let settings = { ...rawSettings };

  if (version < 2) {
    // v0/v1 -> v2: strip the old prefix from triggers; switch the old default ";" to "/".
    const oldPrefix = typeof rawSettings.prefix === 'string' && rawSettings.prefix ? rawSettings.prefix : ';';
    snippets = snippets.map((s) => ({
      ...s,
      trigger: s.trigger.startsWith(oldPrefix) ? s.trigger.slice(oldPrefix.length) : s.trigger,
    }));
    if (oldPrefix === ';') settings = { ...settings, prefix: DEFAULT_SETTINGS.prefix };
    version = 2;
  }
  // Future: if (version < 3) { ...; version = 3; }

  return { version, snippets, categories, settings: normalizeSettings(settings) };
}

/** Upgrades stored data to SCHEMA_VERSION. Safe to call on every startup; no-op on an empty store. */
export function migrate(): Promise<void> {
  return serialized(async () => {
    const r = await local().get(null);
    if (Object.keys(r).length === 0) return; // fresh install: onInstalled seeds it
    const version = (r[KEYS.version] as number | undefined) ?? 0;
    if (version >= SCHEMA_VERSION) return;
    const m = migrateData(r);
    await local().set({
      [KEYS.version]: m.version,
      [KEYS.snippets]: m.snippets,
      [KEYS.categories]: m.categories,
      [KEYS.settings]: m.settings,
    });
  });
}
