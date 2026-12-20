/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Button, Icon, Segmented, T_BASE, TextInput, Toggle } from '@/components/ui';
import { MAX_SOUND_BYTES, getCustomSound, saveSettings, setCustomSound } from '@/lib/storage';
import { burstAt, forgetCustomSound, playCustom, playDefault, prefersReducedMotion } from '@/lib/feedback';
import { browser } from 'wxt/browser';
import { KEYS } from '@/lib/settings';
import type { CustomSound, ExpandMode, Settings, SoundType, Theme } from '@/lib/types';

const PRESETS = ['/', ';', '//'] as const;

export function SettingsView({ settings, loaded }: { settings: Settings; loaded: boolean }) {
  return (
    <section aria-label="Settings" className="space-y-8">
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight">Settings</h1>
        <p className="mt-1 text-sm text-muted">Changes apply right away in every open tab.</p>
      </div>
      {loaded && (
        <>
          <Group title="Expansion">
            <Row
              title="Expand snippets"
              hint="Turn off to pause RK Snippets on every site. Triggers then stay as plain text."
              control={<Toggle id="set-enabled" checked={settings.enabled} onChange={(v) => saveSettings({ enabled: v })} label="Expand snippets" />}
            />
            <PrefixRow prefix={settings.prefix} />
            <Row
              title="When to expand"
              hint={
                settings.expandMode === 'instant'
                  ? `As soon as you finish typing ${settings.prefix}trigger, no extra key needed.`
                  : `Type ${settings.prefix}trigger, then press one of the keys below.`
              }
              control={
                <Segmented<ExpandMode>
                  label="When to expand"
                  layoutId="mode-seg"
                  value={settings.expandMode}
                  onChange={(v) => saveSettings({ expandMode: v })}
                  options={[
                    { value: 'instant', label: 'As I type' },
                    { value: 'key', label: 'After a key' },
                  ]}
                />
              }
            >
              <AnimatePresence initial={false}>
                {settings.expandMode === 'instant' && (
                  <motion.p
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={T_BASE}
                    className="overflow-hidden text-[13px] text-muted"
                  >
                    <span className="mt-3 block rounded-xl bg-raised px-3 py-2">
                      If one trigger is the start of another (like {settings.prefix}add and {settings.prefix}address), the
                      shorter one waits for a key so the longer one can still be typed.
                    </span>
                  </motion.p>
                )}
              </AnimatePresence>
            </Row>
            <Row
              title="Keys that expand"
              hint={
                settings.expandMode === 'instant'
                  ? 'Used by snippets set to expand after a key.'
                  : 'Press one of these right after a trigger to expand it. If nothing matches, the key works as usual.'
              }
              control={
                <div className="flex gap-1.5" role="group" aria-label="Keys that expand">
                  <KeyChip id="set-space" label="Space" checked={settings.expandOnSpace} onChange={(v) => saveSettings({ expandOnSpace: v })} />
                  <KeyChip id="set-tab" label="Tab" checked={settings.expandOnTab} onChange={(v) => saveSettings({ expandOnTab: v })} />
                  <KeyChip id="set-enter" label="Enter" checked={settings.expandOnEnter} onChange={(v) => saveSettings({ expandOnEnter: v })} />
                </div>
              }
            >
              {settings.expandOnEnter && (
                <p className="mt-2 text-[13px] text-muted">
                  In chat apps Enter sends the message; it only expands when a trigger matches.
                </p>
              )}
            </Row>
            <Row
              title="Keep the space"
              hint={
                settings.addSpace
                  ? `${settings.prefix}email + Space gives “you@example.com ” so you can keep typing.`
                  : `${settings.prefix}email + Space gives exactly “you@example.com”, nothing after it.`
              }
              control={
                <Toggle
                  id="set-addspace"
                  checked={settings.addSpace}
                  disabled={!settings.expandOnSpace}
                  onChange={(v) => saveSettings({ addSpace: v })}
                  label="Keep the space"
                />
              }
            />
          </Group>

          <Group title="Feedback">
            <Row
              title="Confetti"
              hint={
                prefersReducedMotion()
                  ? 'Your system asks for reduced motion, so confetti stays hidden.'
                  : 'A small burst at the caret after each expansion.'
              }
              control={<Toggle id="set-confetti" checked={settings.confetti} onChange={(v) => saveSettings({ confetti: v })} label="Confetti" />}
            />
            <Row
              title="Sound"
              hint="A short sound after each expansion. Use the default one or upload your own below."
              control={<Toggle id="set-sound" checked={settings.sound} onChange={(v) => saveSettings({ sound: v })} label="Sound" />}
            />
            <SoundRow settings={settings} />
          </Group>

          <Group title="Appearance">
            <Row
              title="Theme"
              control={
                <Segmented<Theme>
                  label="Theme"
                  layoutId="theme-seg"
                  value={settings.theme}
                  onChange={(v) => saveSettings({ theme: v })}
                  options={[
                    { value: 'system', label: 'System' },
                    { value: 'light', label: 'Light' },
                    { value: 'dark', label: 'Dark' },
                  ]}
                />
              }
            />
          </Group>

          <Group title="Blocked sites">
            <BlockedSites sites={settings.blockedSites} />
          </Group>
        </>
      )}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-2.5 px-1 text-[14px] font-semibold">{title}</h2>
      <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel shadow-sm">{children}</div>
    </div>
  );
}

