const STORAGE_KEY = 'karpathos-theme';

export const THEMES = [
  { id: 'light', label: 'Light' },
  { id: 'high-contrast', label: 'High contrast' },
  { id: 'retro-light', label: 'Retro light' },
  { id: 'girly', label: 'Girly' },
  { id: 'boyish', label: 'Boyish' },
];

export function getStoredTheme() {
  if (typeof window === 'undefined') return 'high-contrast';
  const value = window.localStorage.getItem(STORAGE_KEY);
  return THEMES.some((t) => t.id === value) ? value : 'high-contrast';
}

export function applyTheme(themeId) {
  const theme = THEMES.some((t) => t.id === themeId) ? themeId : 'high-contrast';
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
