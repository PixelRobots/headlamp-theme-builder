import { describe, expect, it, vi } from 'vitest';
import catppuccin from '../../library/themes/catppuccin-inspired.json';
import nightOwl from '../../library/themes/night-owl-inspired.json';
import tokyoNight from '../../library/themes/tokyo-night-inspired.json';
import { completeTheme, defaultDark, defaultLight } from '../../src/defaults/defaultTheme';
import { themeLibrary } from '../../src/library/themeLibrary';
import {
  CLUSTER_SOURCE_CSS,
  CLUSTER_SOURCE_STYLE_ID,
  installClusterSourceStyles,
} from '../../src/utils/clusterSourceStyles';
import { contrastRatio } from '../../src/utils/contrast';
import { generateCompiledMainJs, generateIndexTsx } from '../../src/utils/generateCode';
import { searchHintColor, searchHintContrastColor, terminalColors } from '../../src/utils/headlampFallbacks';
import { muiToHeadlampTheme } from '../../src/utils/muiToHeadlampTheme';
import { decodeSharedThemeState, encodeSharedThemeState } from '../../src/utils/shareTheme';
import { getImportedLibraryEntry, getImportedThemes, normalizeThemeImportUrl } from '../../src/utils/themeImport';
import { themeToMui } from '../../src/utils/themeToMui';
import { validateTheme, validateThemesForUse } from '../../src/utils/themeValidation';

describe('theme import URLs', () => {
  it('converts GitHub blob URLs to raw JSON URLs', () => {
    expect(
      normalizeThemeImportUrl(
        'https://github.com/PixelRobots/headlamp-theme-builder/blob/main/src/library/themes/pixelrobots.json'
      )
    ).toEqual({
      url: 'https://raw.githubusercontent.com/PixelRobots/headlamp-theme-builder/main/src/library/themes/pixelrobots.json',
      wasConverted: true,
    });
  });

  it('keeps raw URLs unchanged', () => {
    expect(
      normalizeThemeImportUrl(
        'https://raw.githubusercontent.com/PixelRobots/headlamp-theme-builder/main/src/library/themes/pixelrobots.json'
      )
    ).toEqual({
      url: 'https://raw.githubusercontent.com/PixelRobots/headlamp-theme-builder/main/src/library/themes/pixelrobots.json',
      wasConverted: false,
    });
  });

  it('rejects GitHub URLs that do not point to JSON files', () => {
    expect(() =>
      normalizeThemeImportUrl(
        'https://github.com/PixelRobots/headlamp-theme-builder/blob/main/README.md'
      )
    ).toThrow('That GitHub URL does not point to a JSON file.');
  });
});

describe('theme library imports', () => {
  it('preserves adaptive logos when importing source JSON into the library', () => {
    const logos = { lightLarge: 'data:image/png;base64,bGlnaHQ=' };
    const imported = getImportedLibraryEntry({
      version: 1,
      themes: [defaultLight],
      logoDataUrl: 'data:image/png;base64,ZGVmYXVsdA==',
      logoVariants: logos,
    });
    expect(imported.logoDataUrl).toBe('data:image/png;base64,ZGVmYXVsdA==');
    expect(imported.logoVariants).toEqual(logos);
  });
  it('marks imported library entries as imported even when they already have tags', () => {
    const entry = getImportedLibraryEntry({
      id: 'custom',
      name: 'Custom',
      description: 'Custom library entry.',
      tags: ['dark', 'team'],
      themes: [
        {
          ...defaultDark,
          name: 'Custom Dark',
          base: 'dark',
        },
      ],
    });

    expect(entry.tags).toEqual(['imported', 'dark', 'team']);
  });
});

