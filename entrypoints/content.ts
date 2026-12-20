/*!
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { browser } from 'wxt/browser';
import { KEYS, DEFAULT_SETTINGS, normalizeSettings } from '@/lib/settings';
import { buildTriggerMap, findMatch } from '@/lib/matcher';
import { caretPoint, expand, readBeforeCaret, resolveTarget, revert, type Expansion, type Target } from '@/lib/insert';
import { burstAt, forgetCustomSound, playCustom, playDefault } from '@/lib/feedback';
import type { BgMessage, CustomSound, Settings, Snippet } from '@/lib/types';

/** Hostname of the top-level page (iframes inherit the top page's block status). */
function topHostname(): string {
  const anc = location.ancestorOrigins;
  try {
    const top = anc?.[anc.length - 1];
    if (top) return new URL(top).hostname;
  } catch {
    /* ignore */
  }
  return location.hostname;
}

/** Google Docs/Sheets/Slides render to canvas; expansion can't work there. Forms are fine. */
function isGoogleDocsEditor(): boolean {
  if (topHostname() !== 'docs.google.com') return false;
  try {
    return !window.top!.location.pathname.startsWith('/forms');
  } catch {
    return true; // cross-origin frame inside Docs
  }
}

function isHostBlocked(host: string, blocked: string[]): boolean {
  return blocked.some((b) => {
    const d = b.trim().toLowerCase();
    return d !== '' && (host === d || host.endsWith('.' + d));
  });
}

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'AltGraph']);

