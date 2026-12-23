import { completeTheme } from '../defaults/defaultTheme';
import type { HeadlampTheme } from '../types/theme';
import type { LogoVariants } from '../utils/logos';
import aksInspired from './themes/aks-inspired.json';
import dracula from './themes/dracula.json';
import eksInspired from './themes/eks-inspired.json';
import github from './themes/github.json';
import gkeInspired from './themes/gke-inspired.json';
import highContrast from './themes/high-contrast.json';
import kubernetesClassic from './themes/kubernetes-classic.json';
import monokai from './themes/monokai.json';
import nord from './themes/nord.json';
import oneDarkPro from './themes/one-dark-pro.json';
import pixelrobots from './themes/pixelrobots.json';
import solarized from './themes/solarized.json';

export interface ThemeLibraryEntry {
  id: string;
  name: string;
  description: string;
  tags: string[];
  jsonUrl?: string;
  themes: HeadlampTheme[];
  logoDataUrl?: string | null;
  logoVariants?: LogoVariants;
}

export interface RawThemeLibraryEntry {
  id: string;
  name: string;
  description: string;
  tags?: string[];
  jsonUrl?: string;
  themes: Array<Partial<HeadlampTheme> & Pick<HeadlampTheme, 'name' | 'base'>>;
  logoDataUrl?: string | null;
  logoVariants?: LogoVariants;
}

export function normalizeThemeLibraryEntry(entry: RawThemeLibraryEntry): ThemeLibraryEntry {
  return {
    id: entry.id,
    name: entry.name,
    description: entry.description,
    tags: entry.tags ?? [],
    jsonUrl: entry.jsonUrl,
    themes: entry.themes.map(theme => completeTheme(theme as HeadlampTheme, true)),
    logoDataUrl: entry.logoDataUrl,
    logoVariants: entry.logoVariants,
  };
}

const bundledThemeLibrary = [
  pixelrobots,
  aksInspired,
  eksInspired,
  gkeInspired,
  kubernetesClassic,
  highContrast,
  github,
  dracula,
  nord,
  solarized,
  monokai,
  oneDarkPro,
] as unknown as RawThemeLibraryEntry[];

export const themeLibrary: ThemeLibraryEntry[] = bundledThemeLibrary.map(normalizeThemeLibraryEntry);
