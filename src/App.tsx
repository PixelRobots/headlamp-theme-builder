import { useEffect, useRef, useState, useCallback, type ChangeEvent } from 'react';
import { ThemeProvider, createTheme } from '@mui/material/styles';
import { useUndoRedo } from './hooks/useUndoRedo';
import CssBaseline from '@mui/material/CssBaseline';
import GlobalStyles from '@mui/material/GlobalStyles';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import DownloadIcon from '@mui/icons-material/Download';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import SaveAltIcon from '@mui/icons-material/SaveAlt';
import DeleteIcon from '@mui/icons-material/Delete';
import LaunchIcon from '@mui/icons-material/Launch';
import LinkIcon from '@mui/icons-material/Link';
import ThemePanel from './components/ThemePanel';
import WorkspaceControls, { type WorkspacePane } from './components/WorkspaceControls';
import Preview from './components/Preview';
import ThemeLibrary from './components/ThemeLibrary';
import ThemeValidationSummary from './components/ThemeValidationSummary';
import HowToUseDialog from './components/HowToUseDialog';
import InstallInstructionsDialog from './components/InstallInstructionsDialog';
import PluginMetadataDialog from './components/PluginMetadataDialog';
import ShareLinkDialog from './components/ShareLinkDialog';
import SubmitToLibraryDialog from './components/SubmitToLibraryDialog';
import WelcomeDialog from './components/WelcomeDialog';
import { defaultLight, defaultDark } from './defaults/defaultTheme';
import { themeLibrary, type ThemeLibraryEntry } from './library/themeLibrary';
import {
  downloadPlugin,
  downloadThemeJson,
  type PluginMetadata,
  type ThemeSourceMetadata,
} from './utils/generateCode';
import { getImportedLogoDataUrl, getImportedLogoVariants, getImportedThemes } from './utils/themeImport';
import type { LogoVariants } from './utils/logos';
import { decodeSharedThemeState, encodeSharedThemeState } from './utils/shareTheme';
import { validateThemesForUse } from './utils/themeValidation';
import { selectDownloadThemes } from './utils/pluginDownload';
import { openWebsiteDraft, saveWebsiteDraft, type WebsiteDraft } from './utils/websiteDraft';
import type { HeadlampTheme } from './types/theme';

// headlamp.dev colour palette
const YELLOW = '#f2e600';
const YELLOW_DARK = '#d4ca00';
const HEADER_BG = '#252422';   // headlamp.dev navbar / dark app sidebar
const PANEL_BG = '#1a1a18';    // headlamp.dev hero background
const BORDER = 'rgba(255,255,255,0.06)';
const WELCOME_DISMISSED_KEY = 'headlamp-theme-builder-welcome-dismissed';
const THEME_BUILDER_LOGO_URL = `${import.meta.env.BASE_URL}headlamp-theme-builder.png`;
const PUBLIC_LIBRARY_URL = `${import.meta.env.BASE_URL}library/index.json`;

interface PendingPluginDownload {
  themes: HeadlampTheme[];
  singleTheme: HeadlampTheme;
  logoDataUrl: string | null;
  logoVariants: LogoVariants;
  initialName: string;
  source?: ThemeSourceMetadata;
}

/** App shell using the headlamp.dev dark palette */
const appTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: YELLOW, contrastText: '#1a1a18' },
    background: {
      default: PANEL_BG,
      paper: HEADER_BG,
    },
  },
  typography: {
    fontFamily: 'Roboto, sans-serif',
  },
});

const initialDraft: WebsiteDraft = {
  lightTheme: defaultLight,
  darkTheme: defaultDark,
  logoDataUrl: null,
  logoVariants: {},
  active: 'light',
};

interface LoadedDraft {
  draft: WebsiteDraft;
  db: IDBDatabase | null;
  error: string | null;
  shared: boolean;
}

