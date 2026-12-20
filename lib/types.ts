/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
export interface Snippet {
  id: string;
  /** Trigger WITHOUT the prefix, e.g. "addr". The content script matches prefix + trigger. */
  trigger: string;
  content: string;
  categoryId: string | null;
  createdAt: number;
  updatedAt: number;
  useCount: number;
  lastUsedAt: number | null;
  /** Per-snippet override of settings.expandMode. Missing = use the global setting. */
  mode?: ExpandMode;
}

/** "instant": expands as soon as the trigger is typed. "key": waits for Space/Tab/Enter. */
export type ExpandMode = 'instant' | 'key';
export type SoundType = 'pop' | 'custom';

export interface CustomSound {
  name: string;
  /** data: URL (base64) of the uploaded audio file. */
  dataUrl: string;
}

export interface Category {
  id: string;
  name: string;
  color: string;
}

export type Theme = 'system' | 'light' | 'dark';

export interface Settings {
  enabled: boolean;
  /** Typed before every trigger, e.g. "/" -> "/addr". */
  prefix: string;
  /** Default for snippets without their own mode. */
  expandMode: ExpandMode;
  /** When expanding with Space, keep that space after the text. */
  addSpace: boolean;
  expandOnSpace: boolean;
  expandOnTab: boolean;
  expandOnEnter: boolean;
  /** Confetti burst at the caret after an expansion. */
  confetti: boolean;
  /** Short "pop" sound after an expansion. */
  sound: boolean;
  /** Built-in pop or the user's uploaded sound (stored under the "customSound" key). */
  soundType: SoundType;
  /** 0..1 */
  volume: number;
  theme: Theme;
  /** Hostnames; a blocked host also blocks its subdomains. */
  blockedSites: string[];
}

/** Shape of chrome.storage.local. */
export interface StoreShape {
  version: number;
  snippets: Snippet[];
  categories: Category[];
  settings: Settings;
}

/** Messages sent to the background service worker. */
export type BgMessage = { type: 'snippet-used'; id: string };
