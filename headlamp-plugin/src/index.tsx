import ThemeBuilderLogoUrl from '@builder/../public/headlamp-theme-builder.png';
import HowToUseDialog from '@builder/components/HowToUseDialog';
import InstallInstructionsDialog from '@builder/components/InstallInstructionsDialog';
import PluginMetadataDialog from '@builder/components/PluginMetadataDialog';
import Preview from '@builder/components/Preview';
import SubmitToLibraryDialog from '@builder/components/SubmitToLibraryDialog';
import ThemeLibrary from '@builder/components/ThemeLibrary';
import ThemePanel from '@builder/components/ThemePanel';
import ThemeValidationSummary from '@builder/components/ThemeValidationSummary';
import WorkspaceControls, { type WorkspacePane } from '@builder/components/WorkspaceControls';
import { completeTheme, defaultDark, defaultLight } from '@builder/defaults/defaultTheme';
import { useUndoRedo } from '@builder/hooks/useUndoRedo';
import { themeLibrary, type ThemeLibraryEntry } from '@builder/library/themeLibrary';
import type { HeadlampTheme } from '@builder/types/theme';
import { installClusterSourceStyles } from '@builder/utils/clusterSourceStyles';
import {
  downloadPlugin,
  type PluginMetadata,
  slugify,
  type ThemeSourceMetadata,
} from '@builder/utils/generateCode';
import { type LogoVariants,readLogoVariants, selectLogo } from '@builder/utils/logos';
import { muiToHeadlampTheme } from '@builder/utils/muiToHeadlampTheme';
import { detectOS, pluginArchiveFormat } from '@builder/utils/os';
import { selectDownloadThemes } from '@builder/utils/pluginDownload';
import { customThemeNames } from '@builder/utils/themeNames';
import { validateThemesForUse } from '@builder/utils/themeValidation';
import {
  AppLogoProps,
  Headlamp,
  Plugin,
  registerAppLogo,
  registerAppTheme,
  registerRoute,
  registerSidebarEntry,
} from '@kinvolk/headlamp-plugin/lib';
import type { AppTheme } from '@kinvolk/headlamp-plugin/lib/lib/AppTheme';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import CssBaseline from '@mui/material/CssBaseline';
import FormControlLabel from '@mui/material/FormControlLabel';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { useTheme } from '@mui/material/styles';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useCallback, useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  getSavedQuickSwapThemes,
  preserveQuickSwapThemes,
  quickSwapPairError,
  quickSwapPolicyError,
  type QuickSwapPolicyState,
  selectTheme,
  setQuickSwapPair,
  themeSelectionError,
} from './quickSwap';

const APPLIED_THEME_STORAGE_KEY = 'headlamp-theme-builder-plugin-state';
const BUILDER_DRAFT_STORAGE_KEY = 'headlamp-theme-builder-draft-state';
const IMPORTED_LIBRARY_STORAGE_KEY = 'headlamp-theme-builder-imported-library';
const PUBLIC_LIBRARY_URL = 'https://pixelrobots.github.io/headlamp-theme-builder/library/index.json';
const THEME_PREFERENCE_KEY = 'headlampThemePreference';

const PLUGIN_NAME = 'headlamp-theme-builder';
const BUILT_IN_OR_LEGACY_DEFAULT_THEMES = new Set([
  'Light',
  'Dark',
  'Theme Builder Light',
  'Theme Builder Dark',
]);
interface BuilderPluginState {
  lightTheme: HeadlampTheme;
  darkTheme: HeadlampTheme;
  logoDataUrl: string | null;
  logoVariants: LogoVariants;
}

interface PendingPluginDownload {
  themes: HeadlampTheme[];
  singleTheme: HeadlampTheme;
  logoDataUrl: string | null;
  logoVariants: LogoVariants;
  initialName: string;
  source?: ThemeSourceMetadata;
}

