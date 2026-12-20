/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { defineConfig } from 'wxt';
import tailwindcss from '@tailwindcss/vite';
import type { Plugin } from 'vite';

// Stamped on top of every built JS file, after minification (which strips source comments).
const NOTICE =
  '/*! RK Snippets. Made by Rishan Koiry. (c) 2026 Rishan Koiry, all rights reserved. github.com/Rishan-Koiry/RK-Snippets */\n';
function copyrightNotice(): Plugin {
  return {
    name: 'rk-copyright-notice',
    enforce: 'post',
    generateBundle(_, bundle) {
      for (const file of Object.values(bundle)) {
        if (file.type === 'chunk' && !file.code.startsWith(NOTICE)) file.code = NOTICE + file.code;
      }
    },
  };
}

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'RK Snippets',
    description: 'Type a short trigger like /addr and it expands into your full text, anywhere. Made by Rishan Koiry.',
    homepage_url: 'https://github.com/Rishan-Koiry/RK-Snippets',
    permissions: ['storage', 'unlimitedStorage', 'scripting'],
    // Already implied by the <all_urls> content script (same install warning); needed so
    // scripting.executeScript can refresh content scripts in open tabs after an update.
    host_permissions: ['<all_urls>'],
    // The default expansion sound, loaded by the content script on any page.
    web_accessible_resources: [{ resources: ['sounds/*.mp3'], matches: ['<all_urls>'] }],
    icons: {
      16: 'icon/16.png',
      32: 'icon/32.png',
      48: 'icon/48.png',
      128: 'icon/128.png',
    },
    action: {
      default_title: 'RK Snippets',
    },
  },
  // The license travels inside every built copy of the extension.
  hooks: {
    'build:publicAssets': (wxt, files) => {
      files.push({ absoluteSrc: `${wxt.config.root}/LICENSE`, relativeDest: 'LICENSE.txt' });
    },
  },
  // `npm run zip` -> .output/RK-Snippets.zip (a stable name, so the "latest release" link never changes).
  zip: { artifactTemplate: 'RK-Snippets.zip' },
  vite: () => ({
    plugins: [tailwindcss(), copyrightNotice()],
  }),
});
