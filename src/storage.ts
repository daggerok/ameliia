/// <reference lib="esnext" />
import { type GameState, normalize } from './engine/game';

// Progress lives on her device: localStorage for a fast start, IndexedDB as a second copy.
// Each copy carries savedAt, the newer one wins. Both may be missing (private mode), the game still works.
// daggerok.github.io is one origin for many apps, so the names carry the app prefix. The names without it are still
// read (never written): progress saved before the prefix, or by an old version under /backups/, is not lost
export const KEY = 'ameliia_math_quest_v1';
export const OLD_KEY = 'math_quest_v1';
const DB = 'ameliia-math-quest';
const OLD_DB = 'math-quest';
const STORE = 'state';

type Saved = { savedAt: number; state: GameState };

const wrap = (state: GameState): Saved => ({ savedAt: Date.now(), state });
const unwrap = (raw: unknown): Saved | null => {
    if (!raw || typeof raw !== 'object') return null;
    const r = raw as Partial<Saved> & { version?: number };
    // the first build stored the bare state
    if (r.state) return { savedAt: Number(r.savedAt) || 0, state: normalize(r.state) };
    if (r.version) return { savedAt: 0, state: normalize(r) };
    return null;
};

const readLocal = (key: string) => {
    try { const s = localStorage.getItem(key); return s ? unwrap(JSON.parse(s)) : null; } catch { return null; }
};

export const loadLocal = (): Saved | null => newer(readLocal(KEY), readLocal(OLD_KEY));

// the old database is only read: a device that never had it gets no empty one (the upgrade is aborted)
const openDb = (name = DB) => new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(name, 1);
    req.onupgradeneeded = () => { if (name === OLD_DB) req.transaction?.abort(); else req.result.createObjectStore(STORE); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});

const readDb = async (name: string): Promise<Saved | null> => {
    try {
        const db = await openDb(name);
        return await new Promise(resolve => {
            const req = db.transaction(STORE, 'readonly').objectStore(STORE).get('main');
            req.onsuccess = () => resolve(unwrap(req.result));
            req.onerror = () => resolve(null);
        });
    } catch { return null; }
};

export const loadDb = async (): Promise<Saved | null> => newer(await readDb(DB), await readDb(OLD_DB));

let pending: ReturnType<typeof setTimeout> | null = null;

// returns the time stamp of this save, so a tab knows whether another tab saved something newer
export const save = (state: GameState): number => {
    const saved = wrap(state);
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* full or private mode */ }
    // IndexedDB is written a moment later so quick changes do not pile up
    if (pending) clearTimeout(pending);
    pending = setTimeout(async () => {
        try {
            const db = await openDb();
            db.transaction(STORE, 'readwrite').objectStore(STORE).put(saved, 'main');
        } catch { /* IndexedDB not available */ }
    }, 800);
    return saved.savedAt;
};

// right now, both copies, and wait until IndexedDB has it: before the app closes the tab
export const saveNow = async (state: GameState) => {
    if (pending) clearTimeout(pending);
    const saved = wrap(state);
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* full or private mode */ }
    try {
        const db = await openDb();
        await new Promise<void>((resolve, reject) => {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put(saved, 'main');
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        });
    } catch { /* IndexedDB not available */ }
};

// ask the browser not to clear the data when space runs low (Safari still clears after 7 days unused unless on the Home Screen)
export const askPersistent = async () => {
    try { return (await navigator.storage?.persist?.()) ?? false; } catch { return false; }
};

export const newer = (a: Saved | null, b: Saved | null) => (!a ? b : !b ? a : b.savedAt > a.savedAt ? b : a);

export const exportFile = (state: GameState) => {
    const blob = new Blob([JSON.stringify(wrap(state), null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    const d = new Date();
    a.download = `math-quest-progress-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
