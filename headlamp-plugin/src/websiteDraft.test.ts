import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { defaultDark, defaultLight } from '../../src/defaults/defaultTheme';
import {
  openWebsiteDraft,
  saveWebsiteDraft,
  type WebsiteDraft,
} from '../../src/utils/websiteDraft';

const logo = 'data:image/svg+xml;base64,PHN2Zy8+';

function draft(): WebsiteDraft {
  return {
    lightTheme: { ...defaultLight, name: 'My light', terminal: { foreground: '#123456' } },
    darkTheme: { ...defaultDark, name: 'My dark', navbar: { ...defaultDark.navbar, searchHint: undefined } },
    logoDataUrl: logo,
    logoVariants: { lightLarge: logo, darkSmall: logo },
    active: 'dark',
  };
}

beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
});

describe('website draft storage', () => {
  it('restores both themes, active variant, logos and automatic colour settings', async () => {
    const first = await openWebsiteDraft();
    expect(first.draft).toBeNull();
    const expected = draft();
    await saveWebsiteDraft(first.db, expected);
    first.db.close();

    const restored = await openWebsiteDraft();
    expect(restored.draft).toEqual(expected);
    restored.db.close();
  });

  it('persists the latest snapshot when saves overlap, including an undo', async () => {
    const { db } = await openWebsiteDraft();
    const original = draft();
    const changed = { ...original, lightTheme: { ...original.lightTheme, name: 'Edited' } };
    await Promise.all([
      saveWebsiteDraft(db, original),
      saveWebsiteDraft(db, changed),
      saveWebsiteDraft(db, original),
    ]);
    db.close();

    const restored = await openWebsiteDraft();
    expect(restored.draft).toEqual(original);
    restored.db.close();
  });

  it('rejects invalid saved data without replacing it', async () => {
    const { db } = await openWebsiteDraft();
    const transaction = db.transaction('drafts', 'readwrite');
    transaction.objectStore('drafts').put({ active: 'invalid' }, 'website');
    await new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    db.close();

    await expect(openWebsiteDraft()).rejects.toThrow('The saved website draft is invalid.');
    await expect(openWebsiteDraft()).rejects.toThrow('The saved website draft is invalid.');
  });

  it('reports a write failure and leaves the previous draft recoverable', async () => {
    const { db } = await openWebsiteDraft();
    const saved = draft();
    await saveWebsiteDraft(db, saved);
    db.close();
    await expect(saveWebsiteDraft(db, { ...saved, active: 'light' })).rejects.toThrow();

    const restored = await openWebsiteDraft();
    expect(restored.draft).toEqual(saved);
    restored.db.close();
  });
});
