import type { HeadlampTheme } from '../../src/types/theme';
import { validateTheme, validateThemesForUse } from '../../src/utils/themeValidation';

const RESERVED_NAMES = new Set(['Light', 'Dark', 'Theme Builder Light', 'Theme Builder Dark']);
const QUICK_SWAP_EVENT = 'headlamp:quick-swap-settings-changed';
const SAVED_PAIR_KEY = 'headlamp-theme-builder-quick-swap-themes';
const LIGHT_KEY = 'headlampPreferredLightTheme';
const DARK_KEY = 'headlampPreferredDarkTheme';

interface ThemePair {
  lightTheme?: HeadlampTheme;
  darkTheme?: HeadlampTheme;
}

function readSavedPair(): ThemePair {
  const raw = localStorage.getItem(SAVED_PAIR_KEY);
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error('Expected a theme pair object.');
    }
    const pair = value as ThemePair;
    for (const [theme, base] of [[pair.lightTheme, 'light'], [pair.darkTheme, 'dark']] as const) {
      if (theme !== undefined && (validateTheme(theme).errors.length || theme.base !== base)) {
        throw new Error(`Invalid saved ${base} theme.`);
      }
    }
    return pair;
  } catch (error) {
    console.error('Could not read saved quick-swap themes:', error);
    return {};
  }
}

export function getSavedQuickSwapThemes(): HeadlampTheme[] {
  const pair = readSavedPair();
  return [
    pair.lightTheme?.name === localStorage.getItem(LIGHT_KEY) ? pair.lightTheme : undefined,
    pair.darkTheme?.name === localStorage.getItem(DARK_KEY) ? pair.darkTheme : undefined,
  ].filter((theme): theme is HeadlampTheme => theme !== undefined);
}

export function preserveQuickSwapThemes(previous: ThemePair | null, next: ThemePair): void {
  const saved = readSavedPair();
  for (const [property, key] of [['lightTheme', LIGHT_KEY], ['darkTheme', DARK_KEY]] as const) {
    const preferredName = localStorage.getItem(key);
    const candidate = [next[property], previous?.[property], saved[property]]
      .find(theme => theme?.name === preferredName);
    if (candidate) saved[property] = candidate;
  }
  if (saved.lightTheme || saved.darkTheme) {
    localStorage.setItem(SAVED_PAIR_KEY, JSON.stringify(saved));
  }
}

export interface QuickSwapPolicyState {
  config?: { forceTheme?: string };
  adminSettings?: { display?: Record<string, string> } | null;
}

export function themeSelectionError(state: QuickSwapPolicyState): string | null {
  const display = state.adminSettings?.display?.theme;
  return state.config?.forceTheme || display === 'hidden' || display === 'disabled'
    ? 'Theme selection is locked by your administrator.'
    : null;
}

export function quickSwapPolicyError(state: QuickSwapPolicyState): string | null {
  if (!state.config || !state.adminSettings) {
    return 'Quick-swap setup requires Headlamp 0.47 or later.';
  }
  return themeSelectionError(state);
}

export function selectTheme(theme: HeadlampTheme): void {
  localStorage.setItem('headlampThemePreference', theme.name);
  localStorage.removeItem('headlampAutomaticThemePreference');
  localStorage.removeItem('headlampSystemThemePreference');

  const quickSwapEnabled = localStorage.getItem('headlampQuickSwapEnabled') !== 'false';
  const remember = localStorage.getItem('headlampRememberThemeChoices') !== 'false';
  const followSystem = localStorage.getItem('headlampFollowSystemAppearance') === 'true';
  if ((quickSwapEnabled && remember) || followSystem) {
    localStorage.setItem(theme.base === 'dark' ? DARK_KEY : LIGHT_KEY, theme.name);
    window.dispatchEvent(new Event(QUICK_SWAP_EVENT));
  }
}

export function quickSwapPairError(light: HeadlampTheme, dark: HeadlampTheme): string | null {
  if (light.base !== 'light' || dark.base !== 'dark') {
    return 'Quick swap needs one light and one dark theme.';
  }
  const error = validateThemesForUse([light, dark]).errors[0];
  if (error) return error;
  if (light.name === dark.name || RESERVED_NAMES.has(light.name) || RESERVED_NAMES.has(dark.name)) {
    return 'Give the light and dark themes different custom names before setting the quick-swap pair.';
  }
  return null;
}

export function setQuickSwapPair(light: HeadlampTheme, dark: HeadlampTheme): void {
  localStorage.setItem(SAVED_PAIR_KEY, JSON.stringify({ lightTheme: light, darkTheme: dark }));
  localStorage.setItem(LIGHT_KEY, light.name);
  localStorage.setItem(DARK_KEY, dark.name);
  localStorage.setItem('headlampRememberThemeChoices', 'false');
  window.dispatchEvent(new Event(QUICK_SWAP_EVENT));
}
