/// <reference lib="esnext" />
import * as React from 'react';
import { ExportIcon, ImportIcon } from './icons';

// Save progress to a file and load it back (Settings). The tray icons of every app (pattern export-import-icons), but
// this game keeps the word next to the icon: big touch tiles for a child on an iPad, where a tooltip never shows.
// The same words go into title and aria-label, in the game's language
export const ProgressFile: React.FC<{
    exportLabel: string;
    importLabel: string;
    className: string;
    onExport: () => void;
    onImport: (file: File) => Promise<void>;
}> = ({ exportLabel, importLabel, className, onExport, onImport }) => (
    <div className="grid grid-cols-2 gap-2">
        <button data-testid="export-progress" onClick={onExport} title={exportLabel} aria-label={exportLabel} className={`${className} py-3 text-sm inline-flex items-center justify-center gap-2`}><ExportIcon />{exportLabel}</button>
        <label data-testid="import-progress" title={importLabel} aria-label={importLabel} className={`${className} py-3 text-sm inline-flex items-center justify-center gap-2 text-center cursor-pointer`}><ImportIcon />{importLabel}<input type="file" accept="application/json,.json" className="hidden" onChange={async e => { const input = e.target; const file = input.files?.[0]; if (!file) return; await onImport(file); input.value = ''; }} /></label>
    </div>
);
