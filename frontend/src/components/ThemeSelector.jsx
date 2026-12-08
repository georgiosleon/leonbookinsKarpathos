import { useEffect, useState } from 'react';
import { THEMES, getStoredTheme, storeTheme } from '../theme.js';
import { useLanguage } from '../i18n.jsx';

export function ThemeSelector() {
  const { t } = useLanguage();
  const [theme, setTheme] = useState(getStoredTheme);

  useEffect(() => {
    storeTheme(theme);
  }, [theme]);

  return (
    <label className="language-selector">
      <span className="visually-hidden">{t('Theme')}</span>
      <select
        aria-label={t('Theme')}
        value={theme}
        onChange={(event) => setTheme(event.target.value)}
      >
        {THEMES.map(({ id, label }) => (
          <option key={id} value={id}>{t(label)}</option>
        ))}
      </select>
    </label>
  );
}
