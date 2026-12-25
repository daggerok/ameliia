/// <reference lib="esnext" />
import { type GameState, newState, normalize } from './engine/game';

// A progress file replaces everything she earned, so it is taken only when the whole of it is from this game.
export type ProgressRecord = { savedAt: number; state: GameState };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const isNum = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v: unknown) => typeof v === 'string';
const objectsOf = (v: unknown, item: (x: unknown) => boolean) => isObj(v) && Object.values(v).every(item);
const listOf = (v: unknown, item: (x: unknown) => boolean) => Array.isArray(v) && v.every(item);

// every field a stored value has must be of the same type as in the template; an older build may have fewer fields
const like = (v: unknown, template: unknown): boolean => {
    if (Array.isArray(template)) return Array.isArray(v);
    if (isObj(template)) return isObj(v) && Object.keys(template).every(k => v[k] === undefined || like(v[k], template[k]));
    if (typeof template === 'number') return isNum(v);
    return typeof v === typeof template;
};

// the fields the very first build already saved
const REQUIRED = ['stars', 'answered', 'correct', 'skills', 'history'] as const;

const isState = (v: unknown): boolean => {
    if (!isObj(v) || v.version !== 1 || REQUIRED.some(k => v[k] === undefined) || !like(v, newState())) return false;
    const has = (k: string, ok: (x: unknown) => boolean) => v[k] === undefined || ok(v[k]);
    return has('lang', x => x === 'en' || x === 'ru')
        && has('theme', x => x === 'system' || x === 'light' || x === 'dark')
        && has('history', x => listOf(x, h => isObj(h) && isNum(h.t) && isStr(h.skill) && typeof h.ok === 'boolean'))
        && has('tests', x => listOf(x, t => isObj(t) && isNum(t.score) && isNum(t.total) && Array.isArray(t.wrong)))
        && has('theoryLog', x => listOf(x, isObj))
        && has('mistakeLog', x => listOf(x, isObj))
        && has('recent', x => listOf(x, isStr))
        && has('homeworkFixed', x => listOf(x, isStr))
        && has('chaptersRead', x => listOf(x, isNum))
        && has('time', x => objectsOf(x, isNum))
        && has('daily', x => objectsOf(x, isNum))
        && has('factMiss', x => objectsOf(x, isNum))
        && has('skills', x => objectsOf(x, isObj))
        && has('dailySkills', x => objectsOf(x, d => objectsOf(d, isNum)))
        && has('dailyKinds', x => objectsOf(x, d => objectsOf(d, isNum)))
        && has('dailyTried', x => objectsOf(x, d => objectsOf(d, isNum)));
};

// the text of a saved file: the export (savedAt + state) or the bare state of the first build; anything else is null
export const readProgress = (text: string): ProgressRecord | null => {
    try {
        const raw: unknown = JSON.parse(text);
        if (!isObj(raw)) return null;
        const wrapped = raw.state !== undefined;
        const state = wrapped ? raw.state : raw;
        const skills = isObj(state) && isObj(state.skills) ? state.skills : {};
        const skillsFit = Object.values(skills).every(s => like(s, newState().skills['div-facts']));
        if (!isState(state) || !skillsFit) return null;
        return { savedAt: wrapped && isNum(raw.savedAt) ? raw.savedAt as number : 0, state: normalize(state) };
    } catch { return null; }
};

export type ImportResult = { status: 'loaded'; state: GameState } | { status: 'bad' } | { status: 'cancelled' };

// nothing is replaced before the grown-up says yes to what is in the file
export const importProgress = async (file: { text: () => Promise<string> }, ask: (record: ProgressRecord) => boolean): Promise<ImportResult> => {
    let record: ProgressRecord | null = null;
    try { record = readProgress(await file.text()); } catch { /* the file cannot be read */ }
    if (!record) return { status: 'bad' };
    return ask(record) ? { status: 'loaded', state: record.state } : { status: 'cancelled' };
};
