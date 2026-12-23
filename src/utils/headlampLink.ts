import type { HeadlampTheme } from '../types/theme';

/** Headlamp 0.47 overrides MUI link colours in dark themes. */
export function headlampLinkColor(theme: HeadlampTheme): string {
  return theme.base === 'dark' ? '#6CB6F2' : theme.link.color;
}
