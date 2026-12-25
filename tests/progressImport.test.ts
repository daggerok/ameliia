/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import { applyAnswer, newState, nextProblem } from '../src/engine/game';
import { makeRng } from '../src/engine/core';
import { importProgress, readProgress } from '../src/progressCheck';

const played = () => {
    let state = newState();
    const rng = makeRng(1);
    for (let i = 0; i < 30; i++) state = applyAnswer(state, nextProblem(state, rng), i % 3 > 0, { firstTry: true, hint: false, sec: 5 }).state;
    return state;
};
const file = (value: unknown) => ({ text: async () => (typeof value === 'string' ? value : JSON.stringify(value)) });
// the first build saved only these fields, as a bare state
const first = () => ({
    version: 1, lang: 'en', theme: 'system', sound: true, stars: 7, answered: 9, correct: 8, streak: 1, bestStreak: 3,
    time: { division: 60, science: 0, estimation: 0 }, daily: { '2026-10-21': 60 }, skills: { 'div-facts': { seen: 9, correct: 8 } },
    recent: [], history: [{ t: 1, skill: 'div-facts', ok: true, firstTry: true, hint: false, sec: 4 }], tests: [],
    painting: { index: 0, filled: 7, done: [] }, chaptersRead: [], lastLoveAt: 0, testDate: '2026-10-23',
});

describe('progress file', () => {
    test('a saved file of the game is read whole', () => {
        const state = played();
        expect(readProgress(JSON.stringify({ savedAt: 5, state }))).toEqual({ savedAt: 5, state });
    });

    test('a file of the first build is read and filled in', () => {
        for (const value of [first(), { savedAt: 3, state: first() }]) {
            const read = readProgress(JSON.stringify(value));
            expect(read?.state.stars).toBe(7);
            expect(read?.state.mistakeLog).toEqual([]);
        }
    });

    test.each<[string, unknown]>([
        ['not JSON', 'hello'], ['a list', []], ['a package.json', { name: 'x', version: '1.0.0' }],
        ['another app state', { state: { filters: [] } }], ['a bare version', { version: 1 }],
        ['broken history', { ...first(), history: 'x' }], ['broken history item', { savedAt: 1, state: { ...first(), history: [null] } }],
        ['text stars', { ...first(), stars: '7' }], ['unknown language', { ...first(), lang: 'de' }],
        ['broken skill', { ...first(), skills: { 'div-facts': { seen: 'x' } } }], ['broken tests', { ...first(), tests: {} }],
        ['null painting', { ...first(), painting: null }], ['broken day', { ...first(), dailySkills: { '2026-10-21': null } }],
    ])('refuses %s without asking', async (_name, value) => {
        let asked = 0;
        const result = await importProgress(file(value), () => { asked++; return true; });
        expect(result).toEqual({ status: 'bad' });
        expect(asked).toBe(0);
    });

    test('an older file is loaded only after a yes', async () => {
        const older = file({ savedAt: 2, state: first() });
        expect(await importProgress(older, () => false)).toEqual({ status: 'cancelled' });
        const loaded = await importProgress(older, record => record.savedAt === 2);
        expect(loaded.status === 'loaded' && loaded.state.answered).toBe(9);
    });
});
