import { useState } from 'react';

import countries from '../countries.json';
import {
  defaultDueDateForEndDate,
  estimateBalance,
  estimateRentalSubTotal,
  estimateRentalTax,
  nightsBetween,
} from '../bookingLogic.js';
import { formatMoney, useLanguage } from '../i18n.jsx';
import { AutofillBookingModal } from './AutofillBookingModal.jsx';

const detailFields = [
  { name: 'identification', label: 'Passport / ID' },
  { name: 'afm', label: 'Tax number (ΑΦΜ)' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'tel', label: 'Telephone', type: 'tel', autoComplete: 'tel' },
  { name: 'voucher', label: 'Voucher' },
  { name: 'taxRefNumber', label: 'Tax reference' },
  { name: 'invoiceNumber', label: 'Invoice number' },
  { name: 'platformReservationId', label: 'Platform reservation ID' },
];

const DETAILS_OPEN_KEY = 'bookings.form.details.open';

export function BookingForm({
  mode,
  form,
  onChange,
  onSubmit,
  onReset,
  onDeleteSelected,
  selectedBooking,
  saveMode,
  busy,
  canManage = true,
  customerTypes = [],
  unavailableRoomIds = new Set(),
}) {
  const [showDetails, setShowDetails] = useState(() => {
    try {
      const stored = window.localStorage.getItem(DETAILS_OPEN_KEY);
      return stored == null ? false : stored === 'true';
    } catch {
      return false;
    }
  });
  const nights = nightsBetween(form.startDate, form.endDate);
  const { locale, t } = useLanguage();
  const readOnly = !canManage;
  const [showAutofill, setShowAutofill] = useState(false);

  function applyAutofill(payload) {
    if (!payload || typeof payload !== 'object') return;
    for (const [key, value] of Object.entries(payload)) {
      if (value == null || value === '') continue;
      if (key === 'startDate' || key === 'endDate') {
        updateDate(key, value);
      } else if (key === 'charge') {
        updateMoney('charge', value);
      } else {
        update(key, value);
      }
    }
    setShowAutofill(false);
  }
  const selectedResource = mode.resources.find((resource) => resource.id === form.roomId);
  const rentalTaxEstimate = estimateRentalTax(form.startDate, form.endDate, selectedResource);

  function update(name, value) {
    onChange({ ...form, [name]: value });
  }

  function updateDate(name, value) {
    if (name === 'startDate') {
      const nextEndDate = value;
      const prevAutoDue = defaultDueDateForEndDate(form.endDate);
      const nextAutoDue = defaultDueDateForEndDate(nextEndDate);
      const dueDateWasAuto = !form.dueDate || form.dueDate === prevAutoDue;
      onChange({
        ...form,
        startDate: value,
        endDate: nextEndDate,
        dueDate: dueDateWasAuto ? nextAutoDue : (form.dueDate ?? ''),
      });
      return;
    }
    const nextEndDate = value;
    const prevAutoDue = defaultDueDateForEndDate(form.endDate);
    const nextAutoDue = defaultDueDateForEndDate(nextEndDate);
    const dueDateWasAuto = !form.dueDate || form.dueDate === prevAutoDue;
    onChange({
      ...form,
      endDate: nextEndDate,
      dueDate: dueDateWasAuto ? nextAutoDue : (form.dueDate ?? ''),
    });
  }

  function updateMoney(name, value) {
    onChange({ ...form, [name]: value });
  }

  const balanceValue = estimateBalance(form.charge, form.received, form.commission);
  const rentalSubTotalValue = estimateRentalSubTotal(form.charge, rentalTaxEstimate);
  const balanceStatus = balanceValue === 0 ? 'paid' : balanceValue > 0 ? 'due' : 'overpaid';
  const balanceStatusText = balanceStatus === 'paid'
    ? t('Paid in full')
    : balanceStatus === 'due'
      ? t('Amount due')
      : t('Overpaid / credit');
  const chargeNum = form.charge === '' ? null : Number(form.charge);
  const receivedNum = form.received === '' ? null : Number(form.received);
  const commissionNum = form.commission === '' ? null : Number(form.commission);
  const fieldWarnings = {
    charge: chargeNum === null && ((receivedNum ?? 0) > 0 || (commissionNum ?? 0) > 0)
      ? t('Total charged is empty, but received or commission was entered.')
      : '',
    received: chargeNum !== null && receivedNum !== null && receivedNum > chargeNum
      ? t('Received amount is greater than total charged.')
      : '',
    commission: chargeNum !== null && commissionNum !== null && commissionNum > chargeNum
      ? t('Commission is greater than total charged.')
      : '',
  };
  const financeWarnings = [fieldWarnings.charge, fieldWarnings.received, fieldWarnings.commission].filter(Boolean);
  const financeSummary = t('{charge} − {received} − {commission} = {balance}', {
    charge: formatMoney(chargeNum ?? 0, locale),
    received: formatMoney(receivedNum ?? 0, locale),
    commission: formatMoney(commissionNum ?? 0, locale),
    balance: formatMoney(balanceValue, locale),
  });
  const rentalSubTotalSummary = t('{charge} − {tax} = {rentalSubTotal}', {
    charge: formatMoney(chargeNum ?? 0, locale),
    tax: formatMoney(rentalTaxEstimate, locale),
    rentalSubTotal: formatMoney(rentalSubTotalValue, locale),
  });
  const emailError = form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)
    ? t('Enter a valid email address.')
    : '';

  const telError = form.tel && !/^[+()\d\s.\-]{7,20}$/.test(form.tel)
    ? t('Enter a valid phone number.')
    : '';

  const dateError = form.startDate && form.endDate && form.endDate <= form.startDate
    ? t('Departure must be after arrival.')
    : '';

  const isEditingSelected = saveMode === 'edit' && !!selectedBooking;
  const formStateLabel = isEditingSelected
    ? t('Editing: {name}', { name: selectedBooking?.name || t('selected booking') })
    : t('New booking');

  const renderFormActions = ({ sticky = false, showDelete = true, showState = false } = {}) => (canManage ? (
    <div className={`form-actions form-actions-split${sticky ? ' form-actions-sticky' : ''}${showState ? ' form-actions-with-state' : ''}`}>
      <div className="form-actions-primary">
        {showState && (
          <span className={`booking-edit-badge ${isEditingSelected ? 'is-editing' : 'is-new'}`} role="status">
            {formStateLabel}
          </span>
        )}
        <div className="form-actions" style={{ marginTop: 0 }}>
          <button className="button button-primary" type="submit" disabled={busy || nights <= 0}>
            <span aria-hidden="true">{busy ? '⏳ ' : '💾 '}</span>
            {busy ? t('Saving…') : t('SAVE')}
          </button>
          <button className="button button-muted" type="button" onClick={onReset} disabled={busy}>
            <span aria-hidden="true">↺ </span>
            {t('RESET')}
          </button>
        </div>
      </div>
      {showDelete && selectedBooking && onDeleteSelected && (
        <button className="button button-caution" type="button" onClick={() => onDeleteSelected(selectedBooking)} disabled={busy}>
          <span aria-hidden="true">🗑️ </span>
          {t('DELETE')}
        </button>
      )}
    </div>
  ) : null);

  return (
    <form id="booking-form-main" className="booking-form" onSubmit={onSubmit}>
      <fieldset disabled={readOnly} className="reset-fieldset">
        <section className="form-section" aria-labelledby="stay-section-heading">
          <div className="panel-heading">
            <div>
              <h3 id="stay-section-heading">{t('Stay / Reservation')}</h3>
              <p>{t('Set dates, resource, status, and guests first.')}</p>
            </div>
            {canManage && (
              <div className="report-actions">
                <button type="button" className="button button-muted" onClick={() => setShowAutofill(true)}>
                  ✨ {t('Autofill')}
                </button>
              </div>
            )}
          </div>
          <div className="form-grid">
            <label className="field">
              <span>{t('From *')}</span>
              <input required type="date" value={form.startDate} onChange={(event) => updateDate('startDate', event.target.value)} />
            </label>

            <label className="field">
              <span>{t('To *')}</span>
              <input required type="date" min={form.startDate || undefined} value={form.endDate} onChange={(event) => updateDate('endDate', event.target.value)} aria-invalid={dateError ? true : undefined} />
              {dateError && <span className="field-hint field-hint-warning" role="status">{dateError}</span>}
            </label>

            <label className="field">
              <span>{t('Nights')}</span>
              <input readOnly tabIndex={-1} value={nights} />
            </label>


            <label className="field field-room-primary field-room-new-row">
              <span>{t(mode.resourceLabel)} *</span>
              <select required value={form.roomId} onChange={(event) => update('roomId', event.target.value)}>
                <option value="">{t('Select')}</option>
                {mode.resources.filter(({ id, active = true }) => active || id === form.roomId).map(({ id, text, active = true }) => {
                  const unavailable = unavailableRoomIds.has(id);
                  const suffix = !active ? ` (${t('Inactive')})` : unavailable ? ` (${t('Unavailable for these dates')})` : '';
                  return (
                    <option value={id} key={id} disabled={unavailable && id !== form.roomId}>
                      {text}{suffix}
                    </option>
                  );
                })}
              </select>
              {form.roomId && unavailableRoomIds.has(form.roomId) && (
                <span className="field-hint field-hint-warning" role="status">{t('Selected room is not available for these dates.')}</span>
              )}
            </label>
            <label className="field">
              <span>{t('Status *')}</span>
              <select required value={form.status} onChange={(event) => update('status', event.target.value)}>
                {mode.statuses.map(({ id, text }) => (
                  <option value={id} key={id}>{t(text)}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>{t('Guests *')}</span>
              <select required value={form.numOfGuests} onChange={(event) => update('numOfGuests', event.target.value)}>
                <option value="">{t('Select')}</option>
                {(() => {
                  const opts = (mode.guestCounts || []).map((g) => (typeof g === 'number' ? { value: g, label: `${g}P`, active: true } : g));
                  const active = opts.filter((g) => g.active !== false);
                  const selected = form.numOfGuests === '' || form.numOfGuests == null ? null : Number(form.numOfGuests);
                  const selectedMissing = selected != null && !active.some((g) => Number(g.value) === selected);
                  const options = selectedMissing ? [{ value: selected, label: `${selected}P`, active: true }, ...active] : active;
                  return options.map((g) => (
                    <option value={g.value} key={g.value}>{g.label || `${g.value}P`}</option>
                  ));
                })()}
              </select>
            </label>
          </div>
        </section>
        <section className="form-section" aria-labelledby="guest-section-heading">
          <div className="panel-heading">
            <div>
              <h3 id="guest-section-heading">{t('Guest & Channel')}</h3>
            </div>
          </div>
          <div className="form-grid">
            <label className="field field-name field-full">
              <span>{t('Name *')}</span>
              <input required autoComplete="name" value={form.name} onChange={(event) => update('name', event.target.value)} />
            </label>

            <label className="field">
              <span>{t('Agency *')}</span>
              <select required value={form.agency} onChange={(event) => update('agency', event.target.value)}>
                <option value="">{t('Select')}</option>
                {(() => {
                  const active = mode.agencies.filter((a) => a.active !== false);
                  const selected = form.agency;
                  const selectedMissing = selected && !active.some((a) => a.id === selected);
                  const selectedItem = selectedMissing ? (mode.agencies.find((a) => a.id === selected) || { id: selected, text: selected }) : null;
                  const options = selectedItem ? [selectedItem, ...active] : active;
                  return options.map(({ id, text }) => (
                    <option value={id} key={id}>{t(text)}</option>
                  ));
                })()}
              </select>
            </label>

            <label className="field">
              <span>{t('Customer type')}</span>
              <select value={form.customerTypeId ?? ''} onChange={(event) => update('customerTypeId', event.target.value)}>
                <option value="">{t('Select')}</option>
                {(() => {
                  const active = customerTypes.filter((ct) => ct.active);
                  const selected = form.customerTypeId;
                  const selectedMissing = selected && !active.some((ct) => ct.id === selected);
                  const selectedItem = selectedMissing ? customerTypes.find((ct) => ct.id === selected) : null;
                  const options = selectedItem ? [selectedItem, ...active] : active;
                  return options.map((ct) => (
                    <option value={ct.id} key={ct.id}>{ct.name}</option>
                  ));
                })()}
              </select>
            </label>

            <label className="field">
              <span>{t('Country')}</span>
              <select value={form.country ?? ''} onChange={(event) => update('country', event.target.value)}>
                <option value="">{t('Select')}</option>
                {(() => {
                  const selected = form.country;
                  const selectedMissing = selected && !countries.includes(selected);
                  const options = selectedMissing ? [selected, ...countries] : countries;
                  return options.map((country) => (
                    <option value={country} key={country}>{country}</option>
                  ));
                })()}
              </select>
            </label>
          </div>
        </section>

      </fieldset>

      <hr className="section-divider" />
      <section className="form-section" aria-labelledby="financial-section-heading">
        <div className="panel-heading">
          <div>
            <h3 id="financial-section-heading">{t('Financials')}</h3>
          </div>
        </div>
        <fieldset disabled={readOnly} className="reset-fieldset">
          <div className="finance-layout">
            <div>
              <div className="form-grid finance-grid">
                <label className="field">
                  <span>{t('Total charged (€)')}</span>
                  <input type="number" min="0" step="0.01" value={form.charge} onChange={(event) => updateMoney('charge', event.target.value)} />
                  <span className="field-hint">{t('Agreed total price.')}</span>
                  {fieldWarnings.charge && <span className="field-hint field-hint-warning" role="status">{fieldWarnings.charge}</span>}
                </label>

                <label className="field">
                  <span>{t('Received (€)')}</span>
                  <input type="number" min="0" step="0.01" value={form.received} onChange={(event) => updateMoney('received', event.target.value)} />
                  <span className="field-hint">{t('Amount already received.')}</span>
                  {fieldWarnings.received && <span className="field-hint field-hint-warning" role="status">{fieldWarnings.received}</span>}
                </label>

                <label className="field">
                  <span>{t('Commission (€)')}</span>
                  <input type="number" min="0" step="0.01" value={form.commission} onChange={(event) => updateMoney('commission', event.target.value)} />
                  <span className="field-hint">{t('If any.')}</span>
                  {fieldWarnings.commission && <span className="field-hint field-hint-warning" role="status">{fieldWarnings.commission}</span>}
                </label>
              </div>
              <div className="form-grid finance-grid finance-grid-single">
                <label className="field">
                  <span>{t('Balance due date')}</span>
                  <input type="date" value={form.dueDate ?? ''} onChange={(event) => update('dueDate', event.target.value)} />
                  <span className="field-hint">{t('Optional due date for outstanding balance.')}</span>
                </label>
              </div>
            </div>

            <div>
              <div className="form-grid finance-grid">
                <label className="field">
                  <span>{t('Climate fee type')}</span>
                  <input readOnly tabIndex={-1} value={!selectedResource ? '-' : (selectedResource.climateFeeType === 'DETACHED_GT_80' ? t('Detached house > 80 sqm') : (selectedResource.climateFeeType === 'DETACHED_LT_80' ? t('Detached house <= 80 sqm') : t('Apartment / room')))} />
                </label>

                <label className="field">
                  <span>{t('Climate fee (€)')}</span>
                  <input readOnly tabIndex={-1} value={formatMoney(rentalTaxEstimate, locale)} />
                  <span className="field-hint">{t('Calculated by season and room type.')}</span>
                </label>

                <label className="field">
                  <span>{t('Accommodation subtotal (€)')}</span>
                  <input readOnly tabIndex={-1} value={formatMoney(rentalSubTotalValue, locale)} />
                </label>
              </div>
            </div>
          </div>

          <div className="finance-breakdown-grid">
            <div className={`finance-balance-card finance-balance-${balanceStatus}`} aria-live="polite">
              <div className="finance-breakdown-header">
                <div>
                  <p className="finance-balance-label">{t('Payment balance')}</p>
                  <p className="finance-balance-value">{formatMoney(balanceValue, locale)}</p>
                </div>
                <div style={{display:'flex', gap:'8px', alignItems:'center', flexWrap:'wrap'}}>
                  <span className={`finance-status-pill finance-status-pill-${balanceStatus}`}>{balanceStatusText}</span>
                  {canManage && Number(form.charge || 0) - Number(form.commission || 0) - Number(form.received || 0) > 0 && (
                    <button
                      type="button"
                      className="button button-muted"
                      onClick={() => {
                        const charge = Number(form.charge || 0);
                        const commission = Number(form.commission || 0);
                        const received = Math.max(charge - commission, 0);
                        updateMoney('received', received.toFixed(2));
                        update('status', 'paid');
                      }}
                    >
                      {t('Mark paid')}
                    </button>
                  )}
                </div>
              </div>
              <p className="field-hint finance-breakdown-note">
                {balanceStatus === 'due'
                  ? t('Customer owes {amount}.', { amount: formatMoney(balanceValue, locale) })
                  : balanceStatus === 'overpaid'
                    ? t('Overpaid / credit balance.')
                    : t('No amount due.')}
              </p>
              <div className="finance-formula">
                <span className="finance-formula-label">{t('Calculation')}</span>
                <span className="finance-formula-value">{financeSummary}</span>
              </div>
            </div>

            <div className="finance-balance-card finance-breakdown-secondary">
              <div className="finance-breakdown-header">
                <div>
                  <p className="finance-balance-label">{t('Accommodation breakdown')}</p>
                  <p className="finance-breakdown-subvalue">{formatMoney(rentalSubTotalValue, locale)}</p>
                </div>
                <span className="finance-status-pill finance-status-pill-neutral">{t('Climate fee')}</span>
              </div>
              <p className="field-hint finance-breakdown-note">
                {t('Climate fee: {total} for {nights} nights (calculated by season and room type).', {
                  nights: String(Math.max(0, nights)),
                  total: formatMoney(rentalTaxEstimate, locale),
                })}
              </p>
              <div className="finance-formula">
                <span className="finance-formula-label">{t('Calculation')}</span>
                <span className="finance-formula-value">{rentalSubTotalSummary}</span>
              </div>
            </div>
          </div>
        </fieldset>
      </section>

      <section className="form-section" aria-labelledby="details-section-heading">
        <div className="panel-heading">
          <div>
            <h3 id="details-section-heading">{t('Details')}</h3>
          </div>
          <button
            type="button"
            className="button button-muted icon-toggle"
            onClick={() => setShowDetails((value) => {
              const next = !value;
              try { window.localStorage.setItem(DETAILS_OPEN_KEY, String(next)); } catch { /* ignore */ }
              return next;
            })}
            aria-expanded={showDetails}
          >
            <span aria-hidden="true">{showDetails ? '▾' : '▸'}</span>
            <span>{showDetails ? t('Hide details') : t('Show details')}</span>
          </button>
        </div>
        {showDetails && (
          <fieldset disabled={readOnly} className="reset-fieldset">
            <div className="details-grid">
              {detailFields.map(({ name, label, type = 'text', autoComplete }) => {
                const showEmailError = name === 'email' && !!emailError;
                const showTelError = name === 'tel' && !!telError;
                return (
                  <label className="field" key={name}>
                    <span>{t(label)}</span>
                    <input
                      type={type}
                      autoComplete={autoComplete}
                      value={form[name]}
                      onChange={(event) => update(name, event.target.value)}
                      aria-invalid={(showEmailError || showTelError) || undefined}
                    />
                    {showEmailError && <span className="field-hint field-hint-warning" role="status">{emailError}</span>}
                    {showTelError && <span className="field-hint field-hint-warning" role="status">{telError}</span>}
                  </label>
                );
              })}
              <label className="field field-notes">
                <span>{t('Notes')}</span>
                <textarea rows="3" value={form.extraInfo} onChange={(event) => update('extraInfo', event.target.value)} />
              </label>
            </div>
          </fieldset>
        )}
      </section>

      {selectedBooking && canManage && (
        <p className="form-note">
          {t('Selected booking {name} ({id}).', { name: selectedBooking.name, id: selectedBooking.id })}{' '}
          {saveMode === 'edit'
            ? t('Saving updates this booking.')
            : t('Saving creates a new booking and leaves this one unchanged.')}
        </p>
      )}

      {renderFormActions({ sticky: true, showDelete: true, showState: false })}

      <AutofillBookingModal
        open={showAutofill}
        onClose={() => setShowAutofill(false)}
        onApply={applyAutofill}
      />
    </form>
  );
}
