import test from 'node:test';
import assert from 'node:assert/strict';
import { THEMES, applyTheme, getStoredTheme, storeTheme } from '../src/theme.js';

function withMockWindow(run) {
  const prevWindow = globalThis.window;
  const prevDocument = globalThis.document;
  const store = new Map();
  globalThis.window = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
    },
  };
  const attrs = {};
  globalThis.document = { documentElement: { dataset: attrs } };
  try {
    return run({ store, attrs });
  } finally {
    if (prevWindow === undefined) delete globalThis.window; else globalThis.window = prevWindow;
    if (prevDocument === undefined) delete globalThis.document; else globalThis.document = prevDocument;
  }
}

test('themes include the supported choices and default to high-contrast', () => {
  assert.deepEqual(THEMES.map((t) => t.id), ['light', 'high-contrast', 'retro-light', 'girly', 'boyish']);
  withMockWindow(({ attrs }) => {
    assert.equal(getStoredTheme(), 'high-contrast');
    assert.equal(applyTheme('unknown'), 'high-contrast');
    assert.equal(attrs.theme, 'high-contrast');
  });
});

test('stores and applies selected theme', () => {
  withMockWindow(({ store, attrs }) => {
    assert.equal(storeTheme('retro-light'), 'retro-light');
    assert.equal(store.get('karpathos-theme'), 'retro-light');
    assert.equal(attrs.theme, 'retro-light');
    assert.equal(getStoredTheme(), 'retro-light');
  });
});
