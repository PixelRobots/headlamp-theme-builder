import { describe, expect, it, vi } from 'vitest';
import { defaultDark, defaultLight } from '../../src/defaults/defaultTheme';
import {
  getSavedQuickSwapThemes,
  preserveQuickSwapThemes,
  quickSwapPairError,
  quickSwapPolicyError,
  selectTheme,
  setQuickSwapPair,
  themeSelectionError,
} from './quickSwap';

const light = { ...defaultLight, name: 'Custom Light' };
const dark = { ...defaultDark, name: 'Custom Dark' };

describe('quick-swap setup', () => {
  it('refuses locked or unsupported Headlamp settings', () => {
    expect(quickSwapPolicyError({ config: {} })).toMatch(/0\.47/);
    expect(quickSwapPolicyError({ config: { forceTheme: 'Locked' }, adminSettings: { display: {} } }))
      .toMatch(/administrator/);
    for (const display of ['hidden', 'disabled']) {
      expect(quickSwapPolicyError({ config: {}, adminSettings: { display: { theme: display } } }))
        .toMatch(/administrator/);
    }
    expect(quickSwapPolicyError({ config: {}, adminSettings: { display: {} } })).toBeNull();
  });

  it('requires valid, differently named custom light and dark themes', () => {
    expect(quickSwapPairError(light, dark)).toBeNull();
    expect(quickSwapPairError(defaultLight, dark)).toMatch(/custom names/);
    expect(quickSwapPairError(light, { ...dark, name: light.name })).toMatch(/custom names/);
    expect(quickSwapPairError(light, { ...dark, base: 'light' })).toMatch(/one light and one dark/);
    expect(quickSwapPairError(light, { ...dark, primary: 'invalid' })).toMatch(/hex colour/);
  });

  it('blocks locked selections without requiring 0.47 settings on older versions', () => {
    expect(themeSelectionError({})).toBeNull();
    expect(themeSelectionError({ config: { forceTheme: 'Locked' } })).toMatch(/administrator/);
    expect(themeSelectionError({ adminSettings: { display: { theme: 'disabled' } } }))
      .toMatch(/administrator/);
  });

  it('records an explicit selection and follows Headlamp quick-swap preferences', () => {
    localStorage.clear();
    localStorage.setItem('headlampAutomaticThemePreference', light.name);
    localStorage.setItem('headlampSystemThemePreference', light.name);
    selectTheme(light);
    expect(localStorage.getItem('headlampThemePreference')).toBe(light.name);
    expect(localStorage.getItem('headlampAutomaticThemePreference')).toBeNull();
    expect(localStorage.getItem('headlampSystemThemePreference')).toBeNull();
    expect(localStorage.getItem('headlampPreferredLightTheme')).toBe(light.name);
    localStorage.setItem('headlampRememberThemeChoices', 'false');
    selectTheme(dark);
    expect(localStorage.getItem('headlampPreferredDarkTheme')).toBeNull();
    localStorage.setItem('headlampFollowSystemAppearance', 'true');
    selectTheme(dark);
    expect(localStorage.getItem('headlampPreferredDarkTheme')).toBe(dark.name);
    localStorage.clear();
  });

  it('sets the fixed pair without changing the quick-swap or system switches', () => {
    localStorage.setItem('headlampQuickSwapEnabled', 'false');
    localStorage.setItem('headlampFollowSystemAppearance', 'true');
    const listener = vi.fn();
    window.addEventListener('headlamp:quick-swap-settings-changed', listener);
    setQuickSwapPair(light, dark);
    expect(localStorage.getItem('headlampPreferredLightTheme')).toBe('Custom Light');
    expect(localStorage.getItem('headlampPreferredDarkTheme')).toBe('Custom Dark');
    expect(localStorage.getItem('headlampRememberThemeChoices')).toBe('false');
    expect(localStorage.getItem('headlampQuickSwapEnabled')).toBe('false');
    expect(localStorage.getItem('headlampFollowSystemAppearance')).toBe('true');
    expect(listener).toHaveBeenCalledOnce();
    window.removeEventListener('headlamp:quick-swap-settings-changed', listener);
    for (const key of [
      'headlampPreferredLightTheme',
      'headlampPreferredDarkTheme',
      'headlampRememberThemeChoices',
      'headlampQuickSwapEnabled',
      'headlampFollowSystemAppearance',
      'headlamp-theme-builder-quick-swap-themes',
    ]) localStorage.removeItem(key);
  });

  it('preserves selected builder themes when another library theme is applied', () => {
    setQuickSwapPair(light, dark);
    const otherLight = { ...light, name: 'Other Light' };
    const otherDark = { ...dark, name: 'Other Dark' };
    preserveQuickSwapThemes({ lightTheme: light, darkTheme: dark }, {
      lightTheme: otherLight,
      darkTheme: otherDark,
    });
    expect(getSavedQuickSwapThemes()).toEqual([light, dark]);
    localStorage.setItem('headlampPreferredDarkTheme', 'Other Dark');
    expect(getSavedQuickSwapThemes()).toEqual([light]);
    for (const key of [
      'headlampPreferredLightTheme',
      'headlampPreferredDarkTheme',
      'headlampRememberThemeChoices',
      'headlamp-theme-builder-quick-swap-themes',
    ]) localStorage.removeItem(key);
  });

  it('migrates existing preferred themes and updates matching edited themes', () => {
    localStorage.setItem('headlampPreferredLightTheme', light.name);
    localStorage.setItem('headlampPreferredDarkTheme', dark.name);
    const editedLight = { ...light, primary: '#123456' };
    preserveQuickSwapThemes({ lightTheme: light, darkTheme: dark }, {
      lightTheme: editedLight,
      darkTheme: { ...dark, name: 'Other Dark' },
    });
    expect(getSavedQuickSwapThemes()).toEqual([editedLight, dark]);
    for (const key of [
      'headlampPreferredLightTheme',
      'headlampPreferredDarkTheme',
      'headlamp-theme-builder-quick-swap-themes',
    ]) localStorage.removeItem(key);
  });
});
