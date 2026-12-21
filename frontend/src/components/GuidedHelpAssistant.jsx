import { useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage } from '../i18n.jsx';
import { pageHelp } from '../helpContent.js';

const QUICK_TOPICS = [
  { id: 'add-booking', label: 'Add a booking', keywords: ['add', 'booking', 'save', 'new'], answer: ['Go to Bookings.', 'Fill Guest name, From/To, Room, Guests, and Agency.', 'Check financials (total, received, commission).', 'Click SAVE. Use RESET to clear the form.'] },
  { id: 'mark-paid', label: 'Mark booking paid', keywords: ['paid', 'balance', 'received', 'mark'], answer: ['Open Dashboard → Needs attention.', 'Click "Mark paid" on the booking and confirm.', 'This sets Received = Charge - Commission and Balance = 0 (then status becomes Paid).', 'You can also do it manually in the booking form and press SAVE.'] },
  { id: 'climate-fee', label: 'Climate fee', keywords: ['climate', 'fee', 'tax', 'accommodation'], answer: ['Climate fee is calculated automatically by room type and season (per night).', 'It is included in Total charged but shown separately.', 'Accommodation subtotal = Total charged − Climate fee.', 'Net profit excludes climate fee (pass-through).'] },
  { id: 'reports', label: 'Reports / export', keywords: ['report', 'pdf', 'export', 'profit', 'aade'], answer: ['Open Reports.', 'Bookings report: choose dates/filters, review totals, export PDF.', 'Profit report: choose period and Refresh.', 'Compliance: pick month for AADE/climate-fee reports and export PDFs.'] },
  { id: 'autofill', label: 'Autofill booking', keywords: ['autofill', 'email', 'paste', 'import'], answer: ['On Bookings, click "Autofill".', 'Paste booking email/text and click Analyze.', 'Review/edit extracted fields, then Apply to form.', 'It does not save automatically — press SAVE when ready.'] },
  { id: 'expenses', label: 'Add expense', keywords: ['expense', 'cost', 'vendor'], answer: ['Open Expenses.', 'Select Property, Date, Category, and Amount.', 'Optionally link a booking (filtered by date/property).', 'Save. Use filters/edit/delete in the table below.'] },
];

// i18n key registration for guided-help dynamic strings (build validator).
function guidedHelpI18nKeys(tt) {
  return [
    tt('Add a booking'), tt('Mark booking paid'), tt('Climate fee'), tt('Reports / export'), tt('Autofill booking'), tt('Add expense'),
    tt('Go to Bookings.'),
    tt('Fill Guest name, From/To, Room, Guests, and Agency.'),
    tt('Check financials (total, received, commission).'),
    tt('Click SAVE. Use RESET to clear the form.'),
    tt('Open Dashboard → Needs attention.'),
    tt('Click "Mark paid" on the booking and confirm.'),
    tt('This sets Received = Charge - Commission and Balance = 0 (then status becomes Paid).'),
    tt('You can also do it manually in the booking form and press SAVE.'),
    tt('Climate fee is calculated automatically by room type and season (per night).'),
    tt('It is included in Total charged but shown separately.'),
    tt('Accommodation subtotal = Total charged − Climate fee.'),
    tt('Net profit excludes climate fee (pass-through).'),
    tt('Open Reports.'),
    tt('Bookings report: choose dates/filters, review totals, export PDF.'),
    tt('Profit report: choose period and Refresh.'),
    tt('Compliance: pick month for AADE/climate-fee reports and export PDFs.'),
    tt('On Bookings, click "Autofill".'),
    tt('Paste booking email/text and click Analyze.'),
    tt('Review/edit extracted fields, then Apply to form.'),
    tt('It does not save automatically — press SAVE when ready.'),
    tt('Open Expenses.'),
    tt('Select Property, Date, Category, and Amount.'),
    tt('Optionally link a booking (filtered by date/property).'),
    tt('Save. Use filters/edit/delete in the table below.'),
  ];
}
void guidedHelpI18nKeys;

function normalize(text) {
  return String(text || '').toLowerCase();
}

