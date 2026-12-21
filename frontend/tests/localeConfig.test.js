import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import i18next from 'i18next';
import { interpolationOptions } from '../src/i18nConfig.js';
import {
  defaultLanguage,
  getLocale,
  resolveLanguage,
  supportedLanguages,
} from '../src/localeConfig.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const localesDir = path.resolve(__dirname, '../src/locales');

function readLocale(code) {
  return JSON.parse(fs.readFileSync(path.join(localesDir, code, 'translation.json'), 'utf8'));
}

test('supports configured locales and default language', () => {
  assert.deepEqual(
    supportedLanguages.map(({ code }) => code),
    ['en', 'el', 'fr', 'de', 'it', 'pl', 'es', 'ro', 'nl', 'pt', 'cs', 'hu', 'sv'],
  );
  assert.equal(defaultLanguage, 'en');
  // every supported language has a locale folder and translation file
  for (const { code } of supportedLanguages) {
    const data = readLocale(code);
    assert.equal(typeof data, 'object');
    assert.ok(Object.keys(data).length > 0, `${code} translations should not be empty`);
  }
});

test('falls back to English for unsupported language codes', () => {
  assert.equal(resolveLanguage('xx'), 'en');
  assert.equal(resolveLanguage('unknown'), 'en');
  assert.equal(resolveLanguage(undefined), 'en');
  assert.equal(resolveLanguage('en'), 'en');
  assert.equal(resolveLanguage('el'), 'el');
});

test('maps language codes to locale-aware date and currency formats', () => {
  assert.equal(getLocale('en'), 'en-GB');
  assert.equal(getLocale('el'), 'el-GR');
  assert.equal(getLocale('unknown'), 'en-GB');
});

test('interpolates every dynamic translation in all supported languages', async () => {
  const resources = {};
  for (const { code } of supportedLanguages) {
    resources[code] = { translation: readLocale(code) };
  }
  const en = resources.en.translation;

  const instance = i18next.createInstance();
  await instance.init({
    lng: defaultLanguage,
    fallbackLng: 'en',
    resources,
    interpolation: interpolationOptions,
    initImmediate: false,
  });

  const interpolatedEntries = Object.entries(en).filter(([, value]) => /\{\w+\}/.test(value));
  for (const { code } of supportedLanguages) {
    await instance.changeLanguage(code);
    for (const [key, value] of interpolatedEntries) {
      const placeholders = [...value.matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
      const options = Object.fromEntries(placeholders.map((name) => [
        name,
        name === 'count' ? 7 : `${name}-value`,
      ]));
      const translated = instance.t(key, options);
      assert.doesNotMatch(translated, /\{\w+\}/, `${code}: ${key}`);
    }
  }
});
