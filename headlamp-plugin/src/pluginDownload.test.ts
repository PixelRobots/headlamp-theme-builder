import { describe, expect, it, vi } from 'vitest';
import { defaultDark, defaultLight } from '../../src/defaults/defaultTheme';
import { generateCompiledMainJs } from '../../src/utils/generateCode';
import { selectLogo } from '../../src/utils/logos';
import { selectDownloadThemes } from '../../src/utils/pluginDownload';
import { getImportedLogoVariants } from '../../src/utils/themeImport';
import { customThemeNames } from '../../src/utils/themeNames';

describe('plugin download theme selection', () => {
  it('exports the chosen library theme rather than an unrelated builder theme', () => {
    const libraryTheme = { ...defaultDark, name: 'Library Dark' };
    const selected = selectDownloadThemes([libraryTheme], libraryTheme, false);
    const registerAppTheme = vi.fn();
    const runPlugin = new Function(
      'module',
      'exports',
      'require',
      generateCompiledMainJs(selected)
    );
    runPlugin({ exports: {} }, {}, () => ({ registerAppTheme }));
    expect(registerAppTheme).toHaveBeenCalledWith(libraryTheme);
  });

  it('exports both variants or the explicitly chosen single variant', () => {
    const light = { ...defaultLight, name: 'Library Light' };
    const dark = { ...defaultDark, name: 'Library Dark' };
    expect(selectDownloadThemes([light, dark], dark, true)).toEqual([light, dark]);
    expect(selectDownloadThemes([light, dark], dark, false)).toEqual([dark]);
    expect(selectDownloadThemes([light, dark], light, false)).toEqual([light]);
  });

  it('registers edited starter themes under custom names without overwriting built-ins', () => {
    const editedLight = { ...defaultLight, primary: '#123456' };
    const editedDark = { ...defaultDark, primary: '#654321' };
    const registerAppTheme = vi.fn();
    const runPlugin = new Function(
      'module',
      'exports',
      'require',
      generateCompiledMainJs([editedLight, editedDark])
    );
    runPlugin({ exports: {} }, {}, () => ({ registerAppTheme }));
    expect(registerAppTheme.mock.calls.map(([theme]) => [theme.name, theme.primary])).toEqual([
      ['My Light Theme', '#123456'],
      ['My Dark Theme', '#654321'],
    ]);
  });

  it('avoids collisions with existing custom theme names', () => {
    expect(customThemeNames([
      defaultLight,
      { ...defaultDark, name: 'My Light Theme' },
    ]).map(theme => theme.name)).toEqual(['My Light Theme 2', 'My Light Theme']);
  });

  it('only marks the chosen registered variant as the optional default', () => {
    const registerAppTheme = vi.fn();
    const run = (index?: number) => {
      const code = generateCompiledMainJs([defaultLight, defaultDark], null, index);
      new Function('module', 'exports', 'require', code)(
        { exports: {} }, {}, () => ({ registerAppTheme })
      );
    };
    run(1);
    expect(registerAppTheme.mock.calls.map(([theme, options]) => [theme.name, options.default]))
      .toEqual([['My Light Theme', false], ['My Dark Theme', true]]);
    registerAppTheme.mockClear();
    run();
    expect(registerAppTheme.mock.calls.every(call => call.length === 1)).toBe(true);
    expect(() => run(2)).toThrow('must be included');
  });

  it('round-trips adaptive logos and uses the same fallback in generated plugins', () => {
    const variants = {
      lightLarge: 'data:image/png;base64,bGlnaHQ=',
      darkSmall: 'data:image/png;base64,ZGFyaw==',
    };
    const fallback = 'data:image/png;base64,ZmFsbGJhY2s=';
    expect(getImportedLogoVariants({ logoVariants: variants })).toEqual(variants);
    expect(getImportedLogoVariants({ logoDataUrl: fallback })).toEqual({});
    expect(() => getImportedLogoVariants({ logoVariants: { darkSmall: 42 } })).toThrow(/Invalid/);
    const registerAppLogo = vi.fn();
    const createElement = vi.fn((_tag, props) => props);
    const code = generateCompiledMainJs([defaultLight], fallback, undefined, variants);
    new Function('module', 'exports', 'require', code)(
      { exports: {} }, {}, () => ({ registerAppTheme: vi.fn(), registerAppLogo, React: { createElement } })
    );
    const Logo = registerAppLogo.mock.calls[0][0];
    for (const mode of ['light', 'dark'] as const) {
      for (const size of ['small', 'large'] as const) {
        expect(Logo({ themeName: mode, logoType: size }).src)
          .toBe(selectLogo(fallback, variants, mode, size));
      }
    }
    expect(selectLogo(null, variants, 'dark', 'large')).toBe(variants.darkSmall);
  });
});
