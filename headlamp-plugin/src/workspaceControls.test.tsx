import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactElement } from '../../node_modules/react/index.js';
import { createRoot, type Root } from '../../node_modules/react-dom/client.js';
import ColorField from '../../src/components/ColorField';
import WorkspaceControls from '../../src/components/WorkspaceControls';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const roots: Root[] = [];

function render(element: ReactElement) {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  roots.push(root);
  act(() => root.render(element));
  return container;
}

afterEach(() => {
  act(() => roots.splice(0).forEach(root => root.unmount()));
  document.body.replaceChildren();
});

describe('responsive workspace controls', () => {
  it('switches the active theme variant', () => {
    const onActiveChange = vi.fn();

    const container = render(createElement(WorkspaceControls, {
      active: 'light',
      onActiveChange,
      pane: 'editor',
      onPaneChange: vi.fn(),
    }));
    const darkButton = Array.from(container.querySelectorAll('button'))
      .find(button => button.textContent === 'Dark');

    expect(darkButton).toBeTruthy();
    act(() => darkButton?.click());

    expect(onActiveChange).toHaveBeenCalledWith('dark');
  });

  it('offers editor and preview controls at the narrow-container breakpoint', () => {
    const onPaneChange = vi.fn();

    const container = render(createElement(WorkspaceControls, {
      active: 'light',
      onActiveChange: vi.fn(),
      pane: 'editor',
      onPaneChange,
    }));
    const previewButton = Array.from(container.querySelectorAll('button'))
      .find(button => button.textContent === 'Preview');

    expect(container.querySelector('[aria-label="Workspace view"]')).toBeTruthy();
    expect(document.head.textContent).toMatch(/@container\s*\(max-width:\s*800px\)/);
    expect(previewButton).toBeTruthy();
    act(() => previewButton?.click());

    expect(onPaneChange).toHaveBeenCalledWith('preview');
  });
});

describe('keyboard colour picker', () => {
  it('opens from the keyboard, focuses the hex input, and restores swatch focus on Escape', async () => {
    const container = render(createElement(ColorField, {
      label: 'Primary',
      value: '#112233',
      onChange: vi.fn(),
      description: 'Primary theme colour',
      onHighlight: vi.fn(),
      onClearHighlight: vi.fn(),
    }));

    const swatch = container.querySelector<HTMLButtonElement>(
      'button[aria-label="Edit Primary colour"]'
    );
    expect(swatch).toBeTruthy();
    if (!swatch) return;
    swatch.focus();
    const user = userEvent.setup();
    await act(async () => user.keyboard('{Enter}'));

    const dialog = document.querySelector<HTMLElement>(
      '[role="dialog"][aria-label="Primary colour picker"]'
    );
    const hexInput = document.querySelector<HTMLInputElement>(
      'input[aria-label="Primary hex colour"]'
    );

    expect(swatch.getAttribute('aria-expanded')).toBe('true');
    expect(dialog?.contains(hexInput)).toBe(true);
    expect(document.activeElement).toBe(hexInput);

    await act(async () => user.keyboard('{Escape}'));

    expect(swatch.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(swatch);
  });
});
