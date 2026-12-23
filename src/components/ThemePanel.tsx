import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import Box from '@mui/material/Box';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Button from '@mui/material/Button';
import Collapse from '@mui/material/Collapse';
import { useTheme } from '@mui/material/styles';
import ColorField from './ColorField';
import ContrastSummary from './ContrastSummary';
import type { HeadlampTheme } from '../types/theme';
import { contrastRatio, getContrastResult } from '../utils/contrast';
import { headlampLinkColor } from '../utils/headlampLink';
import { searchHintContrastColor, terminalColors } from '../utils/headlampFallbacks';
import { isReservedThemeName } from '../utils/themeNames';
import type { LogoVariant, LogoVariants } from '../utils/logos';

interface Props {
  theme: HeadlampTheme;
  onChange: (t: HeadlampTheme) => void;
  logoDataUrl: string | null;
  onLogoChange: (url: string | null) => void;
  logoVariants: LogoVariants;
  onLogoVariantsChange: (variants: LogoVariants) => void;
  onHighlightPath: (path: string | null) => void;
  uploadIcon?: ReactNode;
  deleteIcon?: ReactNode;
}

function setPath(obj: HeadlampTheme, path: string, value: unknown): HeadlampTheme {
  const keys = path.split('.');
  const copy = { ...obj } as Record<string, unknown>;
  let cur = copy;

  keys.forEach((key, index) => {
    if (index === keys.length - 1) {
      cur[key] = value;
      return;
    }

    const next = cur[key];
    cur[key] = typeof next === 'object' && next !== null ? { ...next } : {};
    cur = cur[key] as Record<string, unknown>;
  });

  return copy as unknown as HeadlampTheme;
}

function getPath(obj: HeadlampTheme, path: string): string | undefined {
  const keys = path.split('.');
  let cur: unknown = obj;
  for (const k of keys) {
    if (typeof cur !== 'object' || cur === null || !(k in cur)) {
      return undefined;
    }

    cur = (cur as Record<string, unknown>)[k];
  }

  return typeof cur === 'string' ? cur : undefined;
}

function unsetPath(obj: HeadlampTheme, path: string): HeadlampTheme {
  if (path === 'secondaryContrastText') {
    const next = { ...obj };
    delete next.secondaryContrastText;
    return next;
  }
  if (path === 'navbar.searchHint') {
    const navbar = { ...obj.navbar };
    delete navbar.searchHint;
    return { ...obj, navbar };
  }
  const terminal = { ...obj.terminal };
  if (path.startsWith('terminal.ansi.')) {
    const ansi = { ...terminal.ansi };
    delete ansi[path.slice('terminal.ansi.'.length) as keyof typeof ansi];
    if (Object.keys(ansi).length) terminal.ansi = ansi;
    else delete terminal.ansi;
  } else if (path === 'terminal.background') delete terminal.background;
  else if (path === 'terminal.foreground') delete terminal.foreground;
  else if (path === 'terminal.cursor') delete terminal.cursor;
  return { ...obj, terminal: Object.keys(terminal).length ? terminal : undefined };
}

const MIN_RADIUS = 0;
const MAX_RADIUS = 24;

