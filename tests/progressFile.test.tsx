/// <reference types="bun" />
/// <reference lib="esnext" />
import { describe, expect, test } from 'bun:test';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProgressFile } from '../src/ui/ProgressFile';

// Settings: save progress to a file (Export) and load it back (Import) as tray icons with the word kept next to them
const html = renderToStaticMarkup(<ProgressFile exportLabel="Save progress to a file" importLabel="Загрузить прогресс из файла" className="btn" onExport={() => {}} onImport={async () => {}} />);
const tag = (id: string) => {
    const m = html.match(new RegExp(`<(button|label)[^>]*data-testid="${id}"[^>]*>(.*?)</\\1>`));
    if (!m) throw new Error(`${id} not rendered`);
    return { open: m[0].slice(0, m[0].indexOf('>') + 1), inner: m[2] };
};
const attr = (open: string, name: string) => open.match(new RegExp(`${name}="([^"]*)"`))?.[1];

describe('progress file buttons', () => {
    test('Export holds the tray icon with the arrow down, the word, and title equal to aria-label', () => {
        const b = tag('export-progress');
        expect(b.inner).toContain('<svg');
        expect(b.inner).toContain('d="M7 10l5 5 5-5"');
        expect(b.inner).toContain('Save progress to a file');
        expect(b.inner).not.toContain('⬇');
        expect(attr(b.open, 'title')).toBe('Save progress to a file');
        expect(attr(b.open, 'aria-label')).toBe(attr(b.open, 'title'));
    });
    test('Import holds the tray icon with the arrow up, the word, the file input, and title equal to aria-label', () => {
        const b = tag('import-progress');
        expect(b.inner).toContain('<svg');
        expect(b.inner).toContain('d="M17 8l-5-5-5 5"');
        expect(b.inner).toContain('Загрузить прогресс из файла');
        expect(b.inner).toContain('type="file"');
        expect(b.inner).not.toContain('⬆');
        expect(attr(b.open, 'title')).toBe('Загрузить прогресс из файла');
        expect(attr(b.open, 'aria-label')).toBe(attr(b.open, 'title'));
    });
    test('the icons are decoration: hidden from screen readers, drawn in the text colour', () => {
        expect(html.match(/<svg[^>]*aria-hidden="true"[^>]*stroke="currentColor"|<svg[^>]*stroke="currentColor"[^>]*aria-hidden="true"/g)?.length).toBe(2);
    });
});