function Row({ title, hint, control, children }: { title: string; hint?: ReactNode; control?: ReactNode; children?: ReactNode }) {
  return (
    <div className="px-5 py-4">
      <div className="flex items-center gap-6">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium">{title}</p>
          {hint && <p className="mt-0.5 max-w-prose text-[13px] text-muted">{hint}</p>}
        </div>
        {control}
      </div>
      {children}
    </div>
  );
}

function KeyChip({ id, label, checked, onChange }: { id: string; label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`Expand on ${label}`}
      onClick={() => onChange(!checked)}
      className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-3 font-mono text-[12.5px] outline-none focus-visible:ring-2 focus-visible:ring-fg/20 ${
        checked ? 'border-accent bg-accent text-on-accent' : 'border-line text-muted hover:text-fg'
      }`}
    >
      <motion.span
        initial={false}
        animate={{ width: checked ? 13 : 0, opacity: checked ? 1 : 0 }}
        transition={{ duration: 0.16 }}
        className="inline-flex overflow-hidden"
      >
        <Icon name="check" size={13} />
      </motion.span>
      {label}
    </button>
  );
}

function PrefixRow({ prefix }: { prefix: string }) {
  const isPreset = (PRESETS as readonly string[]).includes(prefix);
  const [mode, setMode] = useState<string>(isPreset ? prefix : 'custom');
  const [custom, setCustom] = useState(isPreset ? '' : prefix);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if ((PRESETS as readonly string[]).includes(prefix)) setMode(prefix);
    else {
      setMode('custom');
      setCustom(prefix);
    }
  }, [prefix]);

  const commitCustom = (v: string) => {
    if (!v) return setError('Enter at least one character.');
    if (/\s/.test(v)) return setError('The prefix can’t contain spaces.');
    if (v.length > 4) return setError('Keep the prefix to 4 characters or fewer.');
    if (/^[\p{L}\p{N}]/u.test(v)) return setError('Start with a symbol so normal words don’t expand.');
    setError(null);
    void saveSettings({ prefix: v });
  };

  return (
    <Row
      title="Prefix"
      hint={
        <>
          The symbol you type before every trigger, like <span className="font-mono text-fg">{prefix}email</span>.
          Changing it updates all your snippets at once.
        </>
      }
      control={
        <Segmented<string>
          label="Prefix"
          layoutId="prefix-seg"
          value={mode}
          onChange={(v) => {
            setMode(v);
            if (v !== 'custom') {
              setError(null);
              void saveSettings({ prefix: v });
            }
          }}
          options={[
            ...PRESETS.map((p) => ({ value: p, label: <span className="font-mono">{p}</span> })),
            { value: 'custom', label: 'Custom' },
          ]}
        />
      }
    >
      <AnimatePresence initial={false}>
        {mode === 'custom' && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={T_BASE}
            className="overflow-hidden"
          >
            <form
              className="flex items-start gap-2 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                commitCustom(custom);
              }}
            >
              <div className="w-32">
                <TextInput
                  id="custom-prefix"
                  value={custom}
                  onChange={(e) => {
                    setCustom(e.target.value);
                    setError(null);
                  }}
                  placeholder="e.g. !!"
                  className="font-mono"
                  invalid={!!error}
                  aria-label="Custom prefix"
                />
              </div>
              <Button type="submit">Use prefix</Button>
              {error && (
                <p className="pt-2 text-[13px] text-danger" role="alert">
                  {error}
                </p>
              )}
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </Row>
  );
}

function useCustomSound(): CustomSound | null {
  const [sound, setSound] = useState<CustomSound | null>(null);
  useEffect(() => {
    void getCustomSound().then(setSound);
    const onChange = (changes: Record<string, { newValue?: unknown }>, area: string) => {
      const c = changes[KEYS.customSound];
      if (area === 'local' && c) {
        setSound((c.newValue as CustomSound | undefined) ?? null);
        forgetCustomSound();
      }
    };
    browser.storage.onChanged.addListener(onChange);
    return () => browser.storage.onChanged.removeListener(onChange);
  }, []);
  return sound;
}

function SoundRow({ settings }: { settings: Settings }) {
  const custom = useCustomSound();
  const [v, setV] = useState(settings.volume);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => setV(settings.volume), [settings.volume]);

  const play = (volume = v) => {
    if (settings.soundType === 'custom' && custom) void playCustom(volume, custom.name + custom.dataUrl.length, async () => custom.dataUrl);
    else void playDefault(volume, browser.runtime.getURL('/sounds/default.mp3'));
  };

  const changeVolume = (n: number) => {
    setV(n);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void saveSettings({ volume: n }), 150);
  };

  const upload = async (file: File) => {
    setError(null);
    if (!file.type.startsWith('audio/')) return setError('Choose an audio file (MP3, WAV, OGG or M4A).');
    if (file.size > MAX_SOUND_BYTES) return setError('Choose a file under 1 MB. Short clips work best.');
    const dataUrl = await new Promise<string>((res, rej) => {
      const r = new FileReader();
      r.onload = () => res(String(r.result));
      r.onerror = () => rej(r.error);
      r.readAsDataURL(file);
    });
    // Make sure the browser can decode it before saving.
    try {
      const ac = new AudioContext();
      const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      await ac.decodeAudioData(bytes.buffer);
      void ac.close();
    } catch {
      return setError('This file couldn’t be played. Try an MP3 or WAV.');
    }
    await setCustomSound({ name: file.name, dataUrl });
    await saveSettings({ soundType: 'custom' });
  };

  return (
    <>
      <Row
        title="Sound effect"
        control={
          <Segmented<SoundType>
            label="Sound effect"
            layoutId="sound-seg"
            value={settings.soundType}
            onChange={(t) => {
              if (t === 'custom' && !custom) fileRef.current?.click();
              else void saveSettings({ soundType: t });
            }}
            options={[
              { value: 'pop', label: 'Default' },
              { value: 'custom', label: 'Your sound' },
            ]}
          />
        }
      >
        <input
          ref={fileRef}
          id="sound-file"
          type="file"
          accept="audio/*"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = '';
          }}
        />
        <AnimatePresence initial={false}>
          {(settings.soundType === 'custom' || custom) && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={T_BASE}
              className="overflow-hidden"
            >
              <div className="mt-3 flex items-center gap-3 rounded-xl bg-raised px-3 py-2.5">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-panel text-muted">
                  <Icon name="music" size={15} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px]" data-testid="sound-name">
                  {custom ? custom.name : 'No file yet'}
                </span>
                <Button size="sm" onClick={() => fileRef.current?.click()}>
                  <Icon name="upload" size={14} />
                  {custom ? 'Replace' : 'Upload'}
                </Button>
                {custom && (
                  <Button
                    size="sm"
                    variant="quiet"
                    onClick={async () => {
                      setError(null);
                      await setCustomSound(null);
                      await saveSettings({ soundType: 'pop' });
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {error && (
          <p className="mt-2 text-[13px] text-danger" role="alert">
            {error}
          </p>
        )}
        <p className="mt-2 text-[12px] text-muted">MP3, WAV, OGG or M4A, up to 1 MB. Only the first 3 seconds play.</p>
      </Row>
      <Row
        title="Volume"
        control={
          <div className="flex items-center gap-3">
            <input
              id="set-volume"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={v}
              disabled={!settings.sound}
              onChange={(e) => changeVolume(Number(e.target.value))}
              onPointerUp={() => settings.sound && play()}
              aria-label="Volume"
              className="w-36 accent-(--rk-fg) disabled:opacity-40"
            />
            <span className="w-9 text-right text-xs text-muted tabular-nums">{Math.round(v * 100)}%</span>
            <Button
              size="sm"
              onClick={(e) => {
                const r = e.currentTarget.getBoundingClientRect();
                if (settings.sound) play();
                if (settings.confetti) burstAt(r.left + r.width / 2, r.top);
              }}
            >
              <Icon name="play" size={13} />
              Preview
            </Button>
          </div>
        }
      />
    </>
  );
}

function normalizeHost(input: string): string | null {
  let s = input.trim().toLowerCase();
  if (!s) return null;
  try {
    if (s.includes('://')) s = new URL(s).hostname;
  } catch {
    return null;
  }
  s = s.replace(/\/.*$/, '').replace(/:\d+$/, '').replace(/^www\./, '');
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(s) ? s : null;
}

function BlockedSites({ sites }: { sites: string[] }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    const host = normalizeHost(value);
    if (!host) return setError('Enter a site like example.com or paste its address.');
    if (sites.includes(host)) return setError(`${host} is already blocked.`);
    void saveSettings({ blockedSites: [...sites, host] });
    setValue('');
    setError(null);
  };

  return (
    <div className="px-5 py-4">
      <p className="mb-3 max-w-prose text-[13px] text-muted">
        Snippets won’t expand on these sites (or their subdomains). Useful for sites where “/” starts commands you use a
        lot, like code editors or games.
      </p>
      <form onSubmit={add} className="flex gap-2">
        <TextInput
          id="blocked-input"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          placeholder="example.com"
          invalid={!!error}
          aria-label="Site to block"
          className="max-w-xs"
        />
        <Button type="submit">Block site</Button>
      </form>
      {error && (
        <p className="mt-2 text-[13px] text-danger" role="alert">
          {error}
        </p>
      )}
      <ul className="mt-3 flex flex-wrap gap-1.5" data-testid="blocked-list">
        <AnimatePresence initial={false}>
          {sites.map((s) => (
            <motion.li
              key={s}
              layout
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={T_BASE}
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-raised py-1 pr-1 pl-2.5 text-[13px]"
            >
              {s}
              <button
                type="button"
                onClick={() => saveSettings({ blockedSites: sites.filter((x) => x !== s) })}
                aria-label={`Unblock ${s}`}
                className="rounded-md p-0.5 text-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-fg/20"
              >
                <Icon name="x" size={13} />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </div>
  );
}
