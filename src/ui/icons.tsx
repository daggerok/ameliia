/// <reference lib="esnext" />
import * as React from 'react';

// Line icons of the game, one place for all of them (pattern export-import-icons, owner 2026-12-04): an 18 px box as tall
// as a line of text, drawn in the text colour, hidden from screen readers (the button carries the words)
const svg = (children: React.ReactNode) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-[18px] flex-none" aria-hidden="true">{children}</svg>
);

/** Export (save to a file): an arrow down into a tray, the common sign of a download */
export const ExportIcon = () => svg(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M7 10l5 5 5-5" /><path d="M12 15V3" /></>);
/** Import (load from a file): the same tray, the arrow up */
export const ImportIcon = () => svg(<><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="M17 8l-5-5-5 5" /><path d="M12 3v12" /></>);