export default function App() {
  const [loaded, setLoaded] = useState<LoadedDraft | null>(null);

  useEffect(() => {
    let cancelled = false;
    let database: IDBDatabase | null = null;
    async function load() {
      let saved: WebsiteDraft | null = null;
      let error: string | null = null;
      try {
        const result = await openWebsiteDraft();
        database = result.db;
        saved = result.draft;
      } catch (reason) {
        error = reason instanceof Error ? reason.message : String(reason);
      }

      if (cancelled) {
        database?.close();
        return;
      }

      let draft = saved ?? initialDraft;
      let shared = false;
      const url = new URL(window.location.href);
      const sharedTheme = url.searchParams.get('theme');
      if (sharedTheme) {
        try {
          const sharedState = decodeSharedThemeState(sharedTheme);
          const themes = getImportedThemes({ themes: sharedState.themes });
          if (!saved || window.confirm('Open the shared theme and replace your saved draft? Cancel keeps your saved draft.')) {
            shared = true;
            draft = {
              lightTheme: themes.find(theme => theme.base === 'light') ?? draft.lightTheme,
              darkTheme: themes.find(theme => theme.base === 'dark') ?? draft.darkTheme,
              logoDataUrl: null,
              logoVariants: {},
              active: sharedState.active,
            };
          }
        } catch (reason) {
          window.alert(reason instanceof Error ? reason.message : 'Could not load shared theme link.');
        }
        url.searchParams.delete('theme');
        window.history.replaceState(window.history.state, '', url);
      }
      setLoaded({ draft, db: database, error, shared });
    }
    void load();
    return () => {
      cancelled = true;
      database?.close();
    };
  }, []);

  if (!loaded) return <Box sx={{ p: 2 }} role="status">Loading your draft...</Box>;
  return <Builder initial={loaded} />;
}

