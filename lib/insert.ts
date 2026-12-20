/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
/**
 * Text insertion that works across plain fields, contenteditable and
 * model-based rich editors (Lexical, ProseMirror, Slate, Draft, Notion).
 *
 * Strategy summary
 *  - input/textarea:   select trigger -> execCommand('insertText')   [native undo]
 *                      fallback: native value setter + 'input' event  [React-safe]
 *  - plain contenteditable (Gmail, LinkedIn, Quill/Slack, ...):
 *                      Range over trigger -> execCommand('insertText') [native undo]
 *                      fallback: manual DOM insert + 'input' event
 *  - model editors:    their model ignores/reverts raw DOM edits, so we let the
 *                      editor insert the text itself: select the trigger, wait for
 *                      the editor to sync the selection, then dispatch a synthetic
 *                      'paste' (Slate: 'beforeinput' insertFromPaste w/ targetRanges).
 *                      fallback: execCommand path.
 */
import { MAX_TRIGGER_LENGTH } from './matcher';
import { fieldCaretPoint, rangeCaretPoint } from './feedback';

export type Target =
  | { kind: 'input'; el: HTMLInputElement | HTMLTextAreaElement }
  | { kind: 'ce'; el: HTMLElement };

type EditorKind = 'plain' | 'slate' | 'lexical' | 'prosemirror' | 'draft' | 'notion';
export type Method = 'exec' | 'native' | 'editor' | 'dom';

/** What we remember about the last expansion so Backspace can revert it. */
export interface Expansion {
  target: Target;
  trigger: string;
  inserted: string;
  /** input/textarea only: index where the insertion starts. */
  start: number;
  method: Method;
}

// ---------------------------------------------------------------------------
// Target resolution
// ---------------------------------------------------------------------------

/** Input types that support the selection API and are safe to expand in. */
const TEXT_INPUT_TYPES = new Set(['text', 'search', 'url', 'tel']);
/** autocomplete tokens that indicate a secret/sensitive field. */
const SENSITIVE_AUTOCOMPLETE = /password|one-time-code|cc-number|cc-csc/i;

/** Resolve the real editable element from the event's composed path[0]. */
export function resolveTarget(node: EventTarget | null): Target | null {
  if (!node || !(node as Node).nodeType) return null;
  const n = node as Node;
  const el = (n.nodeType === Node.ELEMENT_NODE ? n : n.parentElement) as HTMLElement | null;
  if (!el) return null;

  const tag = el.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') {
    const field = el as HTMLInputElement | HTMLTextAreaElement;
    if (field.readOnly || field.disabled) return null;
    if (tag === 'INPUT' && !TEXT_INPUT_TYPES.has((field as HTMLInputElement).type)) return null; // excludes password
    if (SENSITIVE_AUTOCOMPLETE.test(field.getAttribute('autocomplete') || '')) return null;
    return { kind: 'input', el: field };
  }

  if (el.isContentEditable) {
    // Climb to the outermost editing host within this tree.
    let host = el;
    while (host.parentElement && host.parentElement.isContentEditable) host = host.parentElement;
    return { kind: 'ce', el: host };
  }
  return null;
}

export function getSelectionFor(el: Element): Selection | null {
  const root = el.getRootNode() as Document | (ShadowRoot & { getSelection?: () => Selection | null });
  if (root instanceof ShadowRoot && typeof root.getSelection === 'function') return root.getSelection();
  return el.ownerDocument.getSelection();
}

function editorKind(host: HTMLElement): EditorKind {
  if (host.closest('[data-slate-editor]')) return 'slate';
  if (host.closest('[data-lexical-editor]')) return 'lexical';
  if (host.closest('.ProseMirror')) return 'prosemirror';
  if (host.closest('.DraftEditor-root')) return 'draft';
  if (/(^|\.)notion\.(so|site)$/.test(location.hostname)) return 'notion';
  return 'plain';
}

// ---------------------------------------------------------------------------
// Reading text before the caret
// ---------------------------------------------------------------------------

/** Returns up to MAX_TRIGGER_LENGTH+1 chars before a collapsed caret, or null. */
export function readBeforeCaret(t: Target): string | null {
  if (t.kind === 'input') {
    const { el } = t;
    const start = el.selectionStart;
    if (start == null || start !== el.selectionEnd) return null;
    return el.value.slice(Math.max(0, start - MAX_TRIGGER_LENGTH - 1), start);
  }
  const before = readCE(t.el, getSelectionFor(t.el), MAX_TRIGGER_LENGTH + 1, true);
  return before ? before.text : null;
}