const COLOUR_GROUPS: { group: string; fields: { label: string; path: string }[] }[] = [
  {
    group: 'Brand',
    fields: [
      { label: 'Primary', path: 'primary' },
      { label: 'Secondary', path: 'secondary' },
      { label: 'Secondary text', path: 'secondaryContrastText' },
    ],
  },
  {
    group: 'Text & links',
    fields: [
      { label: 'Body text', path: 'text.primary' },
      { label: 'Link colour', path: 'link.color' },
    ],
  },
  {
    group: 'Background',
    fields: [
      { label: 'Page background', path: 'background.default' },
      { label: 'Card / surface', path: 'background.surface' },
      { label: 'Muted / subtle', path: 'background.muted' },
    ],
  },
  {
    group: 'Sidebar',
    fields: [
      { label: 'Background', path: 'sidebar.background' },
      { label: 'Item text', path: 'sidebar.color' },
      { label: 'Selected background', path: 'sidebar.selectedBackground' },
      { label: 'Nested selected item', path: 'sidebar.selectedColor' },
      { label: 'Action button', path: 'sidebar.actionBackground' },
    ],
  },
  {
    group: 'Navbar / header',
    fields: [
      { label: 'Background', path: 'navbar.background' },
      { label: 'Text', path: 'navbar.color' },
      { label: 'Search hint', path: 'navbar.searchHint' },
    ],
  },
  {
    group: 'Terminal',
    fields: [
      { label: 'Background', path: 'terminal.background' },
      { label: 'Text', path: 'terminal.foreground' },
      { label: 'Cursor', path: 'terminal.cursor' },
    ],
  },
  {
    group: 'Terminal ANSI',
    fields: [
      { label: 'Black', path: 'terminal.ansi.black' },
      { label: 'Red', path: 'terminal.ansi.red' },
      { label: 'Green', path: 'terminal.ansi.green' },
      { label: 'Yellow', path: 'terminal.ansi.yellow' },
      { label: 'Blue', path: 'terminal.ansi.blue' },
      { label: 'Magenta', path: 'terminal.ansi.magenta' },
      { label: 'Cyan', path: 'terminal.ansi.cyan' },
      { label: 'White', path: 'terminal.ansi.white' },
      { label: 'Bright black', path: 'terminal.ansi.brightBlack' },
      { label: 'Bright red', path: 'terminal.ansi.brightRed' },
      { label: 'Bright green', path: 'terminal.ansi.brightGreen' },
      { label: 'Bright yellow', path: 'terminal.ansi.brightYellow' },
      { label: 'Bright blue', path: 'terminal.ansi.brightBlue' },
      { label: 'Bright magenta', path: 'terminal.ansi.brightMagenta' },
      { label: 'Bright cyan', path: 'terminal.ansi.brightCyan' },
      { label: 'Bright white', path: 'terminal.ansi.brightWhite' },
    ],
  },
];

const FONT_OPTIONS = [
  { label: 'Roboto (MUI default)', value: 'Roboto, sans-serif' },
  { label: 'Inter', value: 'Inter, sans-serif' },
  { label: 'IBM Plex Sans', value: '"IBM Plex Sans", sans-serif' },
  { label: 'Source Sans Pro', value: '"Source Sans Pro", sans-serif' },
  { label: 'Open Sans', value: '"Open Sans", sans-serif' },
  { label: 'Lato', value: 'Lato, sans-serif' },
  { label: 'Nunito', value: 'Nunito, sans-serif' },
  { label: 'DM Sans', value: '"DM Sans", sans-serif' },
  { label: 'System UI', value: 'system-ui, sans-serif' },
  { label: 'Segoe UI (Windows)', value: '"Segoe UI", sans-serif' },
  { label: 'Monospace', value: '"Courier New", monospace' },
];

const FIELD_DESCRIPTIONS: Record<string, string> = {
  primary: 'Main action colour. Used for contained buttons, cluster chip, and primary accents.',
  secondary: 'Secondary brand colour available to the generated Headlamp theme for secondary UI accents.',
  secondaryContrastText: 'Text displayed on the secondary colour. Headlamp defaults to black.',
  'text.primary': 'Default readable text colour for page headings and body copy.',
  'link.color': 'Link colour used for resource names and navigation-style text links in light themes.',
  'background.default': 'Main page background behind Headlamp content.',
  'background.surface': 'Card, table, panel, and raised surface background.',
  'background.muted': 'Subtle background available to the generated theme for quieter UI areas.',
  'sidebar.background': 'Left navigation/sidebar background.',
  'sidebar.color': 'Default text colour for unselected sidebar items.',
  'sidebar.selectedBackground': 'Background colour for the active top-level sidebar item.',
  'sidebar.selectedColor':
    'Text and indicator colour for active nested sidebar items, shown against the sidebar background.',
  'sidebar.actionBackground': 'Background colour for the create/action button in the sidebar link area.',
  'navbar.background': 'Top header and navbar background.',
  'navbar.color': 'Text and logo colour area in the top header.',
  'navbar.searchHint': 'Shortcut hint colour shown over the search field background. The automatic dark swatch is composited over that background.',
  'terminal.background': 'Background colour used by Headlamp terminal and log viewer surfaces.',
  'terminal.foreground': 'Default readable text colour used inside terminal and log viewers.',
  'terminal.cursor': 'Cursor colour used by the xterm.js terminal.',
  'terminal.ansi.black': 'ANSI black used by terminal program output.',
  'terminal.ansi.red': 'ANSI red used by terminal program output.',
  'terminal.ansi.green': 'ANSI green used by terminal program output.',
  'terminal.ansi.yellow': 'ANSI yellow used by terminal program output.',
  'terminal.ansi.blue': 'ANSI blue used by terminal program output.',
  'terminal.ansi.magenta': 'ANSI magenta used by terminal program output.',
  'terminal.ansi.cyan': 'ANSI cyan used by terminal program output.',
  'terminal.ansi.white': 'ANSI white used by terminal program output.',
  'terminal.ansi.brightBlack': 'Bright ANSI black used by terminal program output.',
  'terminal.ansi.brightRed': 'Bright ANSI red used by terminal program output.',
  'terminal.ansi.brightGreen': 'Bright ANSI green used by terminal program output.',
  'terminal.ansi.brightYellow': 'Bright ANSI yellow used by terminal program output.',
  'terminal.ansi.brightBlue': 'Bright ANSI blue used by terminal program output.',
  'terminal.ansi.brightMagenta': 'Bright ANSI magenta used by terminal program output.',
  'terminal.ansi.brightCyan': 'Bright ANSI cyan used by terminal program output.',
  'terminal.ansi.brightWhite': 'Bright ANSI white used by terminal program output.',
};