function buildSearchIndex() {
  const entries = [];
  Object.entries(pageHelp).forEach(([page, section]) => {
    (section.items || []).forEach((item, idx) => {
      entries.push({ id: `page-${page}-${idx}`, page, title: section.title, text: item, keywords: normalize(item) });
    });
  });
  QUICK_TOPICS.forEach((topic) => {
    entries.push({ id: `topic-${topic.id}`, page: 'quick', title: topic.label, text: topic.answer.join(' '), keywords: normalize([topic.label, ...topic.keywords, ...topic.answer].join(' ')), answer: topic.answer });
  });
  return entries;
}

export function GuidedHelpAssistant({ currentPage = 'bookings' }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(null);
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const index = useMemo(() => buildSearchIndex(), []);

  useEffect(() => {
    if (!open) return;
    const tmr = window.setTimeout(() => inputRef.current?.focus(), 50);
    return () => window.clearTimeout(tmr);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    const onDown = (e) => { if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, [open]);

  const results = useMemo(() => {
    const q = normalize(query).trim();
    if (!q) {
      const pageTitle = pageHelp[currentPage]?.title || 'This page';
      const pageItems = (pageHelp[currentPage]?.items || []).slice(0, 4).map((text, idx) => ({ id: `ctx-${idx}`, title: pageTitle, text }));
      return { quick: QUICK_TOPICS, pageItems };
    }
    const terms = q.split(/\s+/).filter(Boolean);
    const matches = index.filter((entry) => terms.every((term) => entry.keywords.includes(term))).slice(0, 8);
    return { quick: [], pageItems: [], matches };
  }, [query, index, currentPage]);

  const activeTopic = selected ? QUICK_TOPICS.find((x) => x.id === selected) : null;

  return (
    <div className="guided-help" ref={rootRef}>
      <button type="button" className="button button-muted guided-help-launcher" onClick={() => setOpen((v) => !v)} aria-expanded={open} aria-controls="guided-help-panel" title={t('Guided help')}>
        <span aria-hidden="true">🧭</span> {t('Guide')}
      </button>

      {open && (
        <div className="guided-help-panel panel" id="guided-help-panel" role="dialog" aria-label={t('Guided help')}>
          <div className="guided-help-header">
            <div>
              <h2 style={{ margin: 0, fontSize: '1rem' }}>{t('Guided help')}</h2>
              <p className="field-hint" style={{ margin: '4px 0 0' }}>{t('Quick answers from app help (no AI).')}</p>
            </div>
            <button type="button" className="button button-muted" onClick={() => setOpen(false)} aria-label={t('Close')}>✕</button>
          </div>

          <label className="field" style={{ marginTop: '10px' }}>
            <span>{t('What do you need help with?')}</span>
            <input ref={inputRef} type="search" value={query} onChange={(e) => { setQuery(e.target.value); setSelected(null); }} placeholder={t('Try: mark paid, climate fee, autofill...')} />
          </label>

          {!query.trim() && (
            <>
              <p className="guided-help-section-title">{t('Common tasks')}</p>
              <div className="guided-help-chips">
                {QUICK_TOPICS.map((topic) => (
                  <button key={topic.id} type="button" className={`button ${selected === topic.id ? 'button-primary' : 'button-muted'}`} onClick={() => setSelected(topic.id)}>
                    {t(topic.label)}
                  </button>
                ))}
              </div>
            </>
          )}

          {activeTopic && !query.trim() && (
            <div className="guided-help-answer">
              <p className="guided-help-answer-title">{t(activeTopic.label)}</p>
              <ol>
                {activeTopic.answer.map((step) => <li key={step}>{t(step)}</li>)}
              </ol>
            </div>
          )}

          {!query.trim() && !activeTopic && (
            <>
              <p className="guided-help-section-title">{t('Tips for this page')}</p>
              <ul className="guided-help-list">
                {results.pageItems.map((item) => <li key={item.id}>{t(item.text)}</li>)}
              </ul>
            </>
          )}

          {query.trim() && (
            <>
              <p className="guided-help-section-title">{t('Results')}</p>
              {results.matches?.length ? (
                <ul className="guided-help-list">
                  {results.matches.map((item) => (
                    <li key={item.id}>
                      <strong>{t(item.title)}:</strong> {t(item.text)}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="field-hint">{t('No matching help found. Try another word, or open the page Help button.')}</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
