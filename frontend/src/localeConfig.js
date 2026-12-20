export const supportedLanguages = [
  { code: 'en', name: 'English', locale: 'en-GB' },
  { code: 'el', name: 'Greek', locale: 'el-GR' },
  { code: 'fr', name: 'French', locale: 'fr-FR' },
  { code: 'de', name: 'German', locale: 'de-DE' },
  { code: 'it', name: 'Italian', locale: 'it-IT' },
  { code: 'pl', name: 'Polish', locale: 'pl-PL' },
  { code: 'es', name: 'Spanish', locale: 'es-ES' },
  { code: 'ro', name: 'Romanian', locale: 'ro-RO' },
  { code: 'nl', name: 'Dutch', locale: 'nl-NL' },
  { code: 'pt', name: 'Portuguese', locale: 'pt-PT' },
  { code: 'cs', name: 'Czech', locale: 'cs-CZ' },
  { code: 'hu', name: 'Hungarian', locale: 'hu-HU' },
  { code: 'sv', name: 'Swedish', locale: 'sv-SE' },
];

export const defaultLanguage = 'en';
export const languageStorageKey = 'booking-language';

export function resolveLanguage(value) {
  return supportedLanguages.some(({ code }) => code === value)
    ? value
    : defaultLanguage;
}

export function getLocale(language) {
  return supportedLanguages.find(({ code }) => code === resolveLanguage(language)).locale;
}
