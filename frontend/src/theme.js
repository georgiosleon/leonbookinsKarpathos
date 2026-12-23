const STORAGE_KEY = 'karpathos-theme';

export const THEMES = [
  { id: 'pro', label: 'Pro' },
  { id: 'girly', label: 'Soft Rose' },
  { id: 'hacker-blue', label: 'Dark' },
  { id: 'windows-95', label: 'Retro' },
];

function normalizeTheme(themeId) {
  return THEMES.some((t) => t.id === themeId) ? themeId : 'pro';
}

export function getStoredTheme() {
  if (typeof window === 'undefined') return 'pro';
  const value = window.localStorage.getItem(STORAGE_KEY);
  return normalizeTheme(value);
}

export function applyTheme(themeId) {
  const theme = normalizeTheme(themeId);
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.theme = theme;
  }
  return theme;
}

export function storeTheme(themeId) {
  const theme = applyTheme(themeId);
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(STORAGE_KEY, theme);
  }
  return theme;
}