interface Seg {
  node: Text;
  start: number;
  end: number;
}
interface Before {
  text: string;
  /** Text segments, nearest-to-caret first. */
  segs: Seg[];
  endNode: Node;
  endOffset: number;
}

const BLOCK_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT', 'FIELDSET', 'FIGCAPTION',
  'FIGURE', 'FOOTER', 'FORM', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'HEADER', 'HR', 'LI', 'MAIN',
  'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TD', 'TH', 'TR', 'UL',
]);
/** Inline elements that act as a hard boundary (no text crosses them). */
const STOP_TAGS = new Set(['BR', 'IMG', 'INPUT', 'BUTTON', 'SELECT', 'TEXTAREA', 'VIDEO', 'svg']);

function blockOf(n: Node, host: HTMLElement): Element {
  let el = n.nodeType === Node.ELEMENT_NODE ? (n as Element) : n.parentElement;
  while (el && el !== host) {
    if (BLOCK_TAGS.has(el.tagName)) return el;
    el = el.parentElement;
  }
  return host;
}

function lastWhitespace(s: string): number {
  for (let i = s.length - 1; i >= 0; i--) if (/\s/.test(s.charAt(i))) return i;
  return -1;
}

/**
 * Walks text nodes backwards from the caret, within the caret's block, collecting
 * up to `maxLen` chars. With `stopAtSpace`, stops after the first whitespace char
 * (which is included so the matcher can see the boundary).
 */
function readCE(host: HTMLElement, sel: Selection | null, maxLen: number, stopAtSpace: boolean): Before | null {
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed || !sel.focusNode) return null;
  const endNode = sel.focusNode;
  const endOffset = sel.focusOffset;
  if (!host.contains(endNode)) return null;

  const walker = host.ownerDocument.createTreeWalker(host, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let first: Node | null = null;
  let firstEnd = 0;
  if (endNode.nodeType === Node.TEXT_NODE) {
    first = endNode;
    firstEnd = endOffset;
  } else if (endOffset > 0) {
    let c: Node | undefined = endNode.childNodes[endOffset - 1];
    if (!c) return null;
    while (c.lastChild) c = c.lastChild;
    first = c;
    firstEnd = c.nodeType === Node.TEXT_NODE ? (c as Text).length : 0;
  }
  walker.currentNode = first ?? endNode;
  const block = blockOf(first ?? endNode, host);

  let text = '';
  const segs: Seg[] = [];
  // Returns false to stop walking.
  const take = (node: Node, end: number): boolean => {
    if (node.nodeType !== Node.TEXT_NODE) {
      const el = node as HTMLElement;
      if (el === host) return false;
      return !(STOP_TAGS.has(el.tagName) || BLOCK_TAGS.has(el.tagName) || el.contentEditable === 'false');
    }
    const t = node as Text;
    if (blockOf(t, host) !== block) return false;
    const nonEditable = t.parentElement?.closest('[contenteditable="false"]');
    if (nonEditable && host.contains(nonEditable)) return false;

    let s = t.data.slice(0, end);
    let keepGoing = true;
    if (stopAtSpace) {
      const i = lastWhitespace(s);
      if (i >= 0) {
        s = s.slice(i);
        keepGoing = false;
      }
    }
    const need = maxLen - text.length;
    if (s.length >= need) {
      s = s.slice(s.length - need);
      keepGoing = false;
    }
    if (s.length) {
      text = s + text;
      segs.push({ node: t, start: end - s.length, end });
    }
    return keepGoing;
  };

  if (!first || take(first, firstEnd)) {
    for (let n = walker.previousNode(); n; n = walker.previousNode()) {
      if (!take(n, n.nodeType === Node.TEXT_NODE ? (n as Text).length : 0)) break;
    }
  }
  return { text, segs, endNode, endOffset };
}

