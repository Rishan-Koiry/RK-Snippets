/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
/**
 * Expansion feedback: a tiny confetti "party popper" burst at the caret and a soft
 * "pop" sound. No libraries, no assets. Everything is created on demand and removed
 * after the animation, so nothing lingers in the page.
 */

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ec4899', '#8b5cf6', '#06b6d4', '#ef4444'];
const PARTICLES = 28;
const DURATION = 1350;

export const FX_TAG = 'rk-snippets-fx';

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Fixed, click-through overlay in its own shadow root so site CSS can't touch it. */
function createOverlay(doc: Document): { host: HTMLElement; root: ShadowRoot } {
  const host = doc.createElement(FX_TAG);
  host.style.cssText =
    'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647;contain:layout style;display:block;';
  const root = host.attachShadow({ mode: 'open' });
  (doc.body ?? doc.documentElement).appendChild(host);
  return { host, root };
}

/** Confetti burst from viewport point (x, y). */
export function burstAt(x: number, y: number, doc: Document = document): void {
  if (prefersReducedMotion()) return;
  const { host, root } = createOverlay(doc);
  host.dataset.x = String(Math.round(x));
  host.dataset.y = String(Math.round(y));

  const frag = doc.createDocumentFragment();
  for (let i = 0; i < PARTICLES; i++) {
    const p = doc.createElement('i');
    const w = 4 + Math.random() * 3.5;
    const round = Math.random() < 0.35;
    p.style.cssText =
      `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${round ? w : w * 1.7}px;` +
      `margin:${-w / 2}px 0 0 ${-w / 2}px;background:${COLORS[i % COLORS.length]};` +
      `border-radius:${round ? '50%' : '1.5px'};will-change:transform,opacity;`;
    // Upward cone (like a party popper), -155deg..-25deg.
    const angle = ((-155 + Math.random() * 130) * Math.PI) / 180;
    const dist = 34 + Math.random() * 52;
    const dx = Math.cos(angle) * dist;
    const dy = Math.sin(angle) * dist;
    const drift = (Math.random() - 0.5) * 18;
    const fall = 46 + Math.random() * 30;
    const spin = (Math.random() - 0.5) * 540;
    const t = DURATION * (0.85 + Math.random() * 0.3);
    // Fast pop out, then a slow, floaty fall while fading.
    p.animate(
      [
        { transform: 'translate(0,0) rotate(0deg) scale(.5)', opacity: 1 },
        { transform: `translate(${dx}px,${dy}px) rotate(${spin * 0.4}deg) scale(1)`, opacity: 1, offset: 0.3, easing: 'cubic-bezier(.3,.6,.4,1)' },
        { transform: `translate(${dx + drift}px,${dy + fall * 0.45}px) rotate(${spin * 0.75}deg) scale(.95)`, opacity: 0.9, offset: 0.7 },
        { transform: `translate(${dx + drift * 1.6}px,${dy + fall}px) rotate(${spin}deg) scale(.85)`, opacity: 0 },
      ],
      { duration: t, easing: 'cubic-bezier(.12,.75,.3,1)', fill: 'forwards' },
    );
    frag.appendChild(p);
  }
  root.appendChild(frag);
  setTimeout(() => host.remove(), DURATION * 1.2);
}

// ---------------------------------------------------------------------------
// Sound
// ---------------------------------------------------------------------------

let ctx: AudioContext | null = null;

function audio(): AudioContext {
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/**
 * Fallback only (used if the bundled sound can't be loaded or decoded).
 * "Pop + ting": a round, bubbly pop followed by a soft, short chime, so it feels like a little
 * celebration without being loud or sharp. Everything goes through a gentle low-pass filter.
 * Oscillators only (no buffers); the AudioContext is created lazily on the first expansion.
 */
export function playSynth(volume: number): void {
  if (volume <= 0) return;
  try {
    const ac = audio();
    const t = ac.currentTime + 0.005;
    const v = Math.min(1, volume);

    const master = ac.createGain();
    master.gain.value = v;
    const soften = ac.createBiquadFilter();
    soften.type = 'lowpass';
    soften.frequency.value = 5200;
    soften.Q.value = 0.4;
    master.connect(soften).connect(ac.destination);

    const tone = (type: OscillatorType, f0: number, f1: number, start: number, peak: number, attack: number, decay: number) => {
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, start);
      if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, start + Math.min(decay, 0.08));
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(peak, start + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, start + attack + decay);
      o.connect(g).connect(master);
      o.start(start);
      o.stop(start + attack + decay + 0.02);
    };

    // 1. The pop: a rounded body with a quick downward pitch bend, plus a tiny bright "tick" on top.
    tone('sine', 520, 180, t, 0.42, 0.004, 0.12);
    tone('triangle', 1900, 900, t, 0.05, 0.002, 0.025);
    // 2. The ting: two soft bell partials, starting just after the pop.
    tone('sine', 1318.5, 1318.5, t + 0.045, 0.11, 0.006, 0.3); // E6
    tone('sine', 1975.5, 1975.5, t + 0.045, 0.035, 0.006, 0.2); // B6 (adds sparkle)
  } catch {
    /* audio unavailable (sandboxed frame, policy) — ignore */
  }
}

