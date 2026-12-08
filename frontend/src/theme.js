const STORAGE_KEY = 'karpathos-theme';

export const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'girly', label: 'Girly' },
  { id: 'boyish', label: 'Boyish' },
  { id: 'cyber-purple', label: 'Cyber - purple' },
];

function normalizeTheme(themeId) {
  if (themeId === 'cyber' || themeId === 'cyber-green' || themeId === 'cyber-red' || themeId === 'cyber-blue') return 'cyber-purple';
  return THEMES.some((t) => t.id === themeId) ? themeId : 'light';
}

export function getStoredTheme() {
  if (typeof window === 'undefined') return 'light';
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
