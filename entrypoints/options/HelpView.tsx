/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import type { ReactNode } from 'react';
import { browser } from 'wxt/browser';
import { Icon, KeyCap } from '@/components/ui';
import type { Settings } from '@/lib/types';

export function HelpView({ settings }: { settings: Settings }) {
  const version = browser.runtime.getManifest().version;
  const p = settings.prefix;

  return (
    <section aria-label="Help" className="space-y-8">
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Help</h1>
        <p className="mt-1 text-sm text-muted">How RK Snippets works, a few handy tips, and what happens to your data.</p>
      </div>

      {/* How to use */}
      <Block title="How to use it">
        <ol className="grid gap-3 sm:grid-cols-2">
          <Step n={1} title="Create a snippet">
            In <b className="font-medium text-fg">Snippets</b>, click <b className="font-medium text-fg">New snippet</b>. Give it a
            short trigger like <KeyCap prefix={p} trigger="email" size="sm" /> and the text it should turn into.
          </Step>
          <Step n={2} title="Type the trigger anywhere">
            In any text box on any website (Gmail, WhatsApp, Slack, Notion, LinkedIn…), type {p} and the trigger.
          </Step>
          <Step n={3} title="It expands">
            Press <Key>Space</Key> or <Key>Tab</Key> and the trigger is replaced with your text. With “As I type” on, it
            happens without pressing anything.
          </Step>
          <Step n={4} title="Changed your mind?">
            Press <Key>Backspace</Key> right after an expansion to get your trigger back, or <Key>Ctrl</Key>+<Key>Z</Key> to
            undo.
          </Step>
        </ol>
      </Block>

      {/* Tips */}
      <Block title="Good to know">
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">
          <Tip icon="bolt" title="Quick on/off">
            Click the RK icon in Chrome’s toolbar to search, add or edit snippets, and to pause expansion with the switch.
          </Tip>
          <Tip icon="keyboard" title="It won’t fire by accident">
            Triggers only expand at the start of a word, so links like <code className="font-mono text-fg">site.com{p}email</code>{' '}
            stay untouched.
          </Tip>
          <Tip icon="list" title="Same text, different apps">
            Multi-line snippets keep their line breaks in email, chat and document editors.
          </Tip>
          <Tip icon="x" title="Where it stays quiet">
            Password fields, sites you block in Settings, and Google Docs/Sheets/Slides (they don’t use normal text boxes).
          </Tip>
          <Tip icon="transfer" title="Keep a backup">
            Use Import &amp; export to download a backup file, or to move your snippets to another computer.
          </Tip>
        </ul>
      </Block>

      {/* Privacy */}
      <Block title="Your privacy">
        <div className="rounded-2xl border border-line bg-panel p-5 text-sm shadow-sm">
          <ul className="space-y-2 text-muted">
            <li className="flex gap-2.5">
              <Icon name="check" size={16} className="mt-0.5 text-fg" />
              Your snippets and settings are saved only in this browser, on this computer.
            </li>
            <li className="flex gap-2.5">
              <Icon name="check" size={16} className="mt-0.5 text-fg" />
              Nothing is sent to a server. There’s no account and no tracking.
            </li>
            <li className="flex gap-2.5">
              <Icon name="check" size={16} className="mt-0.5 text-fg" />
              What you type is never saved or recorded. The extension only looks for your triggers.
            </li>
          </ul>
        </div>
      </Block>

      <p className="pb-4 text-center text-xs text-muted">
        RK Snippets, version {version}. Made by Rishan Koiry: see Developer for contact details.
      </p>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2.5 px-1 text-[14px] font-semibold">{title}</h2>
      {children}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="rounded-2xl border border-line bg-panel p-4 shadow-sm">
      <div className="flex items-center gap-2.5">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-raised text-xs font-medium tabular-nums">{n}</span>
        <span className="text-sm font-medium">{title}</span>
      </div>
      <p className="mt-2 text-[13px] leading-relaxed text-muted">{children}</p>
    </li>
  );
}

function Tip({ icon, title, children }: { icon: 'bolt' | 'keyboard' | 'list' | 'x' | 'transfer'; title: string; children: ReactNode }) {
  return (
    <li className="flex gap-3.5 px-5 py-4">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised text-muted">
        <Icon name={icon} size={15} />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium">{title}</p>
        <p className="mt-0.5 text-[13px] text-muted">{children}</p>
      </div>
    </li>
  );
}

function Key({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-md border border-line bg-raised px-1.5 py-px font-mono text-[11.5px] text-fg">{children}</kbd>
  );
}
