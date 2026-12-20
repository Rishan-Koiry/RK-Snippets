/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
// Settings defaults + normalization. Kept dependency-free: imported by the content script.
import type { Settings } from './types';

export const KEYS = {
  version: 'version',
  snippets: 'snippets',
  categories: 'categories',
  settings: 'settings',
  customSound: 'customSound',
} as const;

export const DEFAULT_PREFIX = '/';

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  prefix: DEFAULT_PREFIX,
  expandMode: 'key',
  addSpace: true,
  expandOnSpace: true,
  expandOnTab: true,
  expandOnEnter: false,
  confetti: true,
  sound: true,
  soundType: 'pop',
  volume: 0.3,
  theme: 'system',
  blockedSites: [],
};

/** Fill in missing/invalid fields with defaults (robust against partial or old data). */
export function normalizeSettings(raw: unknown): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>;
  const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
  const d = DEFAULT_SETTINGS;
  return {
    enabled: bool(s.enabled, d.enabled),
    prefix: typeof s.prefix === 'string' && s.prefix.length > 0 && !/\s/.test(s.prefix) ? s.prefix : d.prefix,
    expandMode: s.expandMode === 'instant' || s.expandMode === 'key' ? s.expandMode : d.expandMode,
    addSpace: bool(s.addSpace, d.addSpace),
    expandOnSpace: bool(s.expandOnSpace, d.expandOnSpace),
    expandOnTab: bool(s.expandOnTab, d.expandOnTab),
    expandOnEnter: bool(s.expandOnEnter, d.expandOnEnter),
    confetti: bool(s.confetti, d.confetti),
    sound: bool(s.sound, d.sound),
    soundType: s.soundType === 'custom' ? 'custom' : 'pop',
    volume: typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1 ? s.volume : d.volume,
    theme: s.theme === 'light' || s.theme === 'dark' || s.theme === 'system' ? s.theme : d.theme,
    blockedSites: Array.isArray(s.blockedSites) ? s.blockedSites.filter((x) => typeof x === 'string') : [],
  };
}
