import { useEffect, useRef, useState } from 'react';
import { estimateClimateFee, mergePassThroughSuggestions, nightsBetween } from '../bookingLogic.js';
import { suggestPassThroughs } from '../bookingApi.js';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { FinancialLinesTable } from './FinancialLinesTable.jsx';
import { COST_CATEGORIES } from '../financeCategories.js';

const PAYMENT_METHODS = [
  { value: 'Cash', labelKey: 'Cash', emoji: '💵' },
  { value: 'Bank transfer', labelKey: 'Bank transfer', emoji: '🏦' },
  { value: 'Card', labelKey: 'Card', emoji: '💳' },
  { value: 'Revolut/Online', labelKey: 'Revolut/Online', emoji: '🌐' },
  { value: 'Other', labelKey: 'Other', emoji: '📦' },
];

const PASS_THROUGH_NAMES = [
  { value: 'Climate fee', labelKey: 'Climate fee', emoji: '🌿' },
  { value: 'City tax', labelKey: 'City tax', emoji: '🏙️' },
  { value: 'Tourism tax', labelKey: 'Tourism tax', emoji: '🧳' },
  { value: 'Cleaning fee (pass-through)', labelKey: 'Cleaning fee (pass-through)', emoji: '🧹' },
  { value: 'Other', labelKey: 'Other', emoji: '📦' },
];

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
  const [pendingRemove, setPendingRemove] = useState(null);
  const [pendingMarkPaid, setPendingMarkPaid] = useState(false);
  const [autoCalcNotice, setAutoCalcNotice] = useState('');
  const [autoCalcBusy, setAutoCalcBusy] = useState(false);
  const [pendingGrossAdd, setPendingGrossAdd] = useState(null);
  const [ruleClimateFee, setRuleClimateFee] = useState(null);
  const nextRowId = useRef(0);

  const newRowId = () => `new-${++nextRowId.current}`;
  const gross = Number(form.grossTotal || 0);
  const received = sumAmounts(form.payments);
  const costTotal = sumAmounts(form.costs);
  const passThroughTotal = sumAmounts(form.passThroughs);
  const balance = Math.round((gross - received) * 100) / 100;
  const net = Math.round((gross - passThroughTotal - costTotal) * 100) / 100;
  const actualClimateFee = sumAmounts((form.passThroughs || []).filter((p) => (p.name || '').trim().toLowerCase() === 'climate fee'));
  const climateMismatch = ruleClimateFee != null && Math.abs(actualClimateFee - ruleClimateFee) > 0.005;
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
  if (climateMismatch) {
    warnings.push(t('Climate fee line ({actual}) differs from configured rules ({expected}); run Auto-calc climate fee.', {
      actual: formatMoney(actualClimateFee, locale),
      expected: formatMoney(ruleClimateFee, locale),
    }));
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
  const canAutoCalc = Boolean(form.roomId) && stayNights > 0;

  useEffect(() => {
    let active = true;
    if (!canAutoCalc) {
      setRuleClimateFee(null);
      return undefined;
    }
    Promise.resolve(suggestPassThroughs(form.roomId, form.startDate, form.endDate))
      .then((suggestions) => {
        if (!active) return;
        const climate = (suggestions || []).find((s) => (s.name || '').trim().toLowerCase() === 'climate fee');
        setRuleClimateFee(climate ? Number(climate.amount) || 0 : null);
      })
      .catch(() => { if (active) setRuleClimateFee(null); });
    return () => { active = false; };
  }, [form.roomId, form.startDate, form.endDate, canAutoCalc]);

  async function autoCalcPassThroughs() {
    if (!canAutoCalc || autoCalcBusy) return;
    setAutoCalcBusy(true);
    setAutoCalcNotice('');
    setPendingGrossAdd(null);
    let suggestions = null;
    try {
      suggestions = await suggestPassThroughs(form.roomId, form.startDate, form.endDate);
    } catch {
      suggestions = null;
    }
    const fallback = !Array.isArray(suggestions) || suggestions.length === 0;
    const noticeParts = [];
    if (fallback) {
      const selectedResource = mode.resources.find((r) => r.id === form.roomId);
      const amount = estimateClimateFee(form.startDate, form.endDate, selectedResource);
      suggestions = [{
        name: 'Climate fee',
        amount: Number(amount).toFixed(2),
        note: `${stayNights} nights (auto)`,
        sourceRuleId: 'FALLBACK_CLIMATE_FEE',
      }];
      noticeParts.push(t('Auto-calc rules unavailable; using the seasonal climate fee estimate.'));
    }
    const beforeRows = [...(form.passThroughs || [])];
    const { rows: nextRows, skippedManual } = mergePassThroughSuggestions(
      beforeRows,
      suggestions,
      { fallbackRuleId: fallback ? 'FALLBACK_CLIMATE_FEE' : null, createId: newRowId },
    );
    onChange({ ...form, passThroughs: nextRows });
    for (const name of skippedManual) {
      noticeParts.push(t('Kept manually edited "{name}" line; auto-calc did not overwrite it.', { name }));
    }
    if (noticeParts.length) setAutoCalcNotice(noticeParts.join(' '));
    const addedAmount = Math.round((sumAmounts(nextRows) - sumAmounts(beforeRows)) * 100) / 100;
    if (addedAmount > 0.005) setPendingGrossAdd({ amount: addedAmount, grossAtCalc: gross });
    setAutoCalcBusy(false);
  }

  function addFeeToGross() {
    if (!pendingGrossAdd || Number(form.grossTotal || 0) !== pendingGrossAdd.grossAtCalc) return;
    const nextGross = Math.round((gross + pendingGrossAdd.amount) * 100) / 100;
    onChange({ ...form, grossTotal: nextGross.toFixed(2) });
    setPendingGrossAdd(null);
    setAutoCalcNotice('');
  }

  const paymentMethods = optionsWithCustomValues(
    PAYMENT_METHODS.map(({ value, labelKey, emoji }) => ({ value, label: `${emoji} ${t(labelKey)}` })),
    form.payments,
    'method',
  );
  const costCategories = optionsWithCustomValues(
    COST_CATEGORIES.map(({ value, labelKey, emoji }) => ({ value, label: `${emoji} ${t(labelKey)}` })),
    form.costs,
    'category',
  );
  const passThroughNames = optionsWithCustomValues(
    PASS_THROUGH_NAMES.map(({ value, labelKey, emoji }) => ({ value, label: `${emoji} ${t(labelKey)}` })),
    form.passThroughs,
    'name',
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
            {ruleClimateFee != null && (
              <div className="fin-check-item">
                <span>{t('Climate fee per rules')}</span>
                <strong>{formatMoney(ruleClimateFee, locale)}</strong>
                <small>{t('Line: {amount}', { amount: formatMoney(actualClimateFee, locale) })}</small>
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
                { key: 'name', label: t('Name'), type: 'select', placeholder: t('Select'), options: passThroughNames },
                { key: 'note', label: t('Note'), type: 'text' },
                { key: 'amount', label: t('Amount (€)'), type: 'number', className: 'fin-amount' },
              ]}
              rows={form.passThroughs || []}
              total={passThroughTotal}
              addLabel={t('Add line')}
              emptyMessage={t('No pass-throughs yet. Climate fee can be auto-calculated.')}
              removeAriaLabel={t('Remove pass-through')}
              removeConfirmMessage={t('Remove this pass-through?')}
              removeKind="passThroughs"
              actions={(
                <div className="fin-auto-calc">
                  <button
                    type="button"
                    className="button button-muted"
                    disabled={!canAutoCalc || autoCalcBusy}
                    title={canAutoCalc ? undefined : t('Select a room and stay dates first')}
                    onClick={autoCalcPassThroughs}
                  >
                    {t('Auto-calc climate fee')}
                  </button>
                  {pendingGrossAdd && Number(form.grossTotal || 0) === pendingGrossAdd.grossAtCalc && (
                    <button type="button" className="button button-primary" onClick={addFeeToGross}>
                      {t('Add {amount} to Gross total', { amount: formatMoney(pendingGrossAdd.amount, locale) })}
                    </button>
                  )}
                  <small className="field-hint">
                    {canAutoCalc
                      ? t('Gross total is the guest charge including pass-throughs.')
                      : t('Select a room and stay dates first')}
                  </small>
                </div>
              )}
              onAdd={() => addRow('passThroughs', { name: '', amount: '', note: '' })}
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
