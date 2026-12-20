import { useEffect, useState } from 'react';
import { createResource, deleteResource, fetchResources, isAuthRedirectError, updateResource } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { useCrudFeedback } from '../useCrudFeedback.js';

const housekeepingOptions = ['CLEAN', 'DIRTY', 'INSPECTED'];

function sortResources(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return String(left.name ?? '').localeCompare(String(right.name ?? ''));
  });
}
const emptyForm = () => ({ id: null, name: '', rentalTaxPerNight: '0', active: true, notes: '', displayOrder: '', housekeepingStatus: 'CLEAN', amaNumber: '', taxProfile: 'INDIVIDUAL_1_2', climateFeeType: 'APARTMENT_ROOM', vatApplicable: false, stayoverFeeApplicable: false });

export function RoomsSection({ enabled = true }) {
  const [resources, setResources] = useState([]);
  const [form, setForm] = useState(emptyForm());
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { error, notice, setNotice, showError, clearFeedback } = useCrudFeedback();
  const [confirmDelete, setConfirmDelete] = useState(null);
  const { t } = useLanguage();
  const isEditing = form.id != null;

  useEffect(() => {
    if (!enabled) { setLoading(false); return undefined; }
    let active = true;
    fetchResources()
      .then((data) => { if (active) setResources(sortResources(data)); })
      .catch((e) => { if (active && !isAuthRedirectError(e)) showError(t('Could not load rooms: {error}', { error: e.message })); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [t, enabled]);

  function resetForm() { setForm(emptyForm()); clearFeedback(); }
  function startEdit(resource) { clearFeedback(); setForm({ id: resource.id, name: resource.name ?? '', rentalTaxPerNight: resource.rentalTaxPerNight == null ? '0' : String(resource.rentalTaxPerNight), active: resource.active !== false, notes: resource.notes ?? '', displayOrder: resource.displayOrder == null ? '' : String(resource.displayOrder), housekeepingStatus: resource.housekeepingStatus || 'CLEAN', amaNumber: resource.amaNumber ?? '', taxProfile: resource.taxProfile || 'INDIVIDUAL_1_2', climateFeeType: resource.climateFeeType || 'APARTMENT_ROOM', vatApplicable: Boolean(resource.vatApplicable), stayoverFeeApplicable: Boolean(resource.stayoverFeeApplicable) }); }

  async function handleSubmit(event) {
    event.preventDefault(); clearFeedback();
    if (!form.name.trim()) { showError(t('Enter a room name.')); return; }
    const parsedOrder = form.displayOrder === '' ? null : Number(form.displayOrder);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1)) { showError(t('Display order must be a positive number.')); return; }
    setBusy(true);
    try {
      if (isEditing) {
        const payload = { name: form.name.trim(), rentalTaxPerNight: form.rentalTaxPerNight === '' ? 0 : Number(form.rentalTaxPerNight), active: Boolean(form.active), notes: (form.notes ?? '').trim(), displayOrder: parsedOrder, housekeepingStatus: form.housekeepingStatus, amaNumber: form.amaNumber.trim() || null, taxProfile: form.taxProfile, climateFeeType: form.climateFeeType, vatApplicable: Boolean(form.vatApplicable), stayoverFeeApplicable: Boolean(form.stayoverFeeApplicable) };
        const updated = await updateResource(form.id, payload);
        setResources((cur) => sortResources(cur.map((item) => (item.id === form.id ? updated : item))));
        setNotice(t('Room updated.'));
      } else {
        const created = await createResource({ type: 'rooms', name: form.name.trim(), rentalTaxPerNight: form.rentalTaxPerNight === '' ? 0 : Number(form.rentalTaxPerNight), notes: (form.notes ?? '').trim(), housekeepingStatus: form.housekeepingStatus, amaNumber: form.amaNumber.trim() || null, taxProfile: form.taxProfile, climateFeeType: form.climateFeeType, vatApplicable: Boolean(form.vatApplicable), stayoverFeeApplicable: Boolean(form.stayoverFeeApplicable) });
        setResources((cur) => sortResources([...cur, created]));
        setNotice(t('Room added.'));
      }
      setForm(emptyForm());
    } catch (e) { showError(t(isEditing ? 'Could not update room: {error}' : 'Could not add room: {error}', { error: e.message })); }
    finally { setBusy(false); }
  }

  async function confirmDeleteResource() {
    const resource = confirmDelete; if (!resource) return;
    setConfirmDelete(null); setBusy(true); clearFeedback();
    try {
      await deleteResource(resource.id);
      setResources((cur) => cur.filter((item) => item.id !== resource.id));
      if (form.id === resource.id) setForm(emptyForm());
      setNotice(t('Room deleted.'));
    } catch (e) { showError(t('Could not delete room: {error}', { error: e.message })); }
    finally { setBusy(false); }
  }

  function statusLabel(status) {
    if (status === 'DIRTY') return `🧹 ${t('Dirty')}`;
    if (status === 'INSPECTED') return `🔍 ${t('Inspected')}`;
    return `✅ ${t('Clean')}`;
  }

  return (
    <>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}
      <section className="panel" aria-label={t('Rooms')}>
        <div className="panel-heading"><div><h2>{isEditing ? t('Edit room') : t('Rooms')}</h2></div></div>
        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field"><span>{t('Room name *')}</span><input required maxLength="80" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} /></label>
          <label className="field"><span>{t('Climate fee / night (€)')}</span><input type="number" min="0" step="0.01" value={form.rentalTaxPerNight} onChange={(e) => setForm((c) => ({ ...c, rentalTaxPerNight: e.target.value }))} /></label>
          <label className="field"><span>{t('AMA number')}</span><input value={form.amaNumber} onChange={(e) => setForm((c) => ({ ...c, amaNumber: e.target.value }))} placeholder={t('AADE AMA')} /></label>
          <label className="field"><span>{t('Tax profile')}</span><select value={form.taxProfile} onChange={(e) => setForm((c) => ({ ...c, taxProfile: e.target.value }))}><option value="INDIVIDUAL_1_2">{t('Individual 1-2 properties')}</option><option value="BUSINESS_3PLUS_OR_COMPANY">{t('Business 3+ / company')}</option></select></label>
          <label className="field"><span>{t('Climate fee type')}</span><select value={form.climateFeeType} onChange={(e) => setForm((c) => ({ ...c, climateFeeType: e.target.value }))}><option value="APARTMENT_ROOM">{t('Apartment / room')}</option><option value="DETACHED_LT_80">{t('Detached house <= 80 sqm')}</option><option value="DETACHED_GT_80">{t('Detached house > 80 sqm')}</option></select></label>
          <label className="field"><span>{t('VAT applicable')}</span><select value={form.vatApplicable ? 'yes' : 'no'} onChange={(e) => setForm((c) => ({ ...c, vatApplicable: e.target.value === 'yes' }))}><option value="no">{t('No')}</option><option value="yes">{t('Yes (13%)')}</option></select></label>
          <label className="field"><span>{t('Stayover fee applicable')}</span><select value={form.stayoverFeeApplicable ? 'yes' : 'no'} onChange={(e) => setForm((c) => ({ ...c, stayoverFeeApplicable: e.target.value === 'yes' }))}><option value="no">{t('No')}</option><option value="yes">{t('Yes (0.5%)')}</option></select></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" min="1" step="1" value={form.displayOrder} onChange={(e) => setForm((c) => ({ ...c, displayOrder: e.target.value }))} /></label>
          <div className="field">
            <span>{t('Housekeeping status')}</span>
            <div className="action-row">
              {housekeepingOptions.map((s) => {
                const isCurrent = form.housekeepingStatus === s;
                return (
                  <button
                    key={s}
                    type="button"
                    className={`button ${isCurrent ? 'button-primary' : 'button-muted'}`}
                    aria-pressed={isCurrent}
                    onClick={() => setForm((c) => ({ ...c, housekeepingStatus: s }))}
                  >
                    {statusLabel(s)}
                  </button>
                );
              })}
            </div>
          </div>
          {isEditing && <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={Boolean(form.active)} onChange={(e) => setForm((c) => ({ ...c, active: e.target.checked }))} /></label>}
          <label className="field field-full"><span>{t('Notes')}</span><textarea rows="4" maxLength="2000" value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} placeholder={t('Notes')} /></label>
          <div className="form-actions field-full">
            <button type="submit" className="button button-primary" disabled={busy}>{busy ? t('Saving…') : isEditing ? t('Save room') : t('Add')}</button>
            {isEditing && <button type="button" className="button button-muted" onClick={resetForm} disabled={busy}>{t('Cancel')}</button>}
          </div>
        </form>
        {loading ? <p className="feedback" role="status" style={{ marginTop: '1rem' }}>{t('Loading rooms…')}</p> : (
          <div className="report-table-wrap" role="region" style={{ marginTop: '1rem' }} aria-label={t('Rooms')} tabIndex="0">
            <table className="report-table">
              <thead><tr><th>{t('Actions')}</th><th>{t('Order')}</th><th>{t('Room name')}</th><th>{t('Rental tax per night (€)')}</th><th>{t('Housekeeping')}</th><th>{t('Notes')}</th><th>{t('Active')}</th></tr></thead>
              <tbody>
                {resources.map((resource) => (
                  <tr key={resource.id}>
                    <td><div className="form-actions" style={{ gap: '0.5rem' }}>
                      <button type="button" className="button button-muted" onClick={() => startEdit(resource)} disabled={busy}>{t('Edit')}</button>
                      <button type="button" className="button button-muted" onClick={() => { clearFeedback(); setConfirmDelete(resource); }} disabled={busy}>{t('Delete')}</button>
                    </div></td>
                    <td>{resource.displayOrder ?? '—'}</td><td>{resource.name}</td><td>{Number(resource.rentalTaxPerNight ?? 0).toFixed(2)}</td>
                    <td>{statusLabel(resource.housekeepingStatus || 'CLEAN')}</td>
                    <td>{resource.notes ? <div className="notes-display">{resource.notes}</div> : '—'}</td>
                    <td>{resource.active ? t('Yes') : t('No')}</td>
                  </tr>
                ))}
                {resources.length === 0 && <tr><td colSpan="7" className="report-empty-row">{t('No rooms have been added.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ConfirmDialog title={t('Delete room')} message={confirmDelete ? t('Delete room {name}? This is only possible when it is not used by bookings.', { name: confirmDelete.name }) : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={confirmDeleteResource} onCancel={() => setConfirmDelete(null)} />
    </>
  );
}
