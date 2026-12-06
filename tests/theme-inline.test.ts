/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newState } from '../src/engine/game';
import { KEY, loadLocal } from '../src/storage';
import { isDarkTheme } from '../src/theme';

// The inline <head> script of src/index.html must agree with src/theme.ts and with how storage.ts reads the saved record
const html = readFileSync(join(__dirname, '..', 'src', 'index.html'), 'utf8');
const code = html.match(/<script id="theme-boot">([\s\S]*?)<\/script>/)![1]!;

const runBoot = (raw: string | null, systemDark: boolean) => {
    const classes = new Set<string>();
    const store = { getItem: (k: string) => (k === KEY ? raw : null) };
    const doc = { documentElement: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } } };
    new Function('localStorage', 'window', 'document', code)(store, { matchMedia: () => ({ matches: systemDark }) }, doc);
    return classes.has('dark');
};

// the theme the app itself would use for this raw record: loadLocal with the same fake storage
const appTheme = (raw: string | null) => {
    const g = globalThis as { localStorage?: unknown };
    const before = g.localStorage;
    g.localStorage = { getItem: (k: string) => (k === KEY ? raw : null) };
    try { return loadLocal()?.state.theme ?? 'system'; } finally { g.localStorage = before; }
};

const wrapped = (theme: string) => JSON.stringify({ savedAt: 1, state: { ...newState(), theme } });
const bare = (theme: string) => JSON.stringify({ ...newState(), theme });

describe('theme boot script = src/theme.ts', () => {
    test('key name is the one storage.ts saves under', () => {
        expect(KEY).toBe('math_quest_v1');
        expect(code).toContain(`'${KEY}'`);
    });
    const records: Array<[string, string | null]> = [
        ['no record', null], ['junk', 'not json'], ['empty object', '{}'],
        ['wrapped light', wrapped('light')], ['wrapped dark', wrapped('dark')], ['wrapped system', wrapped('system')],
        ['bare light', bare('light')], ['bare dark', bare('dark')], ['bare system', bare('system')],
    ];
    for (const [name, raw] of records) {
        for (const sys of [false, true]) {
            test(`${name}, system ${sys ? 'dark' : 'light'}`, () => {
                const theme = appTheme(raw);
                expect(runBoot(raw, sys)).toBe(isDarkTheme(theme as 'light' | 'dark' | 'system', sys));
            });
        }
    }
    test('a storage that throws gives the system look', () => {
        const classes = new Set<string>();
        const doc = { documentElement: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } } };
        new Function('localStorage', 'window', 'document', code)({ getItem: () => { throw new Error('blocked'); } }, { matchMedia: () => ({ matches: true }) }, doc);
        expect(classes.has('dark')).toBe(true);
    });
});

describe('isDarkTheme', () => {
    test('light and dark ignore the system, system follows it', () => {
        expect(isDarkTheme('light', true)).toBe(false);
        expect(isDarkTheme('dark', false)).toBe(true);
        expect(isDarkTheme('system', true)).toBe(true);
        expect(isDarkTheme('system', false)).toBe(false);
    });
});