// Sound files (the bundled default and the user's upload): decoded once, replayed from cache.
const buffers = new Map<string, AudioBuffer>();
const MAX_SECONDS = 3;

function dataUrlBytes(dataUrl: string): ArrayBuffer {
  // Decoded by hand instead of fetch(), so a page's CSP can never block it.
  const bin = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/** Plays a decoded file. `load` is only called the first time for a given key. */
async function playBuffer(volume: number, key: string, load: () => Promise<ArrayBuffer | null>): Promise<boolean> {
  if (volume <= 0) return true;
  try {
    const ac = audio();
    let buf = buffers.get(key);
    if (!buf) {
      const bytes = await load();
      if (!bytes) return false;
      buf = await ac.decodeAudioData(bytes);
      buffers.set(key, buf);
    }
    const src = ac.createBufferSource();
    const gain = ac.createGain();
    src.buffer = buf;
    gain.gain.value = Math.min(1, volume);
    src.connect(gain).connect(ac.destination);
    src.start();
    src.stop(ac.currentTime + Math.min(buf.duration, MAX_SECONDS));
    return true;
  } catch {
    return false;
  }
}

/**
 * The default expansion sound: the bundled file at `url` (public/sounds/default.mp3).
 * Falls back to the synthesized pop if it can't be loaded or decoded.
 */
export async function playDefault(volume: number, url: string): Promise<void> {
  const ok = await playBuffer(volume, 'default', async () => {
    const r = await fetch(url);
    return r.ok ? r.arrayBuffer() : null;
  });
  if (!ok) playSynth(volume);
}

/**
 * Play the user's uploaded sound. `load` supplies its data URL (only when not cached);
 * `key` identifies the current upload. Plays at most 3 seconds.
 */
export async function playCustom(volume: number, key: string, load: () => Promise<string | null>): Promise<void> {
  await playBuffer(volume, `custom:${key}`, async () => {
    const url = await load();
    return url ? dataUrlBytes(url) : null;
  });
}

export function forgetCustomSound(): void {
  for (const k of [...buffers.keys()]) if (k.startsWith('custom:')) buffers.delete(k);
}

// ---------------------------------------------------------------------------
// Caret position
// ---------------------------------------------------------------------------

const MIRROR_PROPS = [
  'boxSizing', 'width', 'height', 'overflowX', 'overflowY',
  'borderTopWidth', 'borderRightWidth', 'borderBottomWidth', 'borderLeftWidth', 'borderStyle',
  'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft',
  'fontStyle', 'fontVariant', 'fontWeight', 'fontStretch', 'fontSize', 'lineHeight', 'fontFamily',
  'textAlign', 'textTransform', 'textIndent', 'letterSpacing', 'wordSpacing', 'tabSize', 'direction',
] as const;

/** Viewport coordinates of the caret at `pos` in an input/textarea (mirror-div technique). */
export function fieldCaretPoint(el: HTMLInputElement | HTMLTextAreaElement, pos: number): { x: number; y: number } {
  const rect = el.getBoundingClientRect();
  const doc = el.ownerDocument;
  const cs = getComputedStyle(el);
  const isInput = el.tagName === 'INPUT';
  const div = doc.createElement('div');
  const st = div.style as unknown as Record<string, string>;
  for (const p of MIRROR_PROPS) st[p] = cs[p];
  div.style.position = 'fixed';
  div.style.top = '0';
  div.style.left = '-99999px';
  div.style.visibility = 'hidden';
  div.style.whiteSpace = isInput ? 'pre' : 'pre-wrap';
  div.style.overflowWrap = 'break-word';
  if (isInput) div.style.height = 'auto';
  div.textContent = el.value.slice(0, pos);
  const span = doc.createElement('span');
  span.textContent = el.value.slice(pos) || '.';
  div.appendChild(span);

  // Measure inside a throwaway shadow root so the page's DOM/observers never see it.
  const holder = doc.createElement(FX_TAG);
  holder.style.cssText = 'all:initial;position:fixed;visibility:hidden;pointer-events:none;';
  holder.attachShadow({ mode: 'open' }).appendChild(div);
  (doc.body ?? doc.documentElement).appendChild(holder);
  const lineH = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.2 || 16;
  const left = span.offsetLeft - el.scrollLeft;
  const top = span.offsetTop - el.scrollTop;
  holder.remove();

  const x = Math.min(Math.max(rect.left + left, rect.left), rect.right);
  const y = Math.min(Math.max(rect.top + top + lineH / 2, rect.top), rect.bottom);
  return { x, y };
}

/** Viewport coordinates of a collapsed selection in contenteditable, or null. */
export function rangeCaretPoint(sel: Selection | null): { x: number; y: number } | null {
  if (!sel || sel.rangeCount === 0) return null;
  const r = sel.getRangeAt(0);
  const rects = r.getClientRects();
  const rect = rects.length ? rects[rects.length - 1]! : r.getBoundingClientRect();
  if (!rect || (rect.width === 0 && rect.height === 0 && rect.x === 0 && rect.y === 0)) return null;
  return { x: rect.right, y: rect.top + rect.height / 2 };
}
