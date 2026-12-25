/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { newState } from '../src/engine/game';
import { KEY, OLD_KEY, loadLocal } from '../src/storage';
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
        expect(KEY).toBe('ameliia_math_quest_v1');
        expect(OLD_KEY).toBe('math_quest_v1');
        expect(code).toContain(`'${KEY}'`);
        expect(code).toContain(`'${OLD_KEY}'`);
    });
    const at = (savedAt: number, theme: string) => JSON.stringify({ savedAt, state: { ...newState(), theme } });
    const both: Array<[string, string | null, string | null, string]> = [
        ['only the old key', null, at(1, 'dark'), 'dark'],
        ['the new key is newer', at(2, 'light'), at(1, 'dark'), 'light'],
        ['the old key is newer', at(1, 'light'), at(2, 'dark'), 'dark'],
        ['a tie goes to the new key', at(1, 'light'), at(1, 'dark'), 'light'],
        ['junk in the new key', 'not json', at(1, 'dark'), 'dark'],
    ];
    for (const [name, fresh, old, theme] of both) {
        test(`progress: ${name}`, () => {
            const store = { getItem: (k: string) => (k === KEY ? fresh : k === OLD_KEY ? old : null) };
            const g = globalThis as { localStorage?: unknown };
            const before = g.localStorage;
            g.localStorage = store;
            try { expect(loadLocal()?.state.theme).toBe(theme as 'light' | 'dark'); } finally { g.localStorage = before; }
            const classes = new Set<string>();
            const doc = { documentElement: { classList: { toggle: (c: string, on: boolean) => (on ? classes.add(c) : classes.delete(c)) } } };
            new Function('localStorage', 'window', 'document', code)(store, { matchMedia: () => ({ matches: false }) }, doc);
            expect(classes.has('dark')).toBe(theme === 'dark');
        });
    }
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
