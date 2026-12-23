import { darken, getContrastRatio, getLuminance, lighten, rgbToHex } from '@mui/material/styles';
import type { HeadlampTheme } from '../types/theme';

type Ansi = Required<NonNullable<NonNullable<HeadlampTheme['terminal']>['ansi']>>;

// Headlamp 0.47 reference palettes: frontend/src/components/common/xtermTheme.ts.
const DARK_ANSI: Ansi = {
  black: '#000000', red: '#ff6e67', green: '#5af78e', yellow: '#f3f99d',
  blue: '#57c7ff', magenta: '#ff77ff', cyan: '#9aedfe', white: '#eff0eb',
  brightBlack: '#686868', brightRed: '#ff5c57', brightGreen: '#5af78e',
  brightYellow: '#f3f99d', brightBlue: '#57c7ff', brightMagenta: '#ff6ac1',
  brightCyan: '#9aedfe', brightWhite: '#ffffff',
};
const LIGHT_ANSI: Ansi = {
  black: '#2e3436', red: '#cc0000', green: '#4e9a06', yellow: '#c4a000',
  blue: '#3465a4', magenta: '#75507b', cyan: '#06989a', white: '#888a85',
  brightBlack: '#555753', brightRed: '#ef2929', brightGreen: '#73d216',
  brightYellow: '#c4a000', brightBlue: '#729fcf', brightMagenta: '#ad7fa8',
  brightCyan: '#34e2e2', brightWhite: '#2e3436',
};

function isHex(value: string): boolean {
  return /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);
}

export function searchHintColor(theme: HeadlampTheme): string {
  return theme.navbar.searchHint ?? (theme.base === 'dark' ? 'rgba(255, 255, 255, 0.7)' : '#74747B');
}

/** Composite Headlamp's translucent dark default over the search input background. */
export function searchHintContrastColor(theme: HeadlampTheme): string | undefined {
  if (theme.navbar.searchHint !== undefined) return theme.navbar.searchHint;
  if (theme.base !== 'dark') return '#74747B';
  const background = theme.background.default;
  if (!isHex(background)) return undefined;
  const hex = background.length === 4
    ? background.slice(1).split('').map(char => char + char).join('')
    : background.slice(1);
  return `#${[0, 2, 4].map(index =>
    Math.round(255 * 0.7 + parseInt(hex.slice(index, index + 2), 16) * 0.3)
      .toString(16).padStart(2, '0')
  ).join('')}`;
}

export function terminalColors(theme: HeadlampTheme): {
  background: string;
  foreground: string;
  cursor: string;
  ansi: Ansi;
} | null {
  const override = theme.terminal;
  const background = override?.background ?? theme.background.muted ?? theme.background.default;
  const hasForeground = override?.foreground !== undefined;
  if (!isHex(background) || (!hasForeground && !isHex(theme.text.primary))) return null;

  const lightBackground = getLuminance(background) > 0.5;
  const fallbackText = lightBackground ? '#1f1f1f' : '#f5f5f5';
  let foreground = override?.foreground ?? theme.text.primary;
  if (!hasForeground && getContrastRatio(foreground, background) < 4.5) {
    foreground = fallbackText;
  }
  let cursor = override?.cursor ?? foreground;
  if (override?.cursor === undefined && isHex(cursor) && getContrastRatio(cursor, background) < 4.5) {
    cursor = fallbackText;
  }

  const reference = lightBackground ? LIGHT_ANSI : DARK_ANSI;
  const ansi = { ...reference };
  for (const key of Object.keys(ansi) as Array<keyof Ansi>) {
    const explicit = override?.ansi?.[key];
    if (explicit !== undefined) {
      ansi[key] = explicit;
      continue;
    }
    if (getContrastRatio(reference[key], background) < 2.5) {
      let adjusted = reference[key];
      for (let amount = 0.1; amount <= 0.9; amount += 0.1) {
        adjusted = lightBackground ? darken(reference[key], amount) : lighten(reference[key], amount);
        if (getContrastRatio(adjusted, background) >= 2.5) break;
      }
      ansi[key] = adjusted.startsWith('rgb') ? rgbToHex(adjusted) : adjusted;
    }
  }
  return { background, foreground, cursor, ansi };
}