describe('theme validation', () => {
  it('checks derived terminal colours and search hints against their effective backgrounds', () => {
    const theme = {
      ...defaultDark,
      background: { ...defaultDark.background, default: '#ffffff', muted: '#101020' },
      text: { primary: '#101020' },
      navbar: { background: '#000000', color: '#ffffff' },
      terminal: { foreground: '#101020', ansi: { green: '#101020' } },
    };
    const warnings = validateThemesForUse([theme]).warnings;
    expect(warnings).toContain('Dark (dark): navbar search hint against search background is 1.0:1; recommended minimum is 3:1.');
    expect(warnings).toContain('Dark (dark): terminal text against terminal background is 1.0:1; recommended minimum is 4.5:1.');
    expect(warnings).toContain('Dark (dark): ANSI green against terminal background is 1.0:1; recommended minimum is 3:1.');
  });
  it('keeps secondary text readable across bundled and public templates', () => {
    const themes = [
      ...themeLibrary.flatMap(entry => entry.themes),
      ...catppuccin.themes,
      ...nightOwl.themes,
      ...tokyoNight.themes,
    ];
    for (const theme of themes) {
      const foreground = 'secondaryContrastText' in theme ? theme.secondaryContrastText : '#000000';
      expect(contrastRatio(foreground ?? '#000000', theme.secondary), theme.name).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('validates and previews Headlamp secondary contrast text', () => {
    const theme = { ...defaultDark, secondary: '#111111', secondaryContrastText: '#ffffff' };
    expect(themeToMui(theme).palette.secondary.contrastText).toBe('#ffffff');
    expect(validateTheme({ ...theme, secondaryContrastText: 'wrong' }).errors)
      .toContain('Theme.secondaryContrastText must be a hex colour when set.');
    expect(validateThemesForUse([{ ...theme, secondaryContrastText: '#111111' }]).warnings)
      .toContain('Dark (dark): secondary text against secondary background is 1.0:1; recommended minimum is 4.5:1.');
    expect(themeToMui({ ...theme, secondaryContrastText: undefined }).palette.secondary.contrastText)
      .toBe('#000000');
  });
  it('does not warn for the default starter themes', () => {
    const result = validateThemesForUse([defaultLight, defaultDark]);

    expect(result.errors).toEqual([]);
    expect(result.warnings).toEqual([]);
  });

  it('warns when terminal ANSI colours have low contrast', () => {
    const result = validateThemesForUse([
      {
        ...defaultDark,
        name: 'Low ANSI',
        terminal: {
          ...defaultDark.terminal,
          background: '#101010',
          ansi: {
            ...defaultDark.terminal?.ansi,
            black: '#101010',
          },
        },
      },
    ]);

    expect(result.warnings).toContain(
      'Low ANSI (dark): ANSI black against terminal background is 1.0:1; recommended minimum is 3:1.'
    );
  });
});

describe('current theme imports', () => {
  it('retains absent or partial terminal overrides when restoring or importing', () => {
    const absent = { ...defaultDark };
    delete absent.terminal;
    const partial = { ...defaultDark, terminal: { ansi: { green: '#55aa77' } } };
    for (const theme of [absent, partial]) {
      expect(completeTheme(theme, true).terminal).toEqual(theme.terminal);
      expect(getImportedThemes(theme)[0].terminal).toEqual(theme.terminal);
      expect(getImportedLibraryEntry(theme).themes[0].terminal).toEqual(theme.terminal);
    }
  });
  it('retains an absent search hint when restoring or importing', () => {
    const theme = { ...defaultDark, navbar: { ...defaultDark.navbar } };
    delete theme.navbar.searchHint;
    expect(completeTheme(theme, true).navbar.searchHint).toBeUndefined();
    expect(getImportedThemes(theme)[0].navbar.searchHint).toBeUndefined();
    expect(getImportedLibraryEntry(theme).themes[0].navbar.searchHint).toBeUndefined();
  });
  it('preserves registered settings and uses effective palette fallbacks', () => {
    const palette = {
      mode: 'dark' as const,
      primary: { main: '#aaaaaa' },
      secondary: { main: '#222222', contrastText: '#ffffff' },
      text: { primary: '#eeeeee', secondary: '#cccccc' },
      background: { default: '#111111', paper: '#222222', muted: '#333333' },
      sidebar: {
        background: '#123456',
        color: '#eeeeee',
        selectedBackground: '#444444',
        selectedColor: '#dddddd',
        actionBackground: '#555555',
      },
      navbar: { background: '#234567', color: '#ffffff' },
    };
    const imported = muiToHeadlampTheme(
      { palette, typography: { fontFamily: 'fallback' }, shape: { borderRadius: 4 } },
      'Imported',
      {
        link: { color: '#ff00ff' },
        sidebar: { selectedColor: '#fedcba' },
        navbar: { searchHint: '#abcdef' },
        terminal: { foreground: 'rgb(12, 34, 56)', ansi: { red: '#aabbcc' } },
        fontFamily: ['Inter', 'sans-serif'],
        radius: 11,
        buttonTextTransform: 'none',
      }
    );
    expect(imported.base).toBe('dark');
    expect(imported.background.muted).toBe('#333333');
    expect(imported.sidebar).toEqual({ ...palette.sidebar, selectedColor: '#fedcba' });
    expect(imported.navbar).toEqual({ ...palette.navbar, searchHint: '#abcdef' });
    expect(imported.link.color).toBe('#ff00ff');
    expect(imported.terminal).toEqual({ foreground: '#0c2238', ansi: { red: '#aabbcc' } });
    expect(imported.fontFamily).toEqual(['Inter', 'sans-serif']);
    expect(imported.radius).toBe(11);
    expect(imported.buttonTextTransform).toBe('none');
    expect(validateThemesForUse([imported]).errors).toEqual([]);
  });

  it('does not silently turn translucent colours into opaque colours', () => {
    const imported = muiToHeadlampTheme(
      {
        palette: {
          mode: 'light',
          primary: { main: '#111111' },
          text: { primary: '#111111', secondary: '#222222' },
          background: { default: '#ffffff', paper: '#ffffff' },
        },
        typography: {},
        shape: { borderRadius: 4 },
      },
      'Imported',
      { navbar: { color: 'rgba(0, 0, 0, 0.5)' } }
    );
    expect(imported.navbar.color).toBe('rgba(0, 0, 0, 0.5)');
    expect(imported.terminal).toBeUndefined();
    expect(validateThemesForUse([imported]).errors).toContain(
      'Imported (light).navbar.color must be a hex colour.'
    );
  });

  it('normalizes MUI rgb colours to hex colours', () => {
    const imported = muiToHeadlampTheme(
      {
        palette: {
          mode: 'dark',
          primary: {
            main: 'rgb(81, 177, 72)',
            contrastText: 'rgb(255 255 255)',
          },
          secondary: {
            main: 'rgba(192, 255, 217, 1)',
          },
          text: {
            primary: 'rgb(250, 249, 248)',
            secondary: 'rgb(205 205 205 / 1)',
          },
          background: {
            default: 'rgb(20, 20, 36)',
            paper: '#1b1a31',
          },
        },
        typography: {
          fontFamily: 'Roboto',
        },
        shape: {
          borderRadius: 8,
        },
      },
      'Imported'
    );

    expect(imported.primary).toBe('#51b148');
    expect(imported.secondary).toBe('#c0ffd9');
    expect(imported.sidebar.color).toBe('#cdcdcd');
    expect(imported.navbar.searchHint).toBeUndefined();
    expect(validateThemesForUse([imported]).errors).toEqual([]);
  });

  describe('Headlamp 0.47 link colours', () => {
    it('previews and validates the effective link colour without changing the configured value', () => {
      const dark = { ...defaultDark, link: { color: '#292827' } };
      const light = { ...defaultLight, link: { color: '#ffffff' } };
      expect(themeToMui(dark).components?.MuiLink?.styleOverrides?.root).toEqual({ color: '#6CB6F2' });
      expect(themeToMui(light).components?.MuiLink?.styleOverrides?.root).toEqual({ color: '#ffffff' });
      expect(validateThemesForUse([dark]).warnings.some(w => w.includes('link colour'))).toBe(false);
      expect(validateThemesForUse([light]).warnings.some(w => w.includes('link colour'))).toBe(true);
      expect(dark.link.color).toBe('#292827');
    });
  });
});

describe('shared theme links', () => {
  it('preserves automatic search hints in new links', () => {
    const theme = { ...defaultDark, navbar: { ...defaultDark.navbar } };
    delete theme.navbar.searchHint;
    const encoded = encodeSharedThemeState({ active: 'dark', themes: [theme] });
    expect(decodeSharedThemeState(encoded).themes[0].navbar.searchHint).toBeUndefined();
  });
  it('preserves absent and partial terminal overrides in new links', () => {
    const absent = { ...defaultDark };
    delete absent.terminal;
    const partial = { ...defaultDark, terminal: { ansi: { green: '#55aa77' } } };
    for (const theme of [absent, partial]) {
      const encoded = encodeSharedThemeState({ active: 'dark', themes: [theme] });
      expect(decodeSharedThemeState(encoded).themes[0].terminal).toEqual(theme.terminal);
    }
  });

  describe('Headlamp 0.47 automatic colours', () => {
    it('uses the search field background for the translucent dark hint', () => {
      const dark = { ...defaultDark, navbar: { ...defaultDark.navbar }, background: { ...defaultDark.background, default: '#000000' } };
      delete dark.navbar.searchHint;
      expect(searchHintColor(dark)).toBe('rgba(255, 255, 255, 0.7)');
      expect(searchHintContrastColor(dark)).toBe('#b3b3b3');
      const light = { ...defaultLight, navbar: { ...defaultLight.navbar } };
      delete light.navbar.searchHint;
      expect(searchHintColor(light)).toBe('#74747B');
      expect(searchHintContrastColor(light)).toBe('#74747B');
    });

    it('derives terminal colours from actual background luminance and keeps explicit overrides', () => {
      const dark = {
        ...defaultLight,
        text: { primary: '#101020' },
        background: { ...defaultLight.background, muted: '#101020' },
        terminal: { ansi: { green: '#55aa77' } },
      };
      const derived = terminalColors(dark);
      expect(derived).toMatchObject({
        background: '#101020', foreground: '#f5f5f5', cursor: '#f5f5f5',
        ansi: { black: '#666666', green: '#55aa77', red: '#ff6e67' },
      });
      const light = {
        ...defaultDark,
        text: { primary: '#ffffff' },
        background: { ...defaultDark.background, muted: '#ffffff' },
        terminal: { cursor: '#123456', ansi: { red: '#ff00ff' } },
      };
      expect(terminalColors(light)).toMatchObject({
        background: '#ffffff', foreground: '#1f1f1f', cursor: '#123456',
        ansi: { black: '#2e3436', red: '#ff00ff' },
      });
      expect(terminalColors({ ...dark, background: { ...dark.background, muted: 'invalid' } })).toBeNull();
    });
  });
  it('round trips shared theme state', () => {
    const customDark = {
      ...defaultDark,
      name: 'Custom Dark',
      primary: '#ffea00',
      secondaryContrastText: '#eeeeee',
      sidebar: {
        ...defaultDark.sidebar,
        selectedColor: '#101010',
      },
    };
    const encoded = encodeSharedThemeState({
      active: 'dark',
      themes: [customDark],
    });

    expect(decodeSharedThemeState(encoded)).toEqual({
      version: 2,
      active: 'dark',
      themes: [customDark],
    });
    expect(encoded.length).toBeLessThan(160);
  });

  it('preserves the Headlamp black fallback for themes without secondary text', () => {
    const theme = { ...defaultDark };
    delete theme.secondaryContrastText;
    const encoded = encodeSharedThemeState({ active: 'dark', themes: [theme] });
    expect(decodeSharedThemeState(encoded).themes[0].secondaryContrastText).toBeUndefined();
  });
});

describe('Headlamp cluster source compatibility', () => {
      it('targets cluster source captions without affecting other sidebar text', () => {
        const container = document.createElement('div');
        container.innerHTML = `
          <div class="MuiListItemButton-root Mui-selected">
            <div class="MuiListItemText-secondary">
              <div><span class="MuiTypography-caption">cluster</span><span class="MuiTypography-caption">Kubeconfig</span></div>
              <span class="MuiTypography-caption">other</span>
            </div>
          </div>
          <span class="MuiTypography-caption">outside</span>
        `;
        const selector = CLUSTER_SOURCE_CSS.split(' {')[0];
        expect(Array.from(container.querySelectorAll(selector), el => el.textContent)).toEqual([
          'Kubeconfig',
        ]);
      });

      it('installs the same style once for the builder and generated plugins', () => {
        document.getElementById(CLUSTER_SOURCE_STYLE_ID)?.remove();
        installClusterSourceStyles();
        const registerAppTheme = vi.fn();
        const runPlugin = new Function(
          'module',
          'exports',
          'require',
          generateCompiledMainJs([{ ...defaultDark, name: 'Custom Dark' }])
        );
        runPlugin({ exports: {} }, {}, () => ({ registerAppTheme }));
        expect(registerAppTheme).toHaveBeenCalledOnce();
        expect(document.querySelectorAll(`#${CLUSTER_SOURCE_STYLE_ID}`)).toHaveLength(1);
        expect(document.getElementById(CLUSTER_SOURCE_STYLE_ID)?.textContent).toBe(CLUSTER_SOURCE_CSS);
        expect(generateIndexTsx()).toContain(JSON.stringify(CLUSTER_SOURCE_CSS));
        document.getElementById(CLUSTER_SOURCE_STYLE_ID)?.remove();
        runPlugin({ exports: {} }, {}, () => ({ registerAppTheme }));
        expect(document.getElementById(CLUSTER_SOURCE_STYLE_ID)?.textContent).toBe(CLUSTER_SOURCE_CSS);
        document.getElementById(CLUSTER_SOURCE_STYLE_ID)?.remove();
      });
});
