import { useEffect, useState } from 'react';
import { useLanguage } from '../i18n.jsx';
import { extractBookingFromText } from '../bookingAutofill.js';
import { fetchActiveAutofillRules } from '../bookingApi.js';

const FIELD_LABELS = {
  name: 'Guest name',
  startDate: 'Check-in (From)',
  endDate: 'Check-out (To)',
  numOfGuests: 'Guests',
  charge: 'Total charge (€)',
  email: 'Email',
  platformReservationId: 'Reservation / confirmation code',
};

const FIELD_ORDER = ['name', 'startDate', 'endDate', 'numOfGuests', 'charge', 'platformReservationId', 'email'];

export function AutofillBookingModal({ open, onClose, onApply }) {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [rules, setRules] = useState([]);

  useEffect(() => {
    if (!open) return;
    setText('');
    setResult(null);
    fetchActiveAutofillRules().then(setRules).catch(() => setRules([]));
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  function analyze() {
    setResult(extractBookingFromText(text, rules));
  }

  function updateField(key, value) {
    setResult((current) => {
      if (!current) return current;
      const existing = current.fields[key] || { confidence: 'manual', source: 'Edited' };
      return { ...current, fields: { ...current.fields, [key]: { ...existing, value, confidence: 'manual', source: 'Edited' } } };
    });
  }

  function apply() {
    if (!result) return;
    const payload = {};
    for (const key of FIELD_ORDER) {
      const entry = result.fields[key];
      const value = entry?.value?.trim?.() ?? entry?.value;
      if (value) payload[key] = String(value);
    }
    onApply(payload);
  }

  const foundCount = result ? FIELD_ORDER.filter((k) => result.fields[k]?.value).length : 0;

  return (
    <div className="dialog-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <section className="panel" role="dialog" aria-modal="true" aria-labelledby="autofill-dialog-heading" style={{ width: 'min(920px, 96vw)', maxHeight: '90vh', overflow: 'auto' }}>
        <div className="panel-heading">
          <div>
            <h2 id="autofill-dialog-heading">✨ {t('Autofill booking from text')}</h2>
            <p>{t('Paste a booking email/text. We will try to extract details. Review before applying.')}</p>
          </div>
        </div>

        <label className="field" style={{ marginTop: '0.75rem' }}>
          <span>{t('Booking email / text')}</span>
          <textarea rows="10" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Paste booking confirmation text here...')} />
        </label>

        <div className="form-actions" style={{ marginTop: '0.75rem' }}>
          <button type="button" className="button button-primary" onClick={analyze} disabled={!text.trim()}>🔎 {t('Analyze')}</button>
          <button type="button" className="button button-muted" onClick={() => { setText(''); setResult(null); }}>{t('Clear')}</button>
          <button type="button" className="button button-muted" onClick={onClose}>{t('Close')}</button>
        </div>

        {result && (
          <div style={{ marginTop: '1rem' }}>
            <p className="feedback" role="status">
              {foundCount > 0
                ? t('Found {count} field(s). Review and edit before applying.', { count: foundCount })
                : t('No booking details found. You can still fill the form manually.')}
            </p>
            {result.warnings?.length > 0 && <p className="field-hint field-hint-warning" role="status">{result.warnings.join(' ')}</p>}

            <div className="form-grid" style={{ marginTop: '0.75rem' }}>
              {FIELD_ORDER.map((key) => {
                const entry = result.fields[key];
                const confidence = entry?.confidence;
                const status = !entry?.value ? t('Not found') : confidence === 'high' ? t('Found') : confidence === 'manual' ? t('Edited') : t('Not sure');
                return (
                  <label className="field" key={key}>
                    <span>{t(FIELD_LABELS[key])}</span>
                    <input
                      value={entry?.value || ''}
                      onChange={(e) => updateField(key, e.target.value)}
                      placeholder={t('Not found')}
                    />
                    <span className={`field-hint ${confidence === 'low' ? 'field-hint-warning' : ''}`}>
                      {status}{entry?.source ? ` · ${t(entry.source)}` : ''}
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="form-actions" style={{ marginTop: '1rem' }}>
              <button type="button" className="button button-primary" onClick={apply} disabled={foundCount === 0}>✅ {t('Apply to form')}</button>
              <button type="button" className="button button-muted" onClick={onClose}>{t('Cancel')}</button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
