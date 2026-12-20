/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import type { ReactNode } from 'react';
import logo from '@/assets/logo-96.png';
import { Icon } from '@/components/ui';

// Mirrors https://rishankoiry.vercel.app — keep in sync.
const PORTFOLIO = 'https://rishankoiry.vercel.app';
const EMAIL = 'koiryrishan1@gmail.com';
const LINKS = [
  { label: 'GitHub', href: 'https://github.com/Rishan-Koiry' },
  { label: 'Facebook', href: 'https://www.facebook.com/rishan.koiry/' },
  { label: 'YouTube', href: 'https://www.youtube.com/@Rishankoiry' },
  { label: 'WhatsApp', href: 'https://wa.me/8801932916688' },
];

export function DeveloperView({ onToast }: { onToast: (m: string) => void }) {
  return (
    <section aria-label="Developer" className="space-y-6">
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Developer</h1>
        <p className="mt-1 text-sm text-muted">Who made RK Snippets, and how to get in touch.</p>
      </div>

      <div className="max-w-2xl overflow-hidden rounded-2xl border border-line bg-panel shadow-sm" data-testid="developer-card">
        <div className="flex gap-4 p-5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-raised">
            <img src={logo} alt="" className="h-7 w-7" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-semibold tracking-tight">Rishan Koiry</h2>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line px-2 py-px text-[11.5px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22c55e]" />
                Open to freelance
              </span>
            </div>
            <p className="text-[13px] text-muted">Full-stack developer, Dhaka, Bangladesh</p>
            <p className="mt-2 text-sm leading-relaxed">
              A self-taught full-stack developer. I build web apps with JavaScript, React, Python and Django. Projects,
              contact details and more are on my portfolio.
            </p>
          </div>
        </div>

        <div className="space-y-3 border-t border-line px-5 py-4">
          <div className="flex flex-wrap gap-2">
            <Ext href={PORTFOLIO} primary id="portfolio-link">
              rishankoiry.vercel.app
            </Ext>
            {LINKS.map((l) => (
              <Ext key={l.label} href={l.href}>
                {l.label}
              </Ext>
            ))}
          </div>
          <div className="flex items-center gap-2 text-[13px]">
            <Icon name="mail" size={14} className="text-muted" />
            <a href={`mailto:${EMAIL}`} className="hover:underline" id="dev-email">
              {EMAIL}
            </a>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(EMAIL);
                onToast('Email copied');
              }}
              className="rounded-md px-1.5 py-0.5 text-muted outline-none hover:bg-raised hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/20"
            >
              Copy
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Ext({ href, children, primary, id }: { href: string; children: ReactNode; primary?: boolean; id?: string }) {
  return (
    <a
      id={id}
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-fg/20 ${
        primary ? 'bg-accent font-medium text-on-accent hover:bg-accent-strong' : 'border border-line hover:bg-raised'
      }`}
    >
      {children}
      <Icon name="external" size={12} />
    </a>
  );
}
