/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useEffect, useState } from 'react';
import { browser } from 'wxt/browser';
import { KEYS, DEFAULT_SETTINGS, normalizeSettings } from '../settings';
import { getStore } from '../storage';
import type { Category, Settings, Snippet, Theme } from '../types';

/** Live view of chrome.storage.local for React UIs (popup + dashboard). */
export function useStore() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let alive = true;
    getStore().then((s) => {
      if (!alive) return;
      setSnippets(s.snippets);
      setCategories(s.categories);
      setSettings(s.settings);
      setLoaded(true);
    });
    const onChange = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      if (area !== 'local') return;
      const sn = changes[KEYS.snippets];
      const ca = changes[KEYS.categories];
      const st = changes[KEYS.settings];
      if (sn) setSnippets((sn.newValue as Snippet[] | undefined) ?? []);
      if (ca) setCategories((ca.newValue as Category[] | undefined) ?? []);
      if (st) setSettings(normalizeSettings(st.newValue));
    };
    browser.storage.onChanged.addListener(onChange);
    return () => {
      alive = false;
      browser.storage.onChanged.removeListener(onChange);
    };
  }, []);

  return { snippets, categories, settings, loaded };
}

const THEME_CACHE = 'rk-theme';

function isDark(theme: Theme): boolean {
  return theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
}

/** Apply the cached theme synchronously before first render (avoids a flash). */
export function applyCachedTheme(): void {
  const cached = (localStorage.getItem(THEME_CACHE) as Theme | null) ?? 'system';
  document.documentElement.classList.toggle('dark', isDark(cached));
}

/** Keep <html class="dark"> in sync with settings.theme and the OS preference. */
export function useTheme(theme: Theme, loaded: boolean): void {
  useEffect(() => {
    if (!loaded) return;
    localStorage.setItem(THEME_CACHE, theme);
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => document.documentElement.classList.toggle('dark', isDark(theme));
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme, loaded]);
}
