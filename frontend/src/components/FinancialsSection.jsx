import { useRef, useState } from 'react';
import { mergePassThroughSuggestions, nightsBetween } from '../bookingLogic.js';
import { suggestFees } from '../bookingApi.js';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { FinancialLinesTable } from './FinancialLinesTable.jsx';
import { useOptions } from '../optionsContext.jsx';

const OPTION_EMOJIS = {
  Cash: '💵',
  'Bank transfer': '🏦',
  Card: '💳',
  'Revolut/Online': '🌐',
  Other: '📦',
  'Climate fee': '🌿',
  'City tax': '🏙️',
  'Tourism tax': '🧳',
  'Cleaning fee (pass-through)': '🧹',
};

function todayAsIsoDate() {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
}

function sumAmounts(rows) {
  return (rows || []).reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
}

function optionsWithCustomValues(baseOptions, rows, key) {
  const known = new Set(baseOptions.map((option) => option.value));
  const extra = (rows || [])
    .map((row) => row[key])
    .filter((value) => value && !known.has(value));
  return [
    ...baseOptions,
    ...extra.map((value) => ({ value, label: value })),
  ];
}

export function FinancialsSection({ form, onChange, mode, canManage, savedBooking = null }) {
  const { locale, t } = useLanguage();
  const { options } = useOptions();
  const [pendingRemove, setPendingRemove] = useState(null);
  const [pendingMarkPaid, setPendingMarkPaid] = useState(false);
  const [autoCalcNotice, setAutoCalcNotice] = useState('');
  const [autoCalcBusy, setAutoCalcBusy] = useState(false);
  const [pendingGrossAdd, setPendingGrossAdd] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsFor, setSuggestionsFor] = useState(null);
  const nextRowId = useRef(0);

  const newRowId = () => `new-${++nextRowId.current}`;
  const gross = Number(form.grossTotal || 0);
  const received = sumAmounts(form.payments);
  const costTotal = sumAmounts(form.costs);
  const passThroughTotal = sumAmounts(form.passThroughs);
  const balance = Math.round((gross - received) * 100) / 100;
  const net = Math.round((gross - passThroughTotal - costTotal) * 100) / 100;
  const savedNet = savedBooking?.netAfterBookingCosts != null && Number.isFinite(Number(savedBooking.netAfterBookingCosts))
    ? Number(savedBooking.netAfterBookingCosts) : null;
  const savedNetMismatch = savedNet != null && Math.abs(net - savedNet) > 0.005;
  const balanceStatus = balance > 0.005 ? 'due' : balance < -0.005 ? 'overpaid' : 'paid';
  const balanceStatusText = balanceStatus === 'due'
    ? t('Amount due')
    : balanceStatus === 'overpaid'
      ? t('Overpaid / credit')
      : t('Paid in full');

  const warnings = [];
  if (balanceStatus === 'due' && form.status === 'paid') {
    warnings.push(t('Booking is marked Paid but {amount} is still due.', { amount: formatMoney(balance, locale) }));
  }
  if (gross > 0 && received > gross + 0.005) {
    warnings.push(t('Payments exceed the gross total by {amount}.', { amount: formatMoney(received - gross, locale) }));
  }
  if (autoCalcNotice) warnings.push(autoCalcNotice);
  if (pendingGrossAdd && Number(form.grossTotal || 0) === pendingGrossAdd.grossAtCalc) {
    warnings.push(t('Pass-throughs added ({amount}). Gross total includes pass-throughs — add the fee if it is not already included.', { amount: formatMoney(pendingGrossAdd.amount, locale) }));
  }

  function updateList(kind, updater) {
    onChange({ ...form, [kind]: updater([...(form[kind] || [])]) });
  }

  function addRow(kind, row) {
    updateList(kind, (rows) => [...rows, { id: newRowId(), ...row }]);
  }

  function changeRow(kind, index, key, value) {
    updateList(kind, (rows) => {
      rows[index] = { ...rows[index], [key]: value };
      // Convenience: when pass-through category chosen and name empty, auto-fill name from category label.
      if (kind === 'passThroughs' && key === 'category' && value && !rows[index].name) {
        const cat = (options.categoryDefinitions || []).find((c) => c.id === value);
        if (cat) rows[index] = { ...rows[index], name: cat.label };
      }
      return rows;
    });
  }

  function requestRemove(kind, index, message) {
    const rows = form[kind] || [];
    const hasData = rows[index] && Object.entries(rows[index]).some(
      ([key, value]) => key !== 'id' && value !== '' && value != null,
    );
    if (!hasData) {
      updateList(kind, (list) => list.filter((_, i) => i !== index));
      return;
    }
    setPendingRemove({ kind, index, message });
  }

  function requestMarkPaid() {
    if (balance <= 0.005) return;
    setPendingMarkPaid(true);
  }

  function confirmMarkPaid() {
    setPendingMarkPaid(false);
    addRow('payments', {
      paymentDate: todayAsIsoDate(),
      amount: balance.toFixed(2),
      method: 'Cash',
      note: '',
    });
  }

  const stayNights = nightsBetween(form.startDate, form.endDate);
  const canAutoCalc = Boolean(form.assetId) && stayNights > 0;

  function rowsForSuggestionKind(kind) {
    if (kind === 'COST') return form.costs || [];
    if (kind === 'EXPENSE') return form.expenses || [];
    return form.passThroughs || [];
  }

  function suggestionStatus(suggestion) {
    const kind = suggestion.lineKind || 'PASSTHROUGH';
    const rows = rowsForSuggestionKind(kind);
    const byId = suggestion.sourceRuleId ? rows.find((r) => r.sourceRuleId === suggestion.sourceRuleId) : null;
    const byName = rows.find((r) => ((r.name || r.category || '')).toLowerCase() === ((suggestion.name || '')).toLowerCase());
    const match = byId || byName;
    if (!match) return 'new';
    const amount = Number(match.amount ?? match.total ?? 0);
    const sameAmount = Math.abs(amount - (Number(suggestion.amount) || 0)) <= 0.005;
    return sameAmount ? 'applied' : 'changed';
  }

  async function fetchSuggestions() {
    if (!canAutoCalc || autoCalcBusy) return;
    setAutoCalcBusy(true);
    setAutoCalcNotice('');
    try {
      const netTotal = (Number(form.grossTotal || 0) - (form.costs || []).reduce((sum, c) => sum + (Number(c.total || 0) || 0), 0)).toFixed(2);
      const result = await suggestFees(form.assetId, form.startDate, form.endDate, form.grossTotal, form.numberOfGuests, netTotal);
      const list = Array.isArray(result) ? result : [];
      setSuggestions(list);
      setSuggestionsFor({ assetId: form.assetId, startDate: form.startDate, endDate: form.endDate, grossTotal: String(form.grossTotal||''), guests: String(form.numberOfGuests||''), costs: JSON.stringify(form.costs||[]) });
      if (list.length === 0) setAutoCalcNotice(t('No fee rules matched this booking. You can add lines manually.'));
    } catch {
      setAutoCalcNotice(t('Auto-calc rules unavailable; enter lines manually.'));
    } finally {
      setAutoCalcBusy(false);
    }
  }

  function applySuggestionToKind(kind, rows, suggestion) {
    const next = [...rows];
    const idxById = suggestion.sourceRuleId ? next.findIndex((r) => r.sourceRuleId === suggestion.sourceRuleId) : -1;
    const idxByName = next.findIndex((r) => ((r.name || r.category || '')).toLowerCase() === ((suggestion.name || '')).toLowerCase());
    const idx = idxById >= 0 ? idxById : idxByName;
    if (kind === 'COST') {
      const row = { clientId: idx >= 0 ? next[idx].clientId : newRowId(), category: suggestion.category || suggestion.name || '', amount: String(Number(suggestion.amount || 0).toFixed(2)), note: suggestion.note || '', sourceRuleId: suggestion.sourceRuleId || null, ...(idx >= 0 ? { id: next[idx].id } : {}) };
      if (idx >= 0) next[idx] = { ...next[idx], ...row }; else next.push(row);
      return next;
    }
    if (kind === 'EXPENSE') {
      const row = { clientId: idx >= 0 ? next[idx].clientId : newRowId(), category: suggestion.category || suggestion.name || '', amount: String(Number(suggestion.amount || 0).toFixed(2)), note: suggestion.note || '', sourceRuleId: suggestion.sourceRuleId || null, date: form.startDate || todayAsIsoDate(), vendor: '', ...(idx >= 0 ? { id: next[idx].id } : {}) };
      if (idx >= 0) next[idx] = { ...next[idx], ...row }; else next.push(row);
      return next;
    }
    // PASSTHROUGH
    const { rows: merged } = mergePassThroughSuggestions(rows, [suggestion], { createId: newRowId });
    return merged;
  }

  function applySuggestion(suggestion) {
    const kind = suggestion.lineKind || 'PASSTHROUGH';
    const beforeRows = rowsForSuggestionKind(kind);
    const nextRows = applySuggestionToKind(kind, beforeRows, suggestion);
    const patch = kind === 'COST' ? { costs: nextRows } : kind === 'EXPENSE' ? { expenses: nextRows } : { passThroughs: nextRows };
    onChange({ ...form, ...patch });
    if (kind === 'PASSTHROUGH') {
      const addedAmount = Math.round((sumAmounts(nextRows) - sumAmounts(beforeRows)) * 100) / 100;
      if (addedAmount > 0.005) setPendingGrossAdd({ amount: addedAmount, grossAtCalc: gross });
    }
  }

  function applyAllSuggestions() {
    if (!suggestions.length) return;
    let nextForm = { ...form };
    const beforePass = [...(form.passThroughs || [])];
    let nextPass = beforePass;
    suggestions.forEach((s) => {
      const kind = s.lineKind || 'PASSTHROUGH';
      if (kind === 'COST') nextForm.costs = applySuggestionToKind('COST', nextForm.costs || [], s);
      else if (kind === 'EXPENSE') nextForm.expenses = applySuggestionToKind('EXPENSE', nextForm.expenses || [], s);
      else nextPass = applySuggestionToKind('PASSTHROUGH', nextPass, s);
    });
    nextForm.passThroughs = nextPass;
    onChange(nextForm);
    const addedAmount = Math.round((sumAmounts(nextPass) - sumAmounts(beforePass)) * 100) / 100;
    if (addedAmount > 0.005) setPendingGrossAdd({ amount: addedAmount, grossAtCalc: gross });
  }

  function addFeeToGross() {
    if (!pendingGrossAdd || Number(form.grossTotal || 0) !== pendingGrossAdd.grossAtCalc) return;
    const nextGross = Math.round((gross + pendingGrossAdd.amount) * 100) / 100;
    onChange({ ...form, grossTotal: nextGross.toFixed(2) });
    setPendingGrossAdd(null);
    setAutoCalcNotice('');
  }

  const toSelectOption = (item) => {
    const value = item.id ?? item.value;
    const label = item.label ?? item.value;
    const emoji = item.emoji ?? OPTION_EMOJIS[value] ?? '';
    return { value, label: emoji ? `${emoji} ${t(label)}` : t(label) };
  };
  const paymentMethods = optionsWithCustomValues(
    (options.paymentMethods || []).map(toSelectOption),
    form.payments,
    'method',
  );
  const costCategories = optionsWithCustomValues(
    (options.costCategories || []).map(toSelectOption),
    form.costs,
    'category',
  );
  const passThroughNames = optionsWithCustomValues(
    (options.passThroughNames || []).map(toSelectOption),
    form.passThroughs,
    'name',
  );
  const passThroughCategories = optionsWithCustomValues(
    (options.categoryDefinitions || [])
      .filter((c) => c.kind === 'PASSTHROUGH' && c.active && (!c.appliesToAssetType || c.appliesToAssetType === mode?.id))
      .map((c) => ({ value: c.id, label: c.icon ? `${c.icon} ${t(c.label)}` : t(c.label) })),
    form.passThroughs,
    'category',
  );

  return (
    <section className="form-section fin-section" aria-labelledby="financial-section-heading">
      <div className="panel-heading">
        <div>
          <h3 id="financial-section-heading">{t('Financials')}</h3>
          <p>{t('Gross total, payments, costs, and pass-throughs.')}</p>
        </div>
      </div>

      <fieldset disabled={!canManage} className="reset-fieldset">
        <div className="fin-controls">
          <label className="field fin-control-gross">
            <span>{t('Gross total (€)')}</span>
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={form.grossTotal ?? ''}
              onChange={(event) => onChange({ ...form, grossTotal: event.target.value })}
            />
          </label>
          <label className="field fin-control-due">
            <span>{t('Balance due date')}</span>
            <input
              type="date"
              value={form.dueDate ?? ''}
              onChange={(event) => onChange({ ...form, dueDate: event.target.value })}
            />
          </label>
          {canManage && balance > 0.005 && gross > 0 && (
            <button type="button" className="button button-muted fin-mark-paid" onClick={requestMarkPaid}>
              {t('Mark paid')} · {formatMoney(balance, locale)}
            </button>
          )}
        </div>

        <div className="fin-kpi-strip" aria-label={t('Financial summary')}>
          <div className="fin-kpi">
            <span className="fin-kpi-label">{t('Gross total')}</span>
            <strong className="fin-kpi-value">{formatMoney(gross, locale)}</strong>
            <small className="fin-kpi-hint">{t('Total charged to guest')}</small>
          </div>
          <div className="fin-kpi">
            <span className="fin-kpi-label">{t('Received')}</span>
            <strong className="fin-kpi-value">{formatMoney(received, locale)}</strong>
            <small className="fin-kpi-hint">{t('{count} payments', { count: (form.payments || []).length })}</small>
          </div>
          <div className={`fin-kpi fin-kpi-${balanceStatus}`}>
            <span className="fin-kpi-label">{t('Balance')}</span>
            <strong className="fin-kpi-value">{formatMoney(balance, locale)}</strong>
            <small className="fin-kpi-hint">{balanceStatusText}</small>
          </div>
          <div className="fin-kpi">
            <span className="fin-kpi-label">{t('Net after booking costs')}</span>
            <strong className="fin-kpi-value">{formatMoney(net, locale)}</strong>
            <small className="fin-kpi-hint">{t('Gross - pass-throughs - booking costs')}</small>
          </div>
        </div>

        <div className="fin-checks" aria-label={t('Financial checks')}>
          <div className="fin-checks-head">
            <h4>{t('Financial checks')}</h4>
            <span className="field-hint">{t('Checks compare this form with saved totals and configured rules.')}</span>
          </div>
          <div className="fin-checks-grid">
            <div className="fin-check-item">
              <span>{t('Net after booking costs')}</span>
              <strong>{formatMoney(net, locale)}</strong>
              <small>{t('Gross - pass-throughs - booking costs')}</small>
            </div>
            {savedNet != null && (
              <div className="fin-check-item">
                <span>{t('Saved net (booking record)')}</span>
                <strong>{formatMoney(savedNet, locale)}</strong>
                <small>{savedNetMismatch ? t('Unsaved financial changes') : t('Matches saved booking')}</small>
              </div>
            )}
          </div>
          <div className="finance-warnings" role="status">
            {warnings.length === 0
              ? <p className="fin-check-ok">✓ {t('No financial warnings')}</p>
              : warnings.map((warning) => <p className="finance-warning" key={warning}>{warning}</p>)}
          </div>
        </div>

        <div className="fin-ledgers">
          <FinancialLinesTable
            title={t('Payments received')}
            subtitle={t('What the guest is charged and has paid.')}
            columns={[
              { key: 'paymentDate', label: t('Date'), type: 'date' },
              { key: 'method', label: t('Method'), type: 'select', placeholder: t('Select'), options: paymentMethods },
              { key: 'note', label: t('Note'), type: 'text' },
              { key: 'amount', label: t('Amount (€)'), type: 'number', className: 'fin-amount' },
            ]}
            rows={form.payments || []}
            total={received}
            addLabel={t('Add payment')}
            emptyMessage={t('No payments yet — add a deposit/payment.')}
            removeAriaLabel={t('Remove payment')}
            removeConfirmMessage={t('Remove this payment?')}
            removeKind="payments"
            onAdd={() => addRow('payments', { paymentDate: form.startDate || todayAsIsoDate(), amount: '', method: 'Cash', note: '' })}
            onChangeRow={(index, key, value) => changeRow('payments', index, key, value)}
            onRequestRemove={requestRemove}
          />

          <div className="fin-owner-stack">
            <FinancialLinesTable
              title={t('Costs (owner)')}
              subtitle={t('Owner costs (incl. commission)')}
              columns={[
                { key: 'costDate', label: t('Date'), type: 'date' },
                { key: 'category', label: t('Category'), type: 'select', placeholder: t('Select'), options: costCategories },
                { key: 'note', label: t('Note'), type: 'text' },
                { key: 'amount', label: t('Amount (€)'), type: 'number', className: 'fin-amount' },
              ]}
              rows={form.costs || []}
              total={costTotal}
              addLabel={t('Add cost')}
              emptyMessage={t('No costs yet — add commission or another booking cost.')}
              removeAriaLabel={t('Remove cost')}
              removeConfirmMessage={t('Remove this cost?')}
              removeKind="costs"
              onAdd={() => addRow('costs', { costDate: form.startDate || todayAsIsoDate(), category: 'COMMISSION', amount: '', note: '' })}
              onChangeRow={(index, key, value) => changeRow('costs', index, key, value)}
              onRequestRemove={requestRemove}
            />

            <FinancialLinesTable
              title={t('Pass-throughs (collect & remit)')}
              subtitle={t('Collected & remitted')}
              columns={[
                { key: 'category', label: t('Category'), type: 'select', placeholder: t('Select'), options: passThroughCategories },
                { key: 'name', label: t('Name'), type: 'text', placeholder: t('Name') },
                { key: 'note', label: t('Note'), type: 'text' },
                { key: 'amount', label: t('Amount (€)'), type: 'number', className: 'fin-amount' },
              ]}
              rows={form.passThroughs || []}
              total={passThroughTotal}
              addLabel={t('Add line')}
              emptyMessage={t('No pass-throughs yet.')}
              removeAriaLabel={t('Remove pass-through')}
              removeConfirmMessage={t('Remove this pass-through?')}
              removeKind="passThroughs"
              actions={(
                <div className="fin-auto-calc" style={{display:'grid', gap:'8px'}}>
                  <div style={{display:'flex', gap:'8px', flexWrap:'wrap', alignItems:'center'}}>
                    <button
                      type="button"
                      className="button button-muted"
                      disabled={!canAutoCalc || autoCalcBusy}
                      title={canAutoCalc ? undefined : t('Select a resource and stay dates first')}
                      onClick={fetchSuggestions}
                    >
                      {autoCalcBusy ? t('Loading...') : t('Get fee suggestions')}
                    </button>
                    {suggestions.length > 0 && (
                      <button type="button" className="button button-muted" onClick={applyAllSuggestions}>
                        {t('Apply all suggestions')}
                      </button>
                    )}
                    {pendingGrossAdd && Number(form.grossTotal || 0) === pendingGrossAdd.grossAtCalc && (
                      <button type="button" className="button button-primary" onClick={addFeeToGross}>
                        {t('Add {amount} to Gross total', { amount: formatMoney(pendingGrossAdd.amount, locale) })}
                      </button>
                    )}
                    <small className="field-hint">
                      {canAutoCalc
                        ? t('Suggestions are calculated from fee rules. Review before applying.')
                        : t('Select a resource and stay dates first')}
                    </small>
                  </div>
                  {suggestions.length > 0 && (() => {
                    const stale = suggestionsFor && (suggestionsFor.assetId !== form.assetId || suggestionsFor.startDate !== form.startDate || suggestionsFor.endDate !== form.endDate || suggestionsFor.grossTotal !== String(form.grossTotal||'') || suggestionsFor.guests !== String(form.numberOfGuests||'') || suggestionsFor.costs !== JSON.stringify(form.costs||[]));
                    return (
                    <div className="field-hint" style={{display:'grid', gap:'6px'}}>
                      {stale && <div style={{color:'#b26a00'}}>⚠ {t('Inputs changed since suggestions were calculated. Recalculate to refresh math.')}</div>}
                      {suggestions.map((s, idx) => {
                        const status = suggestionStatus(s);
                        return (
                          <div key={`${s.sourceRuleId || s.name}-${idx}`} style={{display:'grid', gap:'4px', padding:'6px 0', borderBottom:'1px solid #eee'}}>
                            <div style={{display:'flex', gap:'8px', alignItems:'center', flexWrap:'wrap'}}>
                              <span><strong>{s.name}</strong> — {formatMoney(Number(s.amount || 0), locale)}</span>
                              <span style={{opacity:0.75}}>[{s.lineKind || 'PASSTHROUGH'}{s.category ? ` / ${s.category}` : ''}]</span>
                              <span>{status === 'applied' ? `✓ ${t('Applied')}` : status === 'changed' ? `⚠ ${t('Changed')}` : t('Not added')}</span>
                              {status !== 'applied' && (
                                <button type="button" className="button button-muted" onClick={() => applySuggestion(s)}>
                                  {status === 'changed' ? t('Update') : t('Add')}
                                </button>
                              )}
                            </div>
                            <div style={{opacity:0.85, fontFamily:'monospace', fontSize:'0.92em'}}>
                              {t('Why')}: {s.note || t('rule match')} → {formatMoney(Number(s.amount || 0), locale)}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    );
                  })()}
                </div>
              )}
              onAdd={() => addRow('passThroughs', { category: '', name: '', amount: '', note: '' })}
              onChangeRow={(index, key, value) => changeRow('passThroughs', index, key, value)}
              onRequestRemove={requestRemove}
            />
          </div>
        </div>

        <div className="fin-reconcile" aria-label={t('Reconciliation')}>
          <div className="fin-reconcile-row">
            <span className="fin-reconcile-label">{t('Guest (payment)')}</span>
            <span className="fin-reconcile-formula">
              {t('Gross total')} <strong>{formatMoney(gross, locale)}</strong>
              {' − '}{t('Received')} <strong>{formatMoney(received, locale)}</strong>
              {' = '}<strong className={`fin-reconcile-result fin-reconcile-${balanceStatus}`}>{formatMoney(balance, locale)}</strong>
              <span className="fin-reconcile-note">{balanceStatusText}</span>
            </span>
          </div>
          <div className="fin-reconcile-row">
            <span className="fin-reconcile-label">{t('Owner / Remit (breakdown)')}</span>
            <span className="fin-reconcile-formula">
              {t('Gross total')} <strong>{formatMoney(gross, locale)}</strong>
              {' − '}{t('Collected & remitted')} <strong>{formatMoney(passThroughTotal, locale)}</strong>
              {' − '}{t('Costs')} <strong>{formatMoney(costTotal, locale)}</strong>
              {' = '}<strong className="fin-reconcile-result">{formatMoney(net, locale)}</strong>
              <span className="fin-reconcile-note">{t('Net after booking costs')}</span>
            </span>
          </div>
        </div>
      </fieldset>

      <ConfirmDialog
        open={Boolean(pendingRemove)}
        title={t('Remove line')}
        message={pendingRemove?.message}
        confirmLabel={t('Remove')}
        cancelLabel={t('Cancel')}
        tone="danger"
        onCancel={() => setPendingRemove(null)}
        onConfirm={() => {
          if (!pendingRemove) return;
          updateList(pendingRemove.kind, (rows) => rows.filter((_, index) => index !== pendingRemove.index));
          setPendingRemove(null);
        }}
      />

      <ConfirmDialog
        open={pendingMarkPaid}
        title={t('Mark paid')}
        message={t('Add a payment of {amount} to mark this booking fully paid?', { amount: formatMoney(balance, locale) })}
        confirmLabel={t('Mark paid')}
        cancelLabel={t('Cancel')}
        tone="warning"
        onCancel={() => setPendingMarkPaid(false)}
        onConfirm={confirmMarkPaid}
      />
    </section>
  );
}
