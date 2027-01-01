import { useState } from 'react';

import fallbackCountries from '../countries.json';
import { defaultDueDateForEndDate, nightsBetween } from '../bookingLogic.js';
import { useOptions } from '../optionsContext.jsx';
import { useLanguage } from '../i18n.jsx';
import { FinancialsSection } from './FinancialsSection.jsx';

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
  const { t } = useLanguage();
  const { options } = useOptions();
  const countries = options.countries?.length
    ? options.countries.map((c) => ({ code: c.id, name: c.label }))
    : fallbackCountries;
  const readOnly = !canManage;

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
              <select required value={form.assetId} onChange={(event) => update('assetId', event.target.value)}>
                <option value="">{t('Select')}</option>
                {mode.resources.filter(({ id, active = true }) => active || id === form.assetId).map(({ id, text, active = true }) => {
                  const unavailable = unavailableRoomIds.has(id);
                  const suffix = !active ? ` (${t('Inactive')})` : unavailable ? ` (${t('Unavailable for these dates')})` : '';
                  return (
                    <option value={id} key={id} disabled={unavailable && id !== form.assetId}>
                      {text}{suffix}
                    </option>
                  );
                })}
              </select>
              {form.assetId && unavailableRoomIds.has(form.assetId) && (
                <span className="field-hint field-hint-warning" role="status">{t('Resource is not available for those dates.')}</span>
              )}
            </label>
            <label className="field">
              <span>{t('Status *')}</span>
              <select required value={form.status} onChange={(event) => update('status', event.target.value)}>
                {mode.statuses.map(({ id, text, emoji }) => (
                  <option value={id} key={id}>{emoji ? `${emoji} ${t(text)}` : t(text)}</option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>{t('Guests *')}</span>
              <select required value={form.numOfGuests} onChange={(event) => update('numOfGuests', event.target.value)}>
                {(() => {
                  const opts = (mode.guestCounts || []).map((g) => (typeof g === 'number' ? { value: g, label: `${g}P`, active: true } : g));
                  const active = opts.filter((g) => g.active !== false);
                  const selected = form.numOfGuests === '' || form.numOfGuests == null ? null : Number(form.numOfGuests);
                  const selectedMissing = selected != null && !active.some((g) => Number(g.value) === selected);
                  const options = selectedMissing ? [{ value: selected, label: `${selected}P`, active: true }, ...active] : active;
                  return options.map((g) => {
                    const base = g.label || `${g.value}P`;
                    const label = g.emoji ? `${g.emoji} ${base}` : base;
                    return <option value={g.value} key={g.value}>{label}</option>;
                  });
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
                  return options.map(({ id, text, emoji }) => (
                    <option value={id} key={id}>{emoji ? `${emoji} ${t(text)}` : t(text)}</option>
                  ));
                })()}
              </select>
            </label>

            <label className="field">
              <span>{t('Customer type')}</span>
              <select value={form.customerTypeId ?? ''} onChange={(event) => update('customerTypeId', event.target.value)}>
                {(() => {
                  const active = customerTypes.filter((ct) => ct.active);
                  const selected = form.customerTypeId;
                  const selectedMissing = selected && !active.some((ct) => ct.id === selected);
                  const selectedItem = selectedMissing ? customerTypes.find((ct) => ct.id === selected) : null;
                  const options = selectedItem ? [selectedItem, ...active] : active;
                  return options.map((ct) => (
                    <option value={ct.id} key={ct.id}>{ct.emoji ? `${ct.emoji} ${ct.name}` : ct.name}</option>
                  ));
                })()}
              </select>
            </label>
          </div>
        </section>

      </fieldset>

      <hr className="section-divider" />
      <FinancialsSection form={form} onChange={onChange} mode={mode} canManage={canManage} savedBooking={selectedBooking} />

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
                const field = (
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
                if (name === 'identification') {
                  return (
                    <div className="details-passport-country-row" key="passport-country" style={{ display: 'contents' }}>
                      {field}
                      <label className="field" key="country">
                        <span>{t('Country')}</span>
                        <input
                          list="country-options"
                          value={form.country ?? ''}
                          onChange={(event) => update('country', event.target.value)}
                          placeholder={t('Type to search...')}
                          autoComplete="off"
                        />
                        <datalist id="country-options">
                          {countries.map((country) => {
                            const val = typeof country === 'string' ? country : (country.id || country.label || '');
                            const label = typeof country === 'string' ? country : (country.label || country.id || '');
                            return <option value={val} key={val} label={label}>{label}</option>;
                          })}
                        </datalist>
                      </label>
                    </div>
                  );
                }
                return field;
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

    </form>
  );
}