function readThemeState(storageKey: string): BuilderPluginState | null {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return null;
  }

  try {
    const state = JSON.parse(raw) as BuilderPluginState;
    return {
      lightTheme: completeTheme(state.lightTheme, true),
      darkTheme: completeTheme(state.darkTheme, true),
      logoDataUrl: state.logoDataUrl ?? null,
      logoVariants: readLogoVariants(state.logoVariants),
    };
  } catch (error) {
    console.error(`Could not read theme state from ${storageKey}:`, error);
    return null;
  }
}

function readAppliedState(): BuilderPluginState | null {
  return readThemeState(APPLIED_THEME_STORAGE_KEY);
}

function readBuilderDraftState(): BuilderPluginState | null {
  return readThemeState(BUILDER_DRAFT_STORAGE_KEY);
}

function readImportedLibraryEntries(): ThemeLibraryEntry[] {
  const raw = localStorage.getItem(IMPORTED_LIBRARY_STORAGE_KEY);
  if (!raw) {
    return [];
  }

  try {
    const entries = JSON.parse(raw);
    return Array.isArray(entries) ? entries : [];
  } catch {
    return [];
  }
}

function ThemeBuilderLogo(props: AppLogoProps) {
  const state = readAppliedState();
  if (!state) {
    return null;
  }

  const { logoType, className, themeName } = props;
  const logo = selectLogo(state.logoDataUrl, state.logoVariants, themeName === 'dark' ? 'dark' : 'light', logoType === 'small' ? 'small' : 'large');
  if (!logo) return null;
  return (
    <img
      src={logo}
      alt="logo"
      className={className}
      style={{
        display: 'block',
        height: logoType === 'small' ? 28 : 32,
        maxWidth: logoType === 'small' ? 44 : 180,
        width: 'auto',
        objectFit: 'contain',
      }}
    />
  );
}

function registerStoredBuilderTheme() {
  getSavedQuickSwapThemes().forEach(theme => registerAppTheme(theme as AppTheme));
  const state = readAppliedState();
  if (!state) {
    return;
  }

  getCustomThemes([state.lightTheme, state.darkTheme]).forEach(theme =>
    registerAppTheme(theme as AppTheme)
  );

  if (selectLogo(state.logoDataUrl, state.logoVariants, 'light', 'large')) {
    registerAppLogo(ThemeBuilderLogo);
  }
}

function getCustomThemes(themes: HeadlampTheme[]) {
  return themes.filter(theme => !BUILT_IN_OR_LEGACY_DEFAULT_THEMES.has(theme.name));
}

function saveBuilderDraft(state: BuilderPluginState) {
  localStorage.setItem(BUILDER_DRAFT_STORAGE_KEY, JSON.stringify(state));
}

function saveAppliedTheme(state: BuilderPluginState, active: 'light' | 'dark') {
  const [lightTheme, darkTheme] = customThemeNames([state.lightTheme, state.darkTheme]);
  const appliedState = { ...state, lightTheme, darkTheme };
  preserveQuickSwapThemes(readAppliedState(), appliedState);
  localStorage.setItem(APPLIED_THEME_STORAGE_KEY, JSON.stringify(appliedState));

  getCustomThemes([appliedState.lightTheme, appliedState.darkTheme]).forEach(theme =>
    registerAppTheme(theme as AppTheme)
  );

  if (selectLogo(appliedState.logoDataUrl, appliedState.logoVariants, 'light', 'large')) {
    registerAppLogo(ThemeBuilderLogo);
  }

  selectTheme(active === 'light' ? appliedState.lightTheme : appliedState.darkTheme);
}

function resetBuilderTheme() {
  localStorage.removeItem(APPLIED_THEME_STORAGE_KEY);
  localStorage.removeItem(THEME_PREFERENCE_KEY);
  window.location.reload();
}

