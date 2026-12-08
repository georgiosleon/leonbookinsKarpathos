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

test('themes include the supported choices and default to light', () => {
  assert.deepEqual(THEMES.map((t) => t.id), ['light', 'girly', 'boyish', 'hacker-blue', 'windows-95', 'swing', 'vaadin']);
  withMockWindow(({ attrs }) => {
    assert.equal(getStoredTheme(), 'light');
    assert.equal(applyTheme('unknown'), 'light');
    assert.equal(attrs.theme, 'light');
  });
});

test('stores and applies selected theme', () => {
  withMockWindow(({ store, attrs }) => {
    assert.equal(storeTheme('hacker-blue'), 'hacker-blue');
    assert.equal(store.get('karpathos-theme'), 'hacker-blue');
    assert.equal(attrs.theme, 'hacker-blue');
    assert.equal(getStoredTheme(), 'hacker-blue');
  });
});