function Builder({ initial }: { initial: LoadedDraft }) {
  const importInputRef = useRef<HTMLInputElement>(null);

  type AppThemeSnapshot = Omit<WebsiteDraft, 'active'>;
  const {
    state: themeSnapshot,
    set: setThemeSnapshot,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useUndoRedo<AppThemeSnapshot>({
    lightTheme: initial.draft.lightTheme,
    darkTheme: initial.draft.darkTheme,
    logoDataUrl: initial.draft.logoDataUrl,
    logoVariants: initial.draft.logoVariants,
  });
  const { lightTheme, darkTheme, logoDataUrl, logoVariants } = themeSnapshot;
  const startingSnapshot = useRef(themeSnapshot);
  const draftChanged = useRef(initial.shared);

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

  const [active, setActive] = useState<'light' | 'dark'>(initial.draft.active);
  const [draftError, setDraftError] = useState(initial.error);
  const [pane, setPane] = useState<WorkspacePane>('editor');
  const [helpOpen, setHelpOpen] = useState(false);
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [installInstructionsOpen, setInstallInstructionsOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [highlightedPath, setHighlightedPath] = useState<string | null>(null);
  const [themeFileMenuAnchor, setThemeFileMenuAnchor] = useState<null | HTMLElement>(null);
  const [moreMenuAnchor, setMoreMenuAnchor] = useState<null | HTMLElement>(null);
  const [view, setView] = useState<'builder' | 'library'>('builder');
  const [importedLibraryEntries, setImportedLibraryEntries] = useState<ThemeLibraryEntry[]>([]);
  const [pendingPluginDownload, setPendingPluginDownload] =
    useState<PendingPluginDownload | null>(null);
  const [snackbarMessage, setSnackbarMessage] = useState<string | null>(null);
  const [shareUrl, setShareUrl] = useState('');

  const currentTheme = active === 'light' ? lightTheme : darkTheme;
  const setCurrentTheme = active === 'light' ? setLightTheme : setDarkTheme;
  const validationResult = validateThemesForUse([currentTheme]);
  const themeFileMenuOpen = Boolean(themeFileMenuAnchor);

  useEffect(() => {
    setWelcomeOpen(localStorage.getItem(WELCOME_DISMISSED_KEY) !== 'true');
  }, []);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.target instanceof HTMLElement &&
          (e.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName))) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key === 'z') { e.preventDefault(); undo(); }
      if ((e.ctrlKey || e.metaKey) && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) { e.preventDefault(); redo(); }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo]);

  useEffect(() => {
    if (!initial.db) return;
    if (!draftChanged.current && themeSnapshot === startingSnapshot.current && active === initial.draft.active) return;
    draftChanged.current = true;
    void saveWebsiteDraft(initial.db, { ...themeSnapshot, active }).then(
      () => setDraftError(null),
      reason => setDraftError(reason instanceof Error ? reason.message : String(reason))
    );
  }, [initial, themeSnapshot, active]);

  function closeWelcome() {
    localStorage.setItem(WELCOME_DISMISSED_KEY, 'true');
    setWelcomeOpen(false);
  }

  function showHelpFromWelcome() {
    closeWelcome();
    setHelpOpen(true);
  }

  function handleImportThemeJson(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) {
      return;
    }

    const reader = new FileReader();
    reader.onload = event => {
      try {
        const data = JSON.parse(String(event.target?.result ?? ''));
        const themes = getImportedThemes(data);
        const importedLight = themes.find(theme => theme.base === 'light');
        const importedDark = themes.find(theme => theme.base === 'dark');
        const preferredTheme = importedDark ?? importedLight ?? themes[0];

        setThemeSnapshot({
          lightTheme: importedLight ?? lightTheme,
          darkTheme: importedDark ?? darkTheme,
          logoDataUrl: getImportedLogoDataUrl(data),
          logoVariants: getImportedLogoVariants(data),
        });
        setActive(preferredTheme.base);
        setView('builder');
      } catch (error) {
        window.alert(error instanceof Error ? error.message : 'Could not import theme JSON.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  async function handleDownloadPlugin() {
    const bothValid =
      validateThemesForUse([lightTheme]).errors.length === 0 &&
      validateThemesForUse([darkTheme]).errors.length === 0;
    const downloadValidation = validateThemesForUse([currentTheme]);
    if (downloadValidation.errors.length > 0) {
      window.alert(`Fix theme errors before downloading:\n${downloadValidation.errors.join('\n')}`);
      return;
    }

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

  function loadLibraryEntry(entry: ThemeLibraryEntry) {
    const entryLight = entry.themes.find(theme => theme.base === 'light');
    const entryDark = entry.themes.find(theme => theme.base === 'dark');
    const preferredTheme = entryDark ?? entryLight ?? entry.themes[0];

    setThemeSnapshot({
      lightTheme: entryLight ?? lightTheme,
      darkTheme: entryDark ?? darkTheme,
      logoDataUrl: entry.logoDataUrl ?? null,
      logoVariants: entry.logoVariants ?? {},
    });
    setActive(preferredTheme.base);
    setView('builder');
  }

  async function handleDownloadLibraryEntry(entry: ThemeLibraryEntry) {
    const singleTheme = entry.themes.find(theme => theme.base === 'dark') ?? entry.themes[0];
    if (!singleTheme) {
      window.alert('This library entry does not contain a theme.');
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

    await downloadPlugin(
      themes,
      pendingPluginDownload.logoDataUrl,
      metadata,
      { source: pendingPluginDownload.source, logoVariants: pendingPluginDownload.logoVariants, defaultThemeIndex: defaultTheme ? themes.indexOf(pendingPluginDownload.singleTheme) : undefined }
    );
    setPendingPluginDownload(null);
    setInstallInstructionsOpen(true);
  }

  function getShareUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set(
      'theme',
      encodeSharedThemeState({
        active,
        themes: [lightTheme, darkTheme],
      })
    );
    url.hash = '';

    return url.toString();
  }

  async function copyTextToClipboard(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setSnackbarMessage('Share link copied. Uploaded logos are not included.');
    } catch {
      window.prompt('Copy this share link:', value);
    }
  }

  async function copyShareLink() {
    const nextShareUrl = getShareUrl();
    setShareUrl(nextShareUrl);
    await copyTextToClipboard(nextShareUrl);
  }

  return (
    <ThemeProvider theme={appTheme}>
      <CssBaseline />
      <GlobalStyles
        styles={{
          '*': {
            scrollbarWidth: 'thin',
            scrollbarColor: `${YELLOW} ${HEADER_BG}`,
          },
          '*::-webkit-scrollbar': {
            width: 10,
            height: 10,
          },
          '*::-webkit-scrollbar-track': {
            backgroundColor: HEADER_BG,
          },
          '*::-webkit-scrollbar-thumb': {
            backgroundColor: YELLOW,
            borderRadius: 8,
            border: `2px solid ${HEADER_BG}`,
          },
          '*::-webkit-scrollbar-thumb:hover': {
            backgroundColor: YELLOW_DARK,
          },
        }}
      />
      <Box sx={{ display: 'flex', flexDirection: 'column', height: '100dvh', minWidth: 0, overflow: 'hidden', containerType: 'inline-size', bgcolor: PANEL_BG }}>

        {/* Top bar — headlamp.dev style */}
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            px: 2,
            py: 1,
            bgcolor: HEADER_BG,
            borderBottom: `1px solid ${BORDER}`,
            gap: 1,
            flexWrap: 'wrap',
            flexShrink: 0,
          }}
        >
          {/* Logo */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: 1, '@container (max-width: 800px)': { width: '100%' } }}>
            <Box
              component="img"
              src={THEME_BUILDER_LOGO_URL}
              alt="Headlamp Theme Builder logo"
              sx={{
                width: 48,
                height: 48,
                objectFit: 'contain',
                display: 'block',
              }}
            />
            <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#fff', fontSize: '1.1rem' }}>
              Headlamp Theme Builder
            </Typography>
          </Box>

          {draftError && (
            <Alert severity="warning">
              Draft autosave is unavailable: {draftError} Export your work using Save / Load and reload to retry.
            </Alert>
          )}

          <Box sx={{ flex: 1, '@container (max-width: 800px)': { display: 'none' } }} />

          <Button
            variant="outlined"
            size="small"
            startIcon={<SaveAltIcon />}
            onClick={event => setThemeFileMenuAnchor(event.currentTarget)}
            aria-haspopup="menu"
            aria-expanded={themeFileMenuOpen}
            sx={{
              color: 'rgba(255,255,255,0.8)',
              borderColor: 'rgba(255,255,255,0.2)',
              '&:hover': {
                borderColor: 'rgba(255,255,255,0.35)',
                bgcolor: 'rgba(255,255,255,0.06)',
              },
              fontWeight: 700,
              fontSize: '0.78rem',
            }}
          >
            Save / Load
          </Button>
          <Menu
            anchorEl={themeFileMenuAnchor}
            open={themeFileMenuOpen}
            onClose={() => setThemeFileMenuAnchor(null)}
            slotProps={{ list: { dense: true } }}
          >
            <MenuItem
              onClick={() => {
                setThemeFileMenuAnchor(null);
                importInputRef.current?.click();
              }}
            >
              <UploadFileIcon fontSize="small" sx={{ mr: 1 }} />
              Import saved JSON
            </MenuItem>
            <MenuItem
              onClick={() => {
                setThemeFileMenuAnchor(null);
                downloadThemeJson([lightTheme, darkTheme], logoDataUrl, logoVariants);
              }}
            >
              <DownloadIcon fontSize="small" sx={{ mr: 1 }} />
              Export saved JSON
            </MenuItem>
            <MenuItem
              onClick={() => {
                setThemeFileMenuAnchor(null);
                void copyShareLink();
              }}
            >
              <LinkIcon fontSize="small" sx={{ mr: 1 }} />
              Copy share link
            </MenuItem>
          </Menu>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            style={{ display: 'none' }}
            onChange={handleImportThemeJson}
          />

          <Button
            variant="contained"
            size="small"
            startIcon={<DownloadIcon />}
            onClick={handleDownloadPlugin}
            sx={{
              bgcolor: YELLOW,
              color: '#1a1a18',
              '&:hover': { bgcolor: YELLOW_DARK },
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
            <MenuItem onClick={() => { setMoreMenuAnchor(null); setHelpOpen(true); }}>How to use</MenuItem>
            <MenuItem onClick={() => { setMoreMenuAnchor(null); setSubmitDialogOpen(true); }}>Submit to library</MenuItem>
            <MenuItem component="a" href="https://headlamp.dev/" target="_blank" rel="noopener noreferrer">
              Headlamp <LaunchIcon fontSize="small" sx={{ ml: 1 }} />
            </MenuItem>
          </Menu>
        </Box>

        <Box
          sx={{
            px: 2,
            py: 1,
            bgcolor: 'rgba(242,230,0,0.08)',
            borderBottom: `1px solid ${BORDER}`,
            color: 'rgba(255,255,255,0.78)',
            fontSize: '0.82rem',
            flexShrink: 0,
          }}
        >
          You can also install Headlamp Theme Builder into Headlamp to design, preview, and apply
          themes from inside the app.
        </Box>

        <Box sx={{ display: 'flex', alignItems: 'center', bgcolor: HEADER_BG, borderBottom: `1px solid ${BORDER}` }}>
        <Tabs
          value={view}
          onChange={(_, nextView: 'builder' | 'library') => setView(nextView)}
          sx={{
            px: 2,
            minHeight: 40,
            bgcolor: HEADER_BG,
            '& .MuiTab-root': {
              minHeight: 40,
              color: 'rgba(255,255,255,0.62)',
              fontWeight: 700,
              fontSize: '0.78rem',
            },
            '& .Mui-selected': {
              color: `${YELLOW} !important`,
            },
            '& .MuiTabs-indicator': {
              bgcolor: YELLOW,
            },
          }}
        >
          <Tab value="builder" label="Builder" />
          <Tab value="library" label="Library" />
        </Tabs>
          <Box sx={{ flex: 1 }} />
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, pr: 1 }}>
            <Button
              size="small"
              variant="text"
              disabled={!canUndo}
              onClick={undo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              sx={{ color: 'rgba(255,255,255,0.55)', fontWeight: 700, minWidth: 0, px: 1, fontSize: '0.85rem', '&:hover': { color: '#fff' } }}
            >↩</Button>
            <Button
              size="small"
              variant="text"
              disabled={!canRedo}
              onClick={redo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              sx={{ color: 'rgba(255,255,255,0.55)', fontWeight: 700, minWidth: 0, px: 1, fontSize: '0.85rem', '&:hover': { color: '#fff' } }}
            >↪</Button>
          </Box>
        </Box>

        {/* Main split */}
        {view === 'builder' ? (
          <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            <WorkspaceControls active={active} onActiveChange={setActive} pane={pane} onPaneChange={setPane} />
          <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>

            {/* Left: controls */}
            <Box
              sx={{
                width: 340,
                flexShrink: 0,
                bgcolor: HEADER_BG,
                borderRight: `1px solid ${BORDER}`,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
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
                uploadIcon={<UploadFileIcon fontSize="small" />}
                deleteIcon={<DeleteIcon fontSize="small" />}
              />
            </Box>

            {/* Right: live preview */}
            <Box
              sx={{
                flex: 1,
                p: 3,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                bgcolor: PANEL_BG,
                minWidth: 0,
                minHeight: 0,
                '@container (max-width: 800px)': { display: pane === 'preview' ? 'flex' : 'none', p: 1.5 },
              }}
            >
              <Typography
                variant="caption"
                sx={{
                  color: 'rgba(255,255,255,0.3)',
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  fontSize: '0.68rem',
                }}
              >
                Live preview - {active} theme
              </Typography>
              <ThemeValidationSummary result={validationResult} />
              <Typography variant="caption" sx={{ display: 'none', color: 'text.secondary', '@container (max-width: 800px)': { display: 'block' } }}>
                Scroll horizontally to explore the preview.
              </Typography>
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
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: PANEL_BG }}>
            <ThemeLibrary
              entries={[...themeLibrary, ...importedLibraryEntries]}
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
            />
          </Box>
        )}

        <WelcomeDialog
          open={welcomeOpen}
          onClose={closeWelcome}
          onShowHelp={showHelpFromWelcome}
        />
        <HowToUseDialog open={helpOpen} onClose={() => setHelpOpen(false)} />
        <InstallInstructionsDialog
          open={installInstructionsOpen}
          onClose={() => setInstallInstructionsOpen(false)}
        />
        <PluginMetadataDialog
          open={Boolean(pendingPluginDownload)}
          initialName={pendingPluginDownload?.initialName ?? currentTheme.name}
          hasBothThemes={(pendingPluginDownload?.themes.length ?? 0) > 1}
          singleThemeName={pendingPluginDownload?.singleTheme.name}
          onClose={() => setPendingPluginDownload(null)}
          onConfirm={confirmPluginDownload}
        />
        <ShareLinkDialog
          open={Boolean(shareUrl)}
          shareUrl={shareUrl}
          onClose={() => setShareUrl('')}
          onCopy={() => void copyTextToClipboard(shareUrl)}
        />
        <SubmitToLibraryDialog
          open={submitDialogOpen}
          onClose={() => setSubmitDialogOpen(false)}
          lightTheme={lightTheme}
          darkTheme={darkTheme}
        />
        <Snackbar
          open={Boolean(snackbarMessage)}
          autoHideDuration={3000}
          onClose={() => setSnackbarMessage(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert severity="success" variant="filled" onClose={() => setSnackbarMessage(null)}>
            {snackbarMessage}
          </Alert>
        </Snackbar>
      </Box>
    </ThemeProvider>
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