export default defineContentScript({
  matches: ['<all_urls>'],
  allFrames: true,
  matchAboutBlank: true,
  runAt: 'document_start',

  main(ctx) {
    if (isGoogleDocsEditor()) return;

    const host = topHostname().toLowerCase();
    let settings: Settings = DEFAULT_SETTINGS;
    let snippets: Snippet[] = [];
    let triggers = new Map<string, Snippet>(); // every snippet, matched on Space/Tab/Enter
    let instant = new Map<string, Snippet>(); // "as I type" snippets
    let instantLastChars = new Set<string>(); // last char of each instant trigger: the only keys we look at
    let active = false; // enabled && not blocked && loaded

    // Last expansion, for Backspace-to-revert. Cleared by any other interaction.
    let last: Expansion | null = null;
    // While an async (rich editor) insertion is in flight, typed chars are buffered.
    let busy = false;
    let buffer = '';

    const rebuild = () => {
      triggers = buildTriggerMap(snippets, settings.prefix);
      instant = new Map();
      instantLastChars = new Set();
      const all = [...triggers.keys()];
      for (const [typed, s] of triggers) {
        if ((s.mode ?? settings.expandMode) !== 'instant') continue;
        // If a longer trigger starts with this one (/add vs /address), wait for a key instead.
        if (all.some((t) => t.length > typed.length && t.startsWith(typed))) continue;
        instant.set(typed, s);
        instantLastChars.add(typed.charAt(typed.length - 1));
      }
      active = settings.enabled && !isHostBlocked(host, settings.blockedSites);
    };

    browser.storage.local
      .get([KEYS.snippets, KEYS.settings])
      .then((r) => {
        snippets = (r[KEYS.snippets] as Snippet[] | undefined) ?? [];
        settings = normalizeSettings(r[KEYS.settings]);
        rebuild();
      })
      .catch(() => {});

    browser.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || ctx.isInvalid) return;
      const sn = changes[KEYS.snippets];
      const st = changes[KEYS.settings];
      if (sn) snippets = (sn.newValue as Snippet[] | undefined) ?? [];
      if (st) settings = normalizeSettings(st.newValue);
      if (sn || st) rebuild();
      if (changes[KEYS.customSound]) forgetCustomSound();
    });

    const reportUsage = (id: string) => {
      try {
        if (!browser.runtime?.id) return;
        browser.runtime.sendMessage({ type: 'snippet-used', id } satisfies BgMessage).catch(() => {});
      } catch {
        /* extension context invalidated */
      }
    };

    const loadCustomSound = async () => {
      const r = await browser.storage.local.get(KEYS.customSound);
      return (r[KEYS.customSound] as CustomSound | undefined)?.dataUrl ?? null;
    };

    /** Runs after the text is in place: usage count + confetti/sound on the next frame. */
    const succeeded = (target: Target, id: string) => {
      reportUsage(id);
      if (!settings.confetti && !settings.sound) return;
      requestAnimationFrame(() => {
        try {
          if (settings.sound) {
            if (settings.soundType === 'custom') void playCustom(settings.volume, 'custom', loadCustomSound);
            else void playDefault(settings.volume, browser.runtime.getURL('/sounds/default.mp3'));
          }
          if (settings.confetti) {
            const p = caretPoint(target);
            burstAt(p.x, p.y, target.el.ownerDocument);
          }
        } catch {
          /* feedback is best-effort */
        }
      });
    };

    /** Replace `typed` before the caret with the snippet (+ suffix). */
    const run = (target: Target, snippet: Snippet, typed: string, suffix: string) => {
      const inserted = snippet.content + suffix;
      const result = expand(
        target,
        typed,
        inserted,
        () => {
          const b = buffer;
          buffer = '';
          return b;
        },
        suffix,
      );
      if (result instanceof Promise) {
        busy = true;
        buffer = '';
        result
          .then((rec) => {
            if (!rec) return;
            succeeded(target, snippet.id);
            // Only revertible if nothing else was typed in the meantime.
            if (rec.inserted === inserted) last = rec;
          })
          .catch(() => {})
          .finally(() => {
            busy = false;
            buffer = '';
          });
      } else if (result) {
        last = result;
        succeeded(target, snippet.id);
      }
    };

    /** "As I type": runs right after a key that can complete an instant trigger was inserted. */
    let pending: { node: EventTarget | null; timer: ReturnType<typeof setTimeout> } | null = null;
    const checkInstant = () => {
      if (!pending) return;
      const { node, timer } = pending;
      pending = null;
      clearTimeout(timer);
      if (busy || !active || ctx.isInvalid) return;
      const target = resolveTarget(node);
      if (!target) return;
      const text = readBeforeCaret(target);
      if (!text) return;
      const match = findMatch(text, settings.prefix, instant);
      if (match) run(target, match.snippet, match.typed, '');
    };

    const swallow = (e: Event) => {
      e.preventDefault();
      e.stopImmediatePropagation();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      // Ignore synthetic events (incl. our own), and stay inert if this copy of the
      // script was orphaned by an extension update (a fresh copy takes over).
      if (!e.isTrusted || ctx.isInvalid) return;

      // The previous key's instant check hasn't run yet (very fast typing): run it now, while
      // the text still ends with the trigger. Anything it starts buffers this key below.
      if (pending) checkInstant();

      if (busy) {
        if (MODIFIER_KEYS.has(e.key)) return;
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) buffer += e.key;
        swallow(e);
        return;
      }

      if (e.isComposing || e.keyCode === 229) {
        last = null;
        return;
      }

      const noMods = !e.ctrlKey && !e.metaKey && !e.altKey;

      if (last && !MODIFIER_KEYS.has(e.key)) {
        const rec = last;
        last = null;
        if (e.key === 'Backspace' && noMods && !e.shiftKey && revert(rec)) {
          swallow(e);
          return;
        }
      }

      if (!active || triggers.size === 0 || !noMods) return;

      // Ordinary keys: nothing to do, unless this char can complete an "as I type" trigger.
      if (e.key.length === 1 && e.key !== ' ') {
        if (instantLastChars.has(e.key)) {
          // After the browser/editor has inserted the char.
          pending = { node: e.composedPath()[0] ?? null, timer: setTimeout(checkInstant, 0) };
        }
        return;
      }

      let suffix: string;
      if (e.key === ' ' && settings.expandOnSpace) suffix = settings.addSpace ? ' ' : '';
      else if (e.key === 'Tab' && settings.expandOnTab && !e.shiftKey) suffix = '';
      else if (e.key === 'Enter' && settings.expandOnEnter && !e.shiftKey) suffix = '';
      else return;

      const target = resolveTarget(e.composedPath()[0] ?? null);
      if (!target) return;
      const text = readBeforeCaret(target);
      if (!text) return;
      const match = findMatch(text, settings.prefix, triggers);
      if (!match) return;

      // A match: only now do we take over the key.
      swallow(e);
      run(target, match.snippet, match.typed, suffix);
    };

    const clearLast = () => {
      if (!busy) last = null;
    };

    // Re-adding the same function is a no-op, so attach() is idempotent.
    const attach = () => {
      if (ctx.isInvalid) return;
      ctx.addEventListener(window, 'keydown', onKeyDown, { capture: true });
      for (const type of ['mousedown', 'pointerdown', 'focusin', 'focusout', 'blur'] as const) {
        ctx.addEventListener(window, type, clearLast, { capture: true });
      }
    };
    attach();

    // document.open() (used by iframe-based editors like TinyMCE to build about:blank
    // frames) erases every listener on the window. Detect it via the root element
    // being replaced and re-attach. Only observes direct children of `document`.
    const mo = new MutationObserver(attach);
    mo.observe(document, { childList: true });
    ctx.onInvalidated(() => mo.disconnect());
  },
});
