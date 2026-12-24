/// <reference lib="esnext" />
import { type Lang, fmt } from './core';

// What she typed into a number box. Every answer of the game is a whole number, but she may write it like on paper:
// $865, 1,045, 1 045, 865.00. Anything else (4.5, -5, 7 r 2) is not guessed: she is asked to write it again, for free.
export type Typed = { kind: 'number'; value: number } | { kind: 'empty' } | { kind: 'unclear' };

const WHOLE = /^\$?\s*(\d{1,3}(?:[,\s]\d{3})+|\d+)(?:[.,]0{1,2}|\.)?\s*\$?$/;

export const readTyped = (s: string): Typed => {
    const x = s.trim();
    if (!x) return { kind: 'empty' };
    const m = x.match(WHOLE);
    return m ? { kind: 'number', value: Number(m[1].replace(/\D/g, '')) } : { kind: 'unclear' };
};

// leaving a box writes the thousands separator (1045 -> 1,045); what is not a whole number stays as she typed it
export const tidyTyped = (s: string, lang: Lang) => {
    const n = readTyped(s);
    return n.kind === 'number' ? fmt(n.value, lang) : s;
};

const separators = (s: string) => s.match(/[,\s]/g)?.length ?? 0;
const GROUPED = /^\$?\d{1,3}(?:[,\s]\d{3})+$/;
// she fixes a digit of a number that already got its separator: 1,045 -> 1,0456, or 1,000 -> 1,00. The separator is
// ours, not hers, so it goes away; a new comma or a point of hers stays
export const retype = (before: string, now: string) =>
    (GROUPED.test(before) && separators(now) <= separators(before) && !now.includes('.') && !GROUPED.test(now) ? now.replace(/[,\s]/g, '') : now);
