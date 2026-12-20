/*!
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { browser } from 'wxt/browser';
import { initializeStore, migrate, recordUsage } from '@/lib/storage';
import type { BgMessage } from '@/lib/types';

/**
 * After an install/update, tabs that were already open still run the previous
 * (now disconnected) content script, so new snippets wouldn't work there until a
 * refresh. Inject the current script into them; it takes over from the old one.
 */
async function injectIntoOpenTabs() {
  const tabs = await browser.tabs.query({});
  await Promise.all(
    tabs.map((tab) => {
      if (!tab.id || !/^(https?|file):/.test(tab.url ?? '')) return undefined;
      return browser.scripting
        .executeScript({ target: { tabId: tab.id, allFrames: true }, files: ['/content-scripts/content.js'], injectImmediately: true })
        .catch(() => {}); // restricted pages (Web Store, chrome://, PDF viewer…)
    }),
  );
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(async ({ reason }) => {
    if (reason === 'install') await initializeStore();
    else await migrate();
    if (reason === 'install' || reason === 'update') await injectIntoOpenTabs();
  });

  // Also migrate whenever the service worker starts (no-op when already current or empty).
  void migrate();

  browser.runtime.onMessage.addListener((msg: unknown) => {
    const m = msg as BgMessage;
    if (m?.type === 'snippet-used' && typeof m.id === 'string') {
      void recordUsage(m.id);
    }
  });
});