function getContrastForPath(theme: HeadlampTheme, path: string, terminal: ReturnType<typeof terminalColors>) {
  if (path === 'primary') {
    const blackRatio = contrastRatio('#000000', theme.primary) ?? 0;
    const whiteRatio = contrastRatio('#ffffff', theme.primary) ?? 0;
    const textColor = blackRatio >= whiteRatio ? '#000000' : '#ffffff';
    const result = getContrastResult(textColor, theme.primary);
    return result
      ? { ...result, against: `${textColor === '#000000' ? 'black' : 'white'} button text` }
      : null;
  }

  const checks: Record<string, { foreground: string | undefined; background: string | undefined; against: string }> = {
    secondaryContrastText: {
      foreground: theme.secondaryContrastText ?? '#000000',
      background: theme.secondary,
      against: 'secondary background',
    },
    'text.primary': {
      foreground: theme.text.primary,
      background: theme.background.default,
      against: 'page background',
    },
    'link.color': {
      foreground: headlampLinkColor(theme),
      background: theme.background.default,
      against: 'page background',
    },
    'navbar.color': {
      foreground: theme.navbar.color,
      background: theme.navbar.background,
      against: 'navbar background',
    },
    'sidebar.color': {
      foreground: theme.sidebar.color,
      background: theme.sidebar.background,
      against: 'sidebar background',
    },
    'sidebar.selectedColor': {
      foreground: theme.sidebar.selectedColor,
      background: theme.sidebar.background,
      against: 'sidebar background',
    },
    'sidebar.actionBackground': {
      foreground: theme.text.primary,
      background: theme.sidebar.actionBackground,
      against: 'action button background',
    },
    'navbar.searchHint': {
      foreground: searchHintContrastColor(theme),
      background: theme.background.default,
      against: 'search background',
    },
    'terminal.foreground': {
      foreground: terminal?.foreground,
      background: terminal?.background,
      against: 'terminal background',
    },
    'terminal.cursor': {
      foreground: terminal?.cursor,
      background: terminal?.background,
      against: 'terminal background',
    },
  };

  const check = checks[path];
  if (!check?.foreground || !check.background) {
    return null;
  }

  const result = getContrastResult(check.foreground, check.background);
  return result ? { ...result, against: check.against } : null;
}

function Section({
  title,
  open,
  onToggle,
  children,
}: {
  title: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <Box
      sx={{
        borderBottom: '1px solid',
        borderColor: 'divider',
        flexShrink: 0,
      }}
    >
      <Button
        fullWidth
        onClick={onToggle}
        aria-expanded={open}
        sx={{
          justifyContent: 'space-between',
          color: 'text.primary',
          bgcolor: 'transparent',
          borderRadius: 0,
          px: 0,
          py: 1.25,
          fontWeight: 700,
          textTransform: 'none',
          '&:hover': {
            bgcolor: 'transparent',
          },
        }}
      >
        <span>{title}</span>
        <span aria-hidden>{open ? '-' : '+'}</span>
      </Button>
      <Collapse in={open} unmountOnExit>
        <Box sx={{ pb: 1.5 }}>{children}</Box>
      </Collapse>
    </Box>
  );
}

