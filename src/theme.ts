export type ThemeMode = 'system' | 'light' | 'dark';

export const DARK_QUERY = '(prefers-color-scheme: dark)';

// Auto (stored as system) follows the system setting; the inline theme-boot script of index.html repeats this in ES5
export const isDarkTheme = (theme: ThemeMode, systemDark: boolean): boolean => theme === 'system' ? systemDark : theme === 'dark';
