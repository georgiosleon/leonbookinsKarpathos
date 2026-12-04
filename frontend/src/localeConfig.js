export const supportedLanguages = [
  { code: 'en', name: 'English', locale: 'en-GB' },
  { code: 'el', name: 'Greek', locale: 'el-GR' },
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
