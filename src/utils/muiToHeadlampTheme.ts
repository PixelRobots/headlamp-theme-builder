import type { HeadlampTheme } from '../types/theme';

type ThemeSection<K extends 'text' | 'link' | 'background' | 'sidebar' | 'navbar'> =
  Partial<HeadlampTheme[K]>;

export interface RegisteredTheme {
  primary?: string;
  secondary?: string;
  secondaryContrastText?: string;
  text?: ThemeSection<'text'>;
  link?: ThemeSection<'link'>;
  background?: ThemeSection<'background'>;
  sidebar?: ThemeSection<'sidebar'>;
  navbar?: ThemeSection<'navbar'>;
  terminal?: HeadlampTheme['terminal'];
  fontFamily?: string[];
  radius?: number;
  buttonTextTransform?: HeadlampTheme['buttonTextTransform'];
}

interface MuiThemeSnapshot {
  palette: {
    mode: 'light' | 'dark';
    primary: { main: string; contrastText?: string };
    secondary?: { main: string; contrastText?: string };
    text: { primary: string; secondary: string };
    background: { default: string; paper: string; muted?: string };
    sidebar?: ThemeSection<'sidebar'>;
    navbar?: ThemeSection<'navbar'>;
  };
  typography: { fontFamily?: string };
  shape: { borderRadius: number | string };
}

function normalizeImportedColour(value: string): string {
  const trimmed = value.trim();
  const rgbMatch = trimmed.match(/^rgba?\((.+)\)$/i);
  if (!rgbMatch) return trimmed;

  const channels = rgbMatch[1].replace(/\s*\/\s*/, ' ').split(/[,\s]+/).filter(Boolean);
  if (channels.length < 3 || channels.length > 4 || (channels[3] && Number(channels[3]) !== 1)) {
    return trimmed;
  }
  if (channels.slice(0, 3).some(channel => !/^\d+(?:\.\d+)?$/.test(channel))) return trimmed;
  return `#${channels.slice(0, 3).map(channel =>
    Math.round(Math.max(0, Math.min(255, Number(channel)))).toString(16).padStart(2, '0')
  ).join('')}`;
}

/** Reconstruct effective palette values and retain any registered theme overrides. */
export function muiToHeadlampTheme(
  mui: MuiThemeSnapshot,
  name: string,
  registered?: RegisteredTheme
): HeadlampTheme {
  const colour = (value: string | undefined, fallback: string) =>
    normalizeImportedColour(value ?? fallback);
  const palette = mui.palette;
  const sidebar = palette.sidebar;
  const navbar = palette.navbar;
  const secondaryText = registered?.secondaryContrastText ?? palette.secondary?.contrastText;
  const terminal = registered?.terminal;

  return {
    name,
    base: palette.mode,
    primary: colour(registered?.primary, palette.primary.main),
    secondary: colour(registered?.secondary, palette.secondary?.main ?? palette.primary.main),
    ...(secondaryText ? { secondaryContrastText: normalizeImportedColour(secondaryText) } : {}),
    text: { primary: colour(registered?.text?.primary, palette.text.primary) },
    link: { color: colour(registered?.link?.color, palette.mode === 'dark' ? '#6CB6F2' : '#0078D4') },
    background: {
      default: colour(registered?.background?.default, palette.background.default),
      surface: colour(registered?.background?.surface, palette.background.paper),
      muted: colour(registered?.background?.muted, palette.background.muted ?? palette.background.paper),
    },
    sidebar: {
      background: colour(registered?.sidebar?.background, sidebar?.background ?? palette.background.paper),
      color: colour(registered?.sidebar?.color, sidebar?.color ?? palette.text.secondary),
      selectedBackground: colour(registered?.sidebar?.selectedBackground, sidebar?.selectedBackground ?? palette.primary.main),
      selectedColor: colour(registered?.sidebar?.selectedColor, sidebar?.selectedColor ?? palette.primary.main),
      actionBackground: colour(registered?.sidebar?.actionBackground, sidebar?.actionBackground ?? palette.primary.main),
    },
    navbar: {
      background: colour(registered?.navbar?.background, navbar?.background ?? palette.background.paper),
      color: colour(registered?.navbar?.color, navbar?.color ?? palette.text.primary),
      ...(registered?.navbar?.searchHint
        ? { searchHint: normalizeImportedColour(registered.navbar.searchHint) }
        : {}),
    },
    ...(terminal ? {
      terminal: {
        ...(terminal.background !== undefined ? { background: normalizeImportedColour(terminal.background) } : {}),
        ...(terminal.foreground !== undefined ? { foreground: normalizeImportedColour(terminal.foreground) } : {}),
        ...(terminal.cursor !== undefined ? { cursor: normalizeImportedColour(terminal.cursor) } : {}),
        ...(terminal.ansi ? {
          ansi: Object.fromEntries(Object.entries(terminal.ansi).map(([key, value]) => [
            key, normalizeImportedColour(value),
          ])),
        } : {}),
      },
    } : {}),
    fontFamily: registered?.fontFamily ?? [mui.typography.fontFamily ?? 'Overpass, sans-serif'],
    radius: registered?.radius ?? (typeof mui.shape.borderRadius === 'number' ? mui.shape.borderRadius : 4),
    buttonTextTransform: registered?.buttonTextTransform ?? 'uppercase',
  };
}
