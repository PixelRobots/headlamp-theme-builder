import type { HeadlampTheme } from '../types/theme';

const RESERVED_THEME_NAMES = new Set(['Light', 'Dark', 'Theme Builder Light', 'Theme Builder Dark']);

export function isReservedThemeName(name: string): boolean {
  return RESERVED_THEME_NAMES.has(name);
}

export function customThemeNames(themes: HeadlampTheme[]): HeadlampTheme[] {
  const usedNames = new Set(themes.filter(theme => !isReservedThemeName(theme.name)).map(theme => theme.name));
  return themes.map(theme => {
    if (!isReservedThemeName(theme.name)) return theme;
    const baseName = theme.base === 'dark' ? 'My Dark Theme' : 'My Light Theme';
    let name = baseName;
    let suffix = 2;
    while (usedNames.has(name)) name = `${baseName} ${suffix++}`;
    usedNames.add(name);
    return { ...theme, name };
  });
}
