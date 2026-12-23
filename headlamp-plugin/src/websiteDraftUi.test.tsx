import { fireEvent, screen, waitFor } from '@testing-library/dom';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from '../../node_modules/react/index.js';
import { createRoot, type Root } from '../../node_modules/react-dom/client.js';
import App from '../../src/App';
import { defaultDark, defaultLight } from '../../src/defaults/defaultTheme';
import { encodeSharedThemeState } from '../../src/utils/shareTheme';
import * as draftStorage from '../../src/utils/websiteDraft';
import { openWebsiteDraft, saveWebsiteDraft } from '../../src/utils/websiteDraft';

const logo = 'data:image/svg+xml;base64,PHN2Zy8+';
let root: Root | undefined;

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

async function renderApp() {
  const container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  const load = vi.spyOn(draftStorage, 'openWebsiteDraft').mockClear();
  act(() => root?.render(createElement(App)));
  const result = load.mock.results[0];
  if (!result || result.type !== 'return') throw new Error('Draft loading did not start.');
  await act(async () => {
    await Promise.allSettled([result.value]);
  });
}

function cleanup() {
  act(() => root?.unmount());
  root = undefined;
  document.body.replaceChildren();
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  localStorage.clear();
  localStorage.setItem('headlamp-theme-builder-welcome-dismissed', 'true');
  window.history.replaceState(null, '', '/');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function savedDraft() {
  const { db, draft } = await openWebsiteDraft();
  db.close();
  return draft;
}

describe('website draft recovery', () => {
  it('saves undo back to the original theme', async () => {
    await renderApp();
    const name = await screen.findByRole('textbox', { name: 'Theme name' });
    act(() => fireEvent.change(name, { target: { value: 'Edited light' } }));
    await waitFor(async () => expect((await savedDraft())?.lightTheme.name).toBe('Edited light'));
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Undo' })));
    await waitFor(async () => expect((await savedDraft())?.lightTheme.name).toBe(defaultLight.name));
    cleanup();

    await renderApp();
    expect(await screen.findByDisplayValue(defaultLight.name)).toBeTruthy();
  }, 20000);

  it('keeps or replaces an existing draft as requested when opening a share link', async () => {
    const { db } = await openWebsiteDraft();
    await saveWebsiteDraft(db, {
      lightTheme: { ...defaultLight, name: 'Saved light' },
      darkTheme: defaultDark,
      logoDataUrl: logo,
      logoVariants: { darkSmall: logo },
      active: 'light',
    });
    db.close();
    const shared = encodeSharedThemeState({
      active: 'light',
      themes: [{ ...defaultLight, name: 'Shared light' }, defaultDark],
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    window.history.replaceState(null, '', `/?theme=${shared}`);
    await renderApp();
    expect(await screen.findByDisplayValue('Saved light')).toBeTruthy();
    expect(confirm).toHaveBeenCalledTimes(1);
    expect((await savedDraft())?.logoVariants.darkSmall).toBe(logo);
    cleanup();

    window.history.replaceState(null, '', `/?theme=${shared}`);
    await renderApp();
    expect(await screen.findByDisplayValue('Shared light')).toBeTruthy();
    await waitFor(async () => expect((await savedDraft())?.lightTheme.name).toBe('Shared light'));
    const saved = await savedDraft();
    expect(saved?.logoDataUrl).toBeNull();
    expect(saved?.logoVariants).toEqual({});
    expect(window.location.search).toBe('');
  }, 20000);

  it('warns when the saved draft cannot be read and does not overwrite it', async () => {
    const { db } = await openWebsiteDraft();
    const transaction = db.transaction('drafts', 'readwrite');
    transaction.objectStore('drafts').put({ active: 'invalid' }, 'website');
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    db.close();
    await renderApp();

    expect((await screen.findByRole('alert')).textContent).toContain('Draft autosave is unavailable');
    const name = await screen.findByRole('textbox', { name: 'Theme name' });
    act(() => fireEvent.change(name, { target: { value: 'Unsaved change' } }));
    await expect(openWebsiteDraft()).rejects.toThrow('The saved website draft is invalid.');
  });
});