/** Range covering the last `len` chars of `b` (ending at the caret). */
function rangeForTail(b: Before, len: number, doc: Document): Range | null {
  const r = doc.createRange();
  r.setEnd(b.endNode, b.endOffset);
  if (len === 0) {
    r.collapse(false);
    return r;
  }
  let remaining = len;
  for (const seg of b.segs) {
    const l = seg.end - seg.start;
    if (remaining <= l) {
      r.setStart(seg.node, seg.end - remaining);
      return r;
    }
    remaining -= l;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Low-level insertion primitives
// ---------------------------------------------------------------------------

function execInsert(doc: Document, text: string): boolean {
  try {
    return doc.execCommand('insertText', false, text);
  } catch {
    return false;
  }
}

function selectRange(sel: Selection, r: Range): void {
  sel.setBaseAndExtent(r.startContainer, r.startOffset, r.endContainer, r.endOffset);
}

const normalize = (s: string) => s.replace(/\u00a0/g, ' ');

/** Replace [start, end) of an input/textarea with `text`, keeping undo when possible. */
function replaceInInput(
  el: HTMLInputElement | HTMLTextAreaElement,
  start: number,
  end: number,
  text: string,
): Method {
  const before = el.value;
  el.setSelectionRange(start, end);
  if (execInsert(el.ownerDocument, text) && el.value !== before) return 'exec';

  // Fallback: native prototype setter bypasses framework value trackers (React),
  // then an 'input' event makes the framework read the new value.
  const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  const next = before.slice(0, start) + text + before.slice(end);
  if (setter) setter.call(el, next);
  else el.value = next;
  const caret = start + text.length;
  el.setSelectionRange(caret, caret);
  el.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
  return 'native';
}

/** Plain contenteditable: replace `range` with `text`. */
function replaceInPlainCE(host: HTMLElement, sel: Selection, range: Range, text: string): Method {
  selectRange(sel, range);
  if (execInsert(host.ownerDocument, text)) return 'exec';

  // Fallback: manual DOM edit (no native undo).
  const doc = host.ownerDocument;
  range.deleteContents();
  const frag = doc.createDocumentFragment();
  text.split('\n').forEach((line, i) => {
    if (i) frag.appendChild(doc.createElement('br'));
    if (line) frag.appendChild(doc.createTextNode(line));
  });
  const last = frag.lastChild;
  range.insertNode(frag);
  if (last) {
    const r = doc.createRange();
    r.setStartAfter(last);
    r.collapse(true);
    selectRange(sel, r);
  }
  host.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true, inputType: 'insertText', data: text }));
  return 'dom';
}

function dispatchPaste(target: EventTarget, text: string): boolean {
  const dt = new DataTransfer();
  dt.setData('text/plain', text);
  const ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true, composed: true });
  target.dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Slate handles beforeinput synchronously and honours targetRanges. */
function dispatchBeforeInputPaste(target: EventTarget, range: Range, text: string): boolean {
  const dt = new DataTransfer();
  dt.setData('text/plain', text);
  const ev = new InputEvent('beforeinput', {
    inputType: 'insertFromPaste',
    dataTransfer: dt,
    targetRanges: [new StaticRange(range)],
    bubbles: true,
    cancelable: true,
    composed: true,
  });
  target.dispatchEvent(ev);
  return ev.defaultPrevented;
}

/** Resolve after the browser has fired selectionchange (or a short timeout), plus `extraMs`. */
function waitForSelectionSync(doc: Document, extraMs: number): Promise<void> {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      doc.removeEventListener('selectionchange', onSel);
      setTimeout(resolve, extraMs);
    };
    const onSel = () => setTimeout(finish, 0);
    doc.addEventListener('selectionchange', onSel);
    setTimeout(finish, 50);
  });
}

/** Model-based editors: let the editor perform the insertion via its paste pipeline. */
async function replaceInEditor(
  host: HTMLElement,
  sel: Selection,
  range: Range,
  expected: string,
  text: string,
  kind: EditorKind,
  takeBuffered: () => string,
  abortText = '',
): Promise<{ method: Method; text: string } | null> {
  selectRange(sel, range);
  if (kind === 'slate' && dispatchBeforeInputPaste(host, range, text)) return { method: 'editor', text };

  const syncMs = kind === 'slate' ? 120 : 0;
  await waitForSelectionSync(host.ownerDocument, syncMs);
  if (!host.isConnected) return null;

  // Make sure the trigger is still what's selected (the editor may have re-rendered).
  const cur = sel.rangeCount ? sel.getRangeAt(0) : null;
  if (!cur || normalize(cur.toString()) !== normalize(expected)) {
    if (normalize(range.toString()) !== normalize(expected)) {
      // Give up on the expansion, but don't lose the swallowed delimiter or buffered keys:
      // put the caret back after the trigger and type them there.
      if (sel.rangeCount) sel.collapseToEnd();
      const rest = abortText + takeBuffered();
      if (rest) {
        await waitForSelectionSync(host.ownerDocument, syncMs);
        insertText(host, sel, rest);
      }
      return null;
    }
    selectRange(sel, range);
  }

  const full = text + takeBuffered();
  return { method: insertText(host, sel, full), text: full };
}

