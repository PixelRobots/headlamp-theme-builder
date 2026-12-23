import type { HeadlampTheme } from '../types/theme';

export function selectDownloadThemes(
  themes: HeadlampTheme[],
  singleTheme: HeadlampTheme,
  includeBothThemes: boolean
): HeadlampTheme[] {
  return includeBothThemes ? themes : [singleTheme];
}
