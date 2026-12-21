const STORAGE_KEY = 'karpathos-theme';

export const THEMES = [
  { id: 'light', label: 'Clean Light' },
  { id: 'pro', label: 'Pro (Slate)' },
  { id: 'vaadin', label: 'Professional Blue' },
  { id: 'boyish', label: 'Soft Blue' },
  { id: 'girly', label: 'Soft Rose' },
  { id: 'swing', label: 'Classic Gray' },
  { id: 'hacker-blue', label: 'Dark Contrast' },
  { id: 'windows-95', label: 'Retro 95' },
];

function normalizeTheme(themeId) {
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