/** Insert `text` over the current selection: editor paste pipeline first, then execCommand. */
function insertText(host: HTMLElement, sel: Selection, text: string): Method {
  const anchor = sel.anchorNode;
  const evTarget = anchor && host.contains(anchor)
    ? (anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement) ?? host
    : host;
  if (dispatchPaste(evTarget, text)) return 'editor';
  const r = sel.rangeCount ? sel.getRangeAt(0) : null;
  if (!r) return 'dom';
  return replaceInPlainCE(host, sel, r, text);
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Replace the `trigger` immediately before the caret with `content`.
 * Returns an Expansion (sync), a Promise of one (async editor path), or null.
 * `takeBuffered` returns keystrokes typed while an async insertion was pending;
 * they're appended to the inserted text.
 */
export function expand(
  t: Target,
  trigger: string,
  content: string,
  takeBuffered: () => string,
  /** Typed back at the caret if an async expansion has to be abandoned (the swallowed delimiter). */
  abortText = '',
): Expansion | null | Promise<Expansion | null> {
  if (t.kind === 'input') {
    const el = t.el;
    const end = el.selectionStart ?? 0;
    const start = end - trigger.length;
    if (start < 0 || el.value.slice(start, end) !== trigger) return null;
    const method = replaceInInput(el, start, end, content);
    return { target: t, trigger, inserted: content, start, method };
  }

  const host = t.el;
  const sel = getSelectionFor(host);
  const before = readCE(host, sel, trigger.length, false);
  if (!sel || !before || normalize(before.text) !== normalize(trigger)) return null;
  const range = rangeForTail(before, trigger.length, host.ownerDocument);
  if (!range) return null;

  const kind = editorKind(host);
  if (kind === 'plain') {
    const method = replaceInPlainCE(host, sel, range, content);
    return { target: t, trigger, inserted: content, start: 0, method };
  }
  return replaceInEditor(host, sel, range, trigger, content, kind, takeBuffered, abortText).then((r) =>
    r ? { target: t, trigger, inserted: r.text, start: 0, method: r.method } : null,
  );
}

const IS_MAC = /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * Undo an expansion (Backspace right after it). Returns true if handled, in which
 * case the caller should preventDefault the Backspace.
 */
export function revert(rec: Expansion): boolean {
  const t = rec.target;
  if (t.kind === 'input') {
    const el = t.el;
    const caret = el.selectionStart;
    const end = rec.start + rec.inserted.length;
    if (caret !== end || el.selectionEnd !== end || el.value.slice(rec.start, end) !== rec.inserted) return false;
    replaceInInput(el, rec.start, end, rec.trigger);
    return true;
  }

  const host = t.el;
  if (!host.isConnected) return false;
  const sel = getSelectionFor(host);
  if (!sel || !sel.isCollapsed) return false;

  if (!rec.inserted.includes('\n')) {
    const before = readCE(host, sel, rec.inserted.length, false);
    if (!before || normalize(before.text) !== normalize(rec.inserted)) return false;
    const range = rangeForTail(before, rec.inserted.length, host.ownerDocument);
    if (!range) return false;
    if (rec.method === 'editor') {
      void replaceInEditor(host, sel, range, rec.inserted, rec.trigger, editorKind(host), () => '');
    } else {
      replaceInPlainCE(host, sel, range, rec.trigger);
    }
    return true;
  }

  // Multi-line content in contenteditable: rely on undo.
  if (rec.method === 'exec') {
    const ok = host.ownerDocument.execCommand('undo');
    if (ok && sel.rangeCount) sel.collapseToEnd();
    return ok;
  }
  if (rec.method === 'editor') {
    // Model editors bind Ctrl/Cmd+Z in JS, so a synthetic keydown triggers their undo.
    host.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'z', code: 'KeyZ', keyCode: 90,
        ctrlKey: !IS_MAC, metaKey: IS_MAC,
        bubbles: true, cancelable: true, composed: true,
      }),
    );
    return true;
  }
  return false;
}

/** Viewport point of the caret in `t` (after an insertion), falling back to the field's rect. */
export function caretPoint(t: Target): { x: number; y: number } {
  if (t.kind === 'input') {
    const pos = t.el.selectionEnd ?? t.el.value.length;
    return fieldCaretPoint(t.el, pos);
  }
  const p = rangeCaretPoint(getSelectionFor(t.el));
  if (p) return p;
  const r = t.el.getBoundingClientRect();
  return { x: r.left + Math.min(16, r.width / 2), y: r.top + Math.min(r.height / 2, 20) };
}