export default function ThemePanel({
  theme,
  onChange,
  logoDataUrl,
  onLogoChange,
  logoVariants,
  onLogoVariantsChange,
  onHighlightPath,
  uploadIcon,
  deleteIcon,
}: Props) {
  const [logoError, setLogoError] = useState<string | null>(null);
  const [readingLogo, setReadingLogo] = useState(false);
  const latestLogo = useRef({ logoVariants, onLogoChange, onLogoVariantsChange });
  latestLogo.current = { logoVariants, onLogoChange, onLogoVariantsChange };
  const [openSections, setOpenSections] = useState(
    () =>
      new Set([
        'Brand',
        'Text & links',
        'Background',
      ])
  );
  const muiTheme = useTheme();
  const terminal = terminalColors(theme);
  const automaticColors: Record<string, string | undefined> = {
    secondaryContrastText: '#000000',
    'navbar.searchHint': searchHintContrastColor(theme),
    'terminal.background': terminal?.background,
    'terminal.foreground': terminal?.foreground,
    'terminal.cursor': terminal?.cursor,
    ...Object.fromEntries(Object.entries(terminal?.ansi ?? {}).map(([key, value]) => [`terminal.ansi.${key}`, value])),
  };
  const fieldSx = {
    color: 'text.primary',
    '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'text.secondary' },
  } as const;

  const set = (path: string) => (value: unknown) =>
    onChange(setPath(theme, path, value));

  const currentFont = theme.fontFamily?.join(', ') ?? 'Roboto, sans-serif';
  const knownFont = FONT_OPTIONS.find(o => o.value === currentFont)?.value ?? 'Roboto, sans-serif';

  function handleFontChange(value: string) {
    onChange({ ...theme, fontFamily: [value] });
  }

  function handleRadiusChange(value: string) {
    const radius = Number(value);
    if (!Number.isFinite(radius)) {
      return;
    }

    onChange({ ...theme, radius: Math.min(MAX_RADIUS, Math.max(MIN_RADIUS, radius)) });
  }

  function handleLogoFile(e: ChangeEvent<HTMLInputElement>, variant?: LogoVariant) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setLogoError('Choose an image file.');
      e.target.value = '';
      return;
    }
    const reader = new FileReader();
    setReadingLogo(true);
    reader.onload = () => {
      setReadingLogo(false);
      if (typeof reader.result !== 'string') {
        setLogoError('Could not read the logo image.');
        return;
      }
      if (variant) latestLogo.current.onLogoVariantsChange({ ...latestLogo.current.logoVariants, [variant]: reader.result });
      else latestLogo.current.onLogoChange(reader.result);
      setLogoError(null);
    };
    reader.onerror = () => {
      setReadingLogo(false);
      setLogoError('Could not read the logo image.');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  }

  function toggleSection(section: string) {
    setOpenSections(current => {
      const next = new Set(current);
      if (next.has(section)) {
        next.delete(section);
      } else {
        next.add(section);
      }
      return next;
    });
  }

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        p: 2,
        overflowY: 'auto',
        height: '100%',
        minHeight: 0,
        boxSizing: 'border-box',
      }}
    >
      <TextField
        label="Theme name"
        value={theme.name}
        onChange={e => set('name')(e.target.value)}
        helperText={isReservedThemeName(theme.name)
          ? 'Reserved Headlamp names are changed to a custom name when applied or downloaded.'
          : undefined}
        size="small"
        fullWidth
        sx={{
          flexShrink: 0,
          '& .MuiInputLabel-root': { color: 'text.secondary' },
          '& .MuiInputBase-root': { color: 'text.primary' },
          '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
        }}
      />

      {COLOUR_GROUPS.map(group => (
        <Section
          key={group.group}
          title={group.group}
          open={openSections.has(group.group)}
          onToggle={() => toggleSection(group.group)}
        >
          {group.group === 'Text & links' && theme.base === 'dark' && (
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
              Headlamp 0.47 uses #6CB6F2 for dark-theme MUI links. The configured colour is still exported.
            </Typography>
          )}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 1.5 }}>
            {group.fields.map(f => {
              const explicit = getPath(theme, f.path);
              const optional = f.path === 'secondaryContrastText' ||
                f.path === 'navbar.searchHint' || f.path.startsWith('terminal.');
              return (
                <ColorField
                  key={f.path}
                  label={f.label}
                  value={explicit ?? automaticColors[f.path]}
                  onChange={v => set(f.path)(v)}
                  automatic={optional && explicit === undefined}
                  onReset={optional ? () => onChange(unsetPath(theme, f.path)) : undefined}
                  description={f.path === 'link.color' && theme.base === 'dark'
                    ? 'Headlamp 0.47 uses #6CB6F2 for MUI links in dark themes regardless of this exported value.'
                    : FIELD_DESCRIPTIONS[f.path]}
                  contrast={getContrastForPath(theme, f.path, terminal)}
                  onHighlight={() => onHighlightPath(f.path)}
                  onClearHighlight={() => onHighlightPath(null)}
                />
              );
            })}
          </Box>
        </Section>
      ))}

      <Section title="Contrast check" open={openSections.has('Contrast check')} onToggle={() => toggleSection('Contrast check')}>
        <ContrastSummary theme={theme} />
      </Section>

      <Section title="Theme" open={openSections.has('Theme')} onToggle={() => toggleSection('Theme')}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <FormControl size="small" fullWidth>
            <InputLabel sx={{ color: 'text.secondary' }}>Font family</InputLabel>
            <Select
              value={knownFont}
              label="Font family"
              onChange={e => handleFontChange(e.target.value)}
              sx={fieldSx}
            >
              {FONT_OPTIONS.map(o => (
                <MenuItem key={o.value} value={o.value}>
                  <span style={{ fontFamily: o.value }}>{o.label}</span>
                </MenuItem>
              ))}
            </Select>
          </FormControl>

        </Box>
      </Section>

      <Section
        title="Shape & buttons"
        open={openSections.has('Shape & buttons')}
        onToggle={() => toggleSection('Shape & buttons')}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <TextField
            label="Corner radius"
            type="number"
            value={theme.radius ?? 6}
            onChange={e => handleRadiusChange(e.target.value)}
            size="small"
            fullWidth
            helperText="Controls rounding for buttons, popups, cards, and other surfaces."
            inputRef={(input: HTMLInputElement | null) => {
              if (input) {
                input.min = String(MIN_RADIUS);
                input.max = String(MAX_RADIUS);
                input.step = '1';
              }
            }}
            sx={{
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputBase-root': { color: 'text.primary' },
              '& .MuiFormHelperText-root': { color: 'text.secondary', mx: 0 },
              '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
            }}
          />

          <FormControl size="small" fullWidth>
            <InputLabel sx={{ color: 'text.secondary' }}>Button text style</InputLabel>
            <Select
              value={theme.buttonTextTransform ?? 'none'}
              label="Button text style"
              onChange={e => set('buttonTextTransform')(e.target.value)}
              sx={fieldSx}
            >
              <MenuItem value="none">Normal case</MenuItem>
              <MenuItem value="uppercase">Uppercase</MenuItem>
            </Select>
          </FormControl>
        </Box>
      </Section>

      <Section title="Logo" open={openSections.has('Logo')} onToggle={() => toggleSection('Logo')}>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem' }}>
            Add a default logo and optional variants. Headlamp chooses a variant for the navbar appearance and logo size; missing variants use the default or another uploaded logo.
          </Typography>
          {([
            { label: 'Default', key: undefined, url: logoDataUrl },
            { label: 'Light navbar, large', key: 'lightLarge', url: logoVariants.lightLarge },
            { label: 'Light navbar, small', key: 'lightSmall', url: logoVariants.lightSmall },
            { label: 'Dark navbar, large', key: 'darkLarge', url: logoVariants.darkLarge },
            { label: 'Dark navbar, small', key: 'darkSmall', url: logoVariants.darkSmall },
          ] as const).map(({ label, key, url }) => (
          <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="caption" sx={{ minWidth: 120, color: 'text.primary' }}>{label}</Typography>
            {url && (
              <Box
                component="img"
                src={url}
                alt={`${label} logo preview`}
                sx={{
                  height: 24,
                  maxWidth: 88,
                  objectFit: 'contain',
                  borderRadius: 0.5,
                  bgcolor: theme.navbar.background,
                }}
              />
            )}
            <Button
              size="small"
              variant="outlined"
              component="label"
              disabled={readingLogo}
              startIcon={uploadIcon}
              sx={{ color: 'text.secondary', borderColor: 'divider', fontSize: '0.7rem' }}
            >
              {url ? 'Replace' : 'Upload'}
              <input
                type="file"
                disabled={readingLogo}
                accept="image/*,.svg"
                aria-label={`Upload ${label} logo`}
                style={{ display: 'none' }}
                onChange={event => handleLogoFile(event, key)}
              />
            </Button>
            {url && (
              <Button
                size="small"
                variant="text"
                startIcon={deleteIcon}
                onClick={() => {
                  if (key) {
                    const next = { ...logoVariants };
                    delete next[key];
                    onLogoVariantsChange(next);
                  } else onLogoChange(null);
                }}
                sx={{ color: muiTheme.palette.error.main, fontSize: '0.7rem' }}
              >
                Remove
              </Button>
            )}
          </Box>
          ))}
          {logoError && <Typography variant="caption" color="error">{logoError}</Typography>}
        </Box>
      </Section>

    </Box>
  );
}
