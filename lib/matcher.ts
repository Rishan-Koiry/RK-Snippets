/*
 * RK Snippets: Made by Rishan Koiry
 * https://github.com/Rishan-Koiry/RK-Snippets  |  https://rishankoiry.vercel.app
 * Copyright (c) 2026 Rishan Koiry. All rights reserved. See LICENSE.
 */
import type { Snippet } from './types';

/** Longest prefix + trigger we look for (and how far back from the caret we read). */
export const MAX_TRIGGER_LENGTH = 72;

const WORD_CHAR = /[\p{L}\p{N}_]/u;
/**
 * Punctuation that usually sits *inside* a token (URLs, paths, emails, query strings).
 * A trigger right after one of these is part of that token, so it must not expand:
 * "https://x.com/email", "a/b/email", "me@x/email".
 */
const IN_TOKEN = new Set(['/', '\\', ':', '.', '@', '#', '&', '=', '?', '%', '~', '+']);
const WHITESPACE = /\s/;

/**
 * A trigger may only start at start-of-text, after whitespace, or after punctuation
 * such as ( [ " ' , ! — but not after a word character, URL/path punctuation,
 * or a character of the prefix itself.
 */
export function isBoundary(ch: string | undefined, prefix: string): boolean {
  if (ch === undefined || ch === '') return true;
  if (WHITESPACE.test(ch)) return true;
  return !WORD_CHAR.test(ch) && !IN_TOKEN.has(ch) && !prefix.includes(ch);
}

/** Lookup map keyed by the full typed text (prefix + trigger). */
export function buildTriggerMap(snippets: Snippet[], prefix: string): Map<string, Snippet> {
  const map = new Map<string, Snippet>();
  if (!prefix) return map;
  for (const s of snippets) {
    if (s.trigger && !/\s/.test(s.trigger)) map.set(prefix + s.trigger, s);
  }
  return map;
}

/**
 * Finds the snippet whose prefix+trigger ends exactly at the end of `textBeforeCaret`.
 * `textBeforeCaret` only needs the last MAX_TRIGGER_LENGTH + 1 characters.
 * Returns the matched full text too (what has to be replaced). Prefers the longest match.
 */
export function findMatch(
  textBeforeCaret: string,
  prefix: string,
  map: Map<string, Snippet>,
): { snippet: Snippet; typed: string } | null {
  if (!prefix || map.size === 0) return null;
  const len = textBeforeCaret.length;
  const min = Math.max(0, len - MAX_TRIGGER_LENGTH);
  let start = len;
  while (start > min && !WHITESPACE.test(textBeforeCaret.charAt(start - 1))) start--;
  if (start === len) return null;

  const word = textBeforeCaret.slice(start);
  for (let i = word.indexOf(prefix); i !== -1; i = word.indexOf(prefix, i + 1)) {
    const prev = i === 0 ? textBeforeCaret[start - 1] : word[i - 1];
    if (!isBoundary(prev, prefix)) continue;
    const typed = word.slice(i);
    const snippet = map.get(typed);
    if (snippet) return { snippet, typed };
  }
  return null;
}
