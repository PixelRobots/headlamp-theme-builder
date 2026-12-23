import { completeTheme } from '../defaults/defaultTheme';
import type { HeadlampTheme } from '../types/theme';
import { readLogoVariants, type LogoVariants } from './logos';

export interface WebsiteDraft {
  lightTheme: HeadlampTheme;
  darkTheme: HeadlampTheme;
  logoDataUrl: string | null;
  logoVariants: LogoVariants;
  active: 'light' | 'dark';
}

const DATABASE = 'headlamp-theme-builder';
const STORE = 'drafts';
const KEY = 'website';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function stringFields(value: unknown, fields: string[]): boolean {
  return isRecord(value) && fields.every(key => typeof value[key] === 'string');
}

function isTheme(value: unknown, base: 'light' | 'dark'): value is HeadlampTheme {
  if (!isRecord(value) || value.base !== base ||
      !stringFields(value, ['name', 'primary', 'secondary']) ||
      !stringFields(value.text, ['primary']) || !stringFields(value.link, ['color']) ||
      !stringFields(value.background, ['default', 'surface', 'muted']) ||
      !stringFields(value.sidebar, ['background', 'color', 'selectedBackground', 'selectedColor', 'actionBackground']) ||
      !stringFields(value.navbar, ['background', 'color']) || !isRecord(value.navbar) ||
      (value.secondaryContrastText !== undefined && typeof value.secondaryContrastText !== 'string') ||
      (value.navbar.searchHint !== undefined && typeof value.navbar.searchHint !== 'string') ||
      (value.fontFamily !== undefined && (!Array.isArray(value.fontFamily) || !value.fontFamily.every(item => typeof item === 'string'))) ||
      (value.radius !== undefined && typeof value.radius !== 'number') ||
      (value.buttonTextTransform !== undefined && value.buttonTextTransform !== 'none' && value.buttonTextTransform !== 'uppercase')) {
    return false;
  }
  if (value.terminal !== undefined) {
    if (!isRecord(value.terminal)) return false;
    for (const key of ['background', 'foreground', 'cursor']) {
      if (value.terminal[key] !== undefined && typeof value.terminal[key] !== 'string') return false;
    }
    if (value.terminal.ansi !== undefined &&
        (!isRecord(value.terminal.ansi) || Object.values(value.terminal.ansi).some(item => typeof item !== 'string'))) return false;
  }
  return true;
}

function readTheme(value: unknown, base: 'light' | 'dark'): HeadlampTheme {
  if (!isTheme(value, base)) {
    throw new Error(`The saved ${base} theme is invalid.`);
  }
  return completeTheme(value, true);
}

function parseDraft(value: unknown): WebsiteDraft {
  if (!isRecord(value) || (value.active !== 'light' && value.active !== 'dark')) {
    throw new Error('The saved website draft is invalid.');
  }
  let logoDataUrl: string | null = null;
  if (typeof value.logoDataUrl === 'string' && value.logoDataUrl.startsWith('data:image/')) {
    logoDataUrl = value.logoDataUrl;
  } else if (value.logoDataUrl !== null) {
    throw new Error('The saved website draft is invalid.');
  }
  return {
    lightTheme: readTheme(value.lightTheme, 'light'),
    darkTheme: readTheme(value.darkTheme, 'dark'),
    logoDataUrl,
    logoVariants: readLogoVariants(value.logoVariants),
    active: value.active,
  };
}

export function openWebsiteDraft(): Promise<{ db: IDBDatabase; draft: WebsiteDraft | null }> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => reject(request.error ?? new Error('Could not open draft storage.'));
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Draft storage is blocked by another tab.'));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      const transaction = db.transaction(STORE, 'readonly');
      const read = transaction.objectStore(STORE).get(KEY);
      read.onsuccess = () => {
        try {
          resolve({ db, draft: read.result === undefined ? null : parseDraft(read.result) });
        } catch (error) {
          db.close();
          reject(error);
        }
      };
      read.onerror = () => {
        db.close();
        reject(read.error ?? new Error('Could not read the saved draft.'));
      };
    };
  });
}

export function saveWebsiteDraft(db: IDBDatabase, draft: WebsiteDraft): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).put(draft, KEY);
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('Could not save the draft.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('Could not save the draft.'));
  });
}