function ThemeBuilderPage() {
  const headlampTheme = useTheme();
  const registeredTheme = useSelector((state: { theme: { name: string; appThemes: AppTheme[] } }) =>
    state.theme.appThemes.find(theme => theme.name === state.theme.name)
  );
  const quickSwapPolicy = useSelector((state: QuickSwapPolicyState) => quickSwapPolicyError(state));
  const selectionError = useSelector((state: QuickSwapPolicyState) => themeSelectionError(state));
  const storedState = readBuilderDraftState();
  const initialSnapshot: BuilderPluginState = {
    lightTheme: storedState?.lightTheme ?? defaultLight,
    darkTheme: storedState?.darkTheme ?? defaultDark,
    logoDataUrl: storedState?.logoDataUrl ?? null,
    logoVariants: storedState?.logoVariants ?? {},
  };
  const {
    state: themeSnapshot,
    set: setThemeSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useUndoRedo<BuilderPluginState>(initialSnapshot);

  const lightTheme = themeSnapshot.lightTheme;
  const darkTheme = themeSnapshot.darkTheme;
  const logoDataUrl = themeSnapshot.logoDataUrl;
  const logoVariants = themeSnapshot.logoVariants;

  const setLightTheme = useCallback(
    (t: HeadlampTheme) => setThemeSnapshot({ ...themeSnapshot, lightTheme: t }),
    [themeSnapshot, setThemeSnapshot]
  );
  const setDarkTheme = useCallback(
    (t: HeadlampTheme) => setThemeSnapshot({ ...themeSnapshot, darkTheme: t }),
    [themeSnapshot, setThemeSnapshot]
  );
  const setLogoDataUrl = useCallback(
    (url: string | null) => setThemeSnapshot({ ...themeSnapshot, logoDataUrl: url }),
    [themeSnapshot, setThemeSnapshot]
  );
  const setLogoVariants = useCallback(
    (variants: LogoVariants) => setThemeSnapshot({ ...themeSnapshot, logoVariants: variants }),
    [themeSnapshot, setThemeSnapshot]
  );
  const [active, setActive] = useState<'light' | 'dark'>('light');
  const [pane, setPane] = useState<WorkspacePane>('editor');
  const [moreMenuAnchor, setMoreMenuAnchor] = useState<HTMLElement | null>(null);
  const [configureQuickSwap, setConfigureQuickSwap] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [installInstructionsOpen, setInstallInstructionsOpen] = useState(false);
  const [lastPluginFolderName, setLastPluginFolderName] = useState<string | undefined>(undefined);
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [view, setView] = useState<'builder' | 'library'>('builder');
  const [importedLibraryEntries, setImportedLibraryEntries] = useState<ThemeLibraryEntry[]>(
    readImportedLibraryEntries
  );
  const [pendingPluginDownload, setPendingPluginDownload] =
    useState<PendingPluginDownload | null>(null);

  const currentTheme = active === 'light' ? lightTheme : darkTheme;
  const setCurrentTheme = active === 'light' ? setLightTheme : setDarkTheme;
  const validationResult = validateThemesForUse([currentTheme]);
  const shellBackground = headlampTheme.palette.background.default;
  const panelBackground = headlampTheme.palette.background.paper;
  const borderColor = headlampTheme.palette.divider;
  const primary = headlampTheme.palette.primary.main;
  const primaryHover = headlampTheme.palette.primary.dark;
  const primaryContrast = headlampTheme.palette.getContrastText(primary);
  const subduedText = headlampTheme.palette.text.secondary;

  useEffect(() => {
    registerStoredBuilderTheme();
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') {
        e.preventDefault();
        undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key === 'y' || (e.shiftKey && e.key === 'z'))
      ) {
        e.preventDefault();
        redo();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo]);

  useEffect(() => {
    saveBuilderDraft(themeSnapshot);
  }, [themeSnapshot]);

  useEffect(() => {
    localStorage.setItem(IMPORTED_LIBRARY_STORAGE_KEY, JSON.stringify(importedLibraryEntries));
  }, [importedLibraryEntries]);

  function handleApply() {
    if (selectionError) {
      setStatus(selectionError);
      return;
    }
    if (validationResult.errors.length > 0) {
      setStatus(`Fix theme errors before applying: ${validationResult.errors[0]}`);
      return;
    }

    const [appliedLight, appliedDark] = customThemeNames([lightTheme, darkTheme]);
    if (configureQuickSwap) {
      const error = quickSwapPolicy ?? quickSwapPairError(appliedLight, appliedDark);
      if (error) {
        setStatus(error);
        return;
      }
    }

    try {
      saveAppliedTheme({ lightTheme: appliedLight, darkTheme: appliedDark, logoDataUrl, logoVariants }, active);
      if (configureQuickSwap) {
        setQuickSwapPair(appliedLight, appliedDark);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Could not apply theme settings: ${message}. Some settings may have been saved.`);
      return;
    }
    setStatus(`Applied ${active === 'light' ? appliedLight.name : appliedDark.name}. Reloading...`);
    window.setTimeout(() => window.location.reload(), 500);
  }

  function handleImportCurrentTheme() {
    const base = headlampTheme.palette.mode;
    const name = base === 'light' ? 'My Light Theme' : 'My Dark Theme';
    const imported = muiToHeadlampTheme(headlampTheme, name, registeredTheme);
    setThemeSnapshot({
      ...themeSnapshot,
      ...(base === 'light' ? { lightTheme: imported } : { darkTheme: imported }),
    });
    setActive(base);
    const errors = validateThemesForUse([imported]).errors;
    const source = registeredTheme
      ? `Imported current ${base} theme`
      : `Imported current ${base} palette only; the registered theme was unavailable`;
    setStatus(errors.length
      ? `${source}. Some colours need editing: ${errors[0]}`
      : `${source}. Logos are not imported.`);
  }

  async function handleDownloadPlugin() {
    const bothValidation = validateThemesForUse([lightTheme, darkTheme]);
    const singleValidation = validateThemesForUse([currentTheme]);
    if (singleValidation.errors.length > 0) {
      setStatus(`Fix theme errors before downloading: ${singleValidation.errors[0]}`);
      return;
    }
    const bothValid = bothValidation.errors.length === 0;

    setPendingPluginDownload({
      themes: bothValid ? [lightTheme, darkTheme] : [currentTheme],
      singleTheme: currentTheme,
      logoDataUrl,
      logoVariants,
      initialName: currentTheme.name,
      source: {
        name: currentTheme.name,
        source: 'builder',
      },
    });
  }

  function getLibraryThemes(
    entry: ThemeLibraryEntry,
    selectedTheme: HeadlampTheme | undefined,
    fallbackState: BuilderPluginState
  ) {
    const entryLight = entry.themes.find(theme => theme.base === 'light');
    const entryDark = entry.themes.find(theme => theme.base === 'dark');
    const preferredTheme = selectedTheme ?? entryDark ?? entryLight ?? entry.themes[0];
    const nextLightTheme = entryLight ?? fallbackState.lightTheme;
    const nextDarkTheme = entryDark ?? fallbackState.darkTheme;

    return {
      activeTheme: preferredTheme.base,
      lightTheme: nextLightTheme,
      darkTheme: nextDarkTheme,
    };
  }

  function loadLibraryEntry(entry: ThemeLibraryEntry) {
    const nextState = getLibraryThemes(entry, undefined, themeSnapshot);

    setThemeSnapshot({ lightTheme: nextState.lightTheme, darkTheme: nextState.darkTheme, logoDataUrl: entry.logoDataUrl ?? null, logoVariants: entry.logoVariants ?? {} });
    setActive(nextState.activeTheme);
    setView('builder');
  }

  function applyLibraryEntry(entry: ThemeLibraryEntry, selectedTheme?: HeadlampTheme) {
    if (selectionError) {
      setStatus(selectionError);
      return;
    }
    if (!entry.themes.length) {
      setStatus('This library entry does not contain a theme.');
      return;
    }
    const fallbackState = readAppliedState() ?? { lightTheme: defaultLight, darkTheme: defaultDark, logoDataUrl: null, logoVariants: {} };
    const nextState = getLibraryThemes(entry, selectedTheme, fallbackState);
    const nextBuilderState = {
      lightTheme: nextState.lightTheme,
      darkTheme: nextState.darkTheme,
      logoDataUrl: entry.logoDataUrl ?? null,
      logoVariants: entry.logoVariants ?? {},
    };

    try {
      saveAppliedTheme(nextBuilderState, nextState.activeTheme);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setStatus(`Could not apply theme settings: ${message}. Some settings may have been saved.`);
      return;
    }
    setStatus(`Applied ${entry.name}. Reloading...`);
    window.setTimeout(() => window.location.reload(), 500);
  }

  async function handleDownloadLibraryEntry(entry: ThemeLibraryEntry) {
    const singleTheme = entry.themes.find(theme => theme.base === 'dark') ?? entry.themes[0];
    if (!singleTheme) {
      setStatus('This library entry does not contain a theme.');
      return;
    }
    setPendingPluginDownload({
      themes: entry.themes,
      singleTheme,
      logoDataUrl: entry.logoDataUrl ?? null,
      logoVariants: entry.logoVariants ?? {},
      initialName: entry.name,
      source: getThemeSourceMetadata(entry),
    });
  }

  async function confirmPluginDownload(metadata: PluginMetadata, includeBothThemes: boolean, defaultTheme: boolean) {
    if (!pendingPluginDownload) {
      return;
    }

    const themes = selectDownloadThemes(
      pendingPluginDownload.themes, pendingPluginDownload.singleTheme, includeBothThemes
    );
    const folderName = slugify(metadata.name || themes[0]?.name || 'my-theme');
    const format = pluginArchiveFormat(detectOS());
    await downloadPlugin(
      themes,
      pendingPluginDownload.logoDataUrl,
      metadata,
      { source: pendingPluginDownload.source, format, logoVariants: pendingPluginDownload.logoVariants, defaultThemeIndex: defaultTheme ? themes.indexOf(pendingPluginDownload.singleTheme) : undefined }
    );
    setLastPluginFolderName(folderName);
    setPendingPluginDownload(null);
    setInstallInstructionsOpen(true);
  }

  return (
    <>
      <CssBaseline />
      <Box
        sx={{
          display: 'flex',
          flexDirection: 'column',
          height: '100%',
          minHeight: 0,
          overflow: 'hidden',
          bgcolor: shellBackground,
          containerType: 'inline-size',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            px: 2,
            py: 1,
            bgcolor: panelBackground,
            borderBottom: `1px solid ${borderColor}`,
            gap: 1,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 1, '@container (max-width: 800px)': { width: '100%' } }}>
            <Box
              component="img"
              src={ThemeBuilderLogoUrl}
              alt="Headlamp Theme Builder logo"
              sx={{
                width: 54,
                height: 42,
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: 'text.primary', fontSize: '0.95rem' }}>
              Headlamp Theme Builder
            </Typography>
          </Box>

          <Box sx={{ flex: 1, '@container (max-width: 800px)': { display: 'none' } }} />

          <Button
            variant="outlined"
            size="small"
            disabled={!canUndo}
            onClick={undo}
            sx={{
              borderColor,
              color: subduedText,
              '&:hover': { borderColor: primary, color: 'text.primary' },
              fontWeight: 700,
              fontSize: '0.78rem',
              minWidth: 0,
            }}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </Button>

          <Button
            variant="outlined"
            size="small"
            disabled={!canRedo}
            onClick={redo}
            sx={{
              borderColor,
              color: subduedText,
              '&:hover': { borderColor: primary, color: 'text.primary' },
              fontWeight: 700,
              fontSize: '0.78rem',
              minWidth: 0,
            }}
            title="Redo (Ctrl+Y)"
          >
            Redo
          </Button>

          <Button
            variant="outlined"
            size="small"
            onClick={handleApply}
            sx={{
              borderColor,
              color: 'text.primary',
              '&:hover': { borderColor: primary, color: primary },
              fontWeight: 700,
              fontSize: '0.78rem',
            }}
          >
            Apply to this Headlamp
          </Button>

          <Button
            variant="contained"
            size="small"
            onClick={handleDownloadPlugin}
            sx={{
              bgcolor: primary,
              color: primaryContrast,
              '&:hover': { bgcolor: primaryHover },
              fontWeight: 700,
              fontSize: '0.78rem',
            }}
          >
            Download plugin
          </Button>
          <Button size="small" onClick={event => setMoreMenuAnchor(event.currentTarget)}
            aria-haspopup="menu" aria-expanded={Boolean(moreMenuAnchor)}>
            More
          </Button>
          <Menu anchorEl={moreMenuAnchor} open={Boolean(moreMenuAnchor)} onClose={() => setMoreMenuAnchor(null)}>
            <MenuItem onClick={() => { setMoreMenuAnchor(null); handleImportCurrentTheme(); }}>Import current theme</MenuItem>
            <MenuItem onClick={() => { setMoreMenuAnchor(null); setSubmitDialogOpen(true); }}>Submit to library</MenuItem>
            <MenuItem onClick={() => { setMoreMenuAnchor(null); setHelpOpen(true); }}>Help</MenuItem>
            <MenuItem onClick={() => {
              setMoreMenuAnchor(null);
              if (selectionError) setStatus(selectionError);
              else resetBuilderTheme();
            }}>Reset applied</MenuItem>
          </Menu>
        </Box>

        <Box role="status" aria-live="polite">
          {status && <Typography component="div" variant="caption" sx={{ color: 'text.secondary', px: 2, py: 0.5 }}>{status}</Typography>}
        </Box>

        <Tabs
          value={view}
          onChange={(_, nextView: 'builder' | 'library') => setView(nextView)}
          sx={{
            px: 2,
            minHeight: 40,
            bgcolor: panelBackground,
            borderBottom: `1px solid ${borderColor}`,
            '& .MuiTab-root': {
              minHeight: 40,
              color: subduedText,
              fontWeight: 700,
              fontSize: '0.78rem',
            },
            '& .Mui-selected': {
              color: `${primary} !important`,
            },
            '& .MuiTabs-indicator': {
              bgcolor: primary,
            },
          }}
        >
          <Tab value="builder" label="Builder" />
          <Tab value="library" label="Library" />
        </Tabs>

        {view === 'builder' ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <WorkspaceControls active={active} onActiveChange={setActive} pane={pane} onPaneChange={setPane} />
            <Box sx={{ px: 2, bgcolor: panelBackground, flexShrink: 0 }}>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={configureQuickSwap}
                    disabled={Boolean(quickSwapPolicy)}
                    onChange={event => setConfigureQuickSwap(event.target.checked)}
                    size="small"
                  />
                }
                label="On apply, use these themes as the fixed quick-swap pair"
              />
              <Typography component="div" variant="caption" color="text.secondary">
                {quickSwapPolicy ?? 'Requires two differently named themes. Keeps your quick-swap and system appearance switches unchanged.'}
              </Typography>
            </Box>
          <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <Box
              sx={{
                width: 340,
                flexShrink: 0,
                height: '100%',
                bgcolor: panelBackground,
                borderRight: `1px solid ${borderColor}`,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                minHeight: 0,
                '@container (max-width: 800px)': { width: '100%', display: pane === 'editor' ? 'flex' : 'none' },
              }}
            >
              <ThemePanel
                theme={currentTheme}
                onChange={setCurrentTheme}
                logoDataUrl={logoDataUrl}
                onLogoChange={setLogoDataUrl}
                logoVariants={logoVariants}
                onLogoVariantsChange={setLogoVariants}
                onHighlightPath={setHighlightedPath}
              />
            </Box>

            <Box
              sx={{
                flex: 1,
                p: 3,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                bgcolor: shellBackground,
                minWidth: 0,
                minHeight: 0,
                '@container (max-width: 800px)': { display: pane === 'preview' ? 'flex' : 'none', p: 1.5 },
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  color: 'text.secondary',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontSize: '0.68rem',
                }}
              >
                Live preview - {active} theme
              </Typography>
              <Typography variant="caption" sx={{ display: 'none', color: 'text.secondary', '@container (max-width: 800px)': { display: 'block' } }}>
                Scroll horizontally to explore the preview.
              </Typography>
              <ThemeValidationSummary result={validationResult} />
              <Box tabIndex={0} role="region" aria-label="Live preview, scroll horizontally"
                sx={{ flex: 1, minHeight: 0, overflowX: 'auto', overflowY: 'hidden' }}>
                <Box sx={{ height: '100%', minWidth: 650 }}>
                  <Preview theme={currentTheme} logoDataUrl={logoDataUrl} logoVariants={logoVariants} highlightedPath={highlightedPath} />
                </Box>
              </Box>
            </Box>
          </Box>
          </Box>
        ) : (
          <Box
            sx={{
              flex: 1,
              minHeight: 0,
              overflow: 'hidden',
              bgcolor: shellBackground,
            }}
          >
            <ThemeLibrary
              entries={[...themeLibrary, ...importedLibraryEntries]}
              onApply={applyLibraryEntry}
              onEdit={loadLibraryEntry}
              onDownload={handleDownloadLibraryEntry}
              onImportEntry={entry =>
                setImportedLibraryEntries(entries => [
                  ...entries.filter(existingEntry => existingEntry.id !== entry.id),
                  entry,
                ])
              }
              onDeleteEntry={entry =>
                setImportedLibraryEntries(entries =>
                  entries.filter(existingEntry => existingEntry.id !== entry.id)
                )
              }
              publicLibraryUrl={PUBLIC_LIBRARY_URL}
              applyLabel="Apply"
            />
          </Box>
        )}

        <HowToUseDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
        <SubmitToLibraryDialog
          open={submitDialogOpen}
          onClose={() => setSubmitDialogOpen(false)}
          lightTheme={lightTheme}
          darkTheme={darkTheme}
        />
        <InstallInstructionsDialog
          open={installInstructionsOpen}
          onClose={() => setInstallInstructionsOpen(false)}
          pluginName={lastPluginFolderName}
        />
        <PluginMetadataDialog
          open={Boolean(pendingPluginDownload)}
          initialName={pendingPluginDownload?.initialName ?? currentTheme.name}
          hasBothThemes={(pendingPluginDownload?.themes.length ?? 0) > 1}
          singleThemeName={pendingPluginDownload?.singleTheme.name}
          onClose={() => setPendingPluginDownload(null)}
          onConfirm={confirmPluginDownload}
        />
      </Box>
    </>
  );
}

function getThemeSourceMetadata(entry: ThemeLibraryEntry): ThemeSourceMetadata {
  return {
    id: entry.id,
    name: entry.name,
    url: entry.jsonUrl,
    source: entry.tags.includes('imported')
      ? 'imported'
      : entry.jsonUrl
        ? 'public-library'
        : 'bundled-library',
  };
}

const sidebarEntries = [{
  name: 'theme-builder-home',
  label: 'Theme Builder',
  url: '/theme-builder',
  icon: 'mdi:palette',
  sidebar: 'HOME',
  useClusterURL: false,
}];

const themeBuilderRoute = {
  path: '/theme-builder',
  sidebar: {
    item: 'theme-builder-home',
    sidebar: 'HOME',
  },
  name: 'theme-builder',
  exact: true,
  useClusterURL: false,
  noAuthRequired: true,
  isFullWidth: true,
  component: ThemeBuilderPage,
};

function registerThemeBuilder() {
  installClusterSourceStyles();
  registerStoredBuilderTheme();
  sidebarEntries.forEach(entry => registerSidebarEntry(entry));
  registerRoute(themeBuilderRoute);
}

class ThemeBuilderPlugin extends Plugin {
  initialize() {
    registerThemeBuilder();
    return true;
  }
}

try {
  Headlamp.registerPlugin(PLUGIN_NAME, new ThemeBuilderPlugin());
  registerThemeBuilder();
} catch (error) {
  console.error('headlamp-theme-builder failed to register', error);
}
