import { useEffect, useMemo, useState } from 'react';
import { createAsset, deleteAsset, fetchAssets, isAuthRedirectError, updateAsset } from '../bookingApi.js';
import { useLanguage } from '../i18n.jsx';
import { ConfirmDialog } from './ConfirmDialog.jsx';
import { useCrudFeedback } from '../useCrudFeedback.js';
import { useOptions } from '../optionsContext.jsx';

function sortResources(items) {
  return [...items].sort((left, right) => {
    const leftOrder = left.displayOrder ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.displayOrder ?? Number.MAX_SAFE_INTEGER;
    if (leftOrder !== rightOrder) return leftOrder - rightOrder;
    return String(left.name ?? '').localeCompare(String(right.name ?? ''));
  });
}

function emptyForm(type, attributeFields = []) {
  const attrs = {};
  for (const field of attributeFields) {
    if (field.type === 'boolean') attrs[field.key] = 'false';
    else if (field.type === 'select' && field.options?.length) attrs[field.key] = field.options[0].id;
    else attrs[field.key] = '';
  }
  return { id: null, type, name: '', active: true, notes: '', displayOrder: '', attributes: attrs };
}

export function AssetsSection() {
  const { t } = useLanguage();
  const { options } = useOptions();
  const assetTypes = options.assetTypes || [];
  const [selectedType, setSelectedType] = useState(assetTypes[0]?.id || 'rooms');
  const selectedTypeConfig = useMemo(() => assetTypes.find((t) => t.id === selectedType) || assetTypes[0] || null, [assetTypes, selectedType]);
  const attributeFields = selectedTypeConfig?.attributeFields || [];
  const [resources, setResources] = useState([]);
  const [form, setForm] = useState(() => emptyForm(assetTypes[0]?.id || 'rooms', assetTypes[0]?.attributeFields || []));
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const { error, notice, setNotice, showError, clearFeedback } = useCrudFeedback();
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [search, setSearch] = useState('');
  const [showInactive, setShowInactive] = useState(true);
  const isEditing = form.id != null;

  useEffect(() => {
    if (!selectedType && assetTypes[0]?.id) setSelectedType(assetTypes[0].id);
  }, [assetTypes, selectedType]);

  useEffect(() => {
    if (!isEditing) setForm(emptyForm(selectedType, attributeFields));
  }, [selectedType]); // eslint-disable-line

  async function load() {
    setLoading(true);
    try {
      const data = await fetchAssets();
      setResources(sortResources(data));
    } catch (e) {
      if (!isAuthRedirectError(e)) showError(t('Could not load rooms: {error}', { error: e.message }));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []); // eslint-disable-line

  function resetForm() { setForm(emptyForm(selectedType, attributeFields)); clearFeedback(); }

  function startEdit(resource) {
    clearFeedback();
    const type = resource.type || selectedType;
    const typeCfg = assetTypes.find((x) => x.id === type);
    const fields = typeCfg?.attributeFields || [];
    const attrs = {};
    for (const field of fields) {
      const raw = resource.attributes?.[field.key] ?? resource[field.key] ?? '';
      attrs[field.key] = field.type === 'boolean' ? String(Boolean(raw === true || raw === 'true' || raw === 'yes')) : (raw == null ? '' : String(raw));
    }
    setSelectedType(type);
    setForm({
      id: resource.id,
      type,
      name: resource.name ?? '',
      active: resource.active !== false,
      notes: resource.notes ?? '',
      displayOrder: resource.displayOrder == null ? '' : String(resource.displayOrder),
      attributes: attrs,
    });
  }

  async function handleSubmit(event) {
    event.preventDefault(); clearFeedback();
    if (!form.name.trim()) { showError(t('Enter a room name.')); return; }
    const parsedOrder = form.displayOrder === '' ? null : Number(form.displayOrder);
    if (parsedOrder !== null && (!Number.isInteger(parsedOrder) || parsedOrder < 1)) { showError(t('Display order must be a positive number.')); return; }
    setBusy(true);
    try {
      const attributes = {};
      for (const field of attributeFields) {
        const value = form.attributes?.[field.key];
        attributes[field.key] = value === '' ? null : value;
      }
      if (isEditing) {
        const payload = { name: form.name.trim(), active: Boolean(form.active), notes: (form.notes ?? '').trim(), displayOrder: parsedOrder, attributes };
        const updated = await updateAsset(form.id, payload);
        setResources((cur) => sortResources(cur.map((item) => (item.id === form.id ? updated : item))));
        setNotice(t('Room updated.'));
      } else {
        const created = await createAsset({ type: selectedType, name: form.name.trim(), notes: (form.notes ?? '').trim(), displayOrder: parsedOrder, attributes });
        setResources((cur) => sortResources([...cur, created]));
        setNotice(t('Room added.'));
      }
      setForm(emptyForm(selectedType, attributeFields));
    } catch (e) { showError(t(isEditing ? 'Could not update room: {error}' : 'Could not add room: {error}', { error: e.message })); }
    finally { setBusy(false); }
  }

  async function confirmDeleteResource() {
    const resource = confirmDelete; if (!resource) return;
    setConfirmDelete(null); setBusy(true); clearFeedback();
    try {
      await deleteAsset(resource.id);
      setResources((cur) => cur.filter((item) => item.id !== resource.id));
      if (form.id === resource.id) setForm(emptyForm(selectedType, attributeFields));
      setNotice(t('Room deleted.'));
    } catch (e) { showError(t('Could not delete room: {error}', { error: e.message })); }
    finally { setBusy(false); }
  }

  const visibleResources = resources.filter((r) => {
    if (r.type !== selectedType) return false;
    if (!showInactive && !r.active) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return String(r.name || '').toLowerCase().includes(q) || String(r.notes || '').toLowerCase().includes(q);
    }
    return true;
  });
  const typeLabel = selectedTypeConfig?.label || t('Resource');

  function renderAttributeField(field) {
    const value = form.attributes?.[field.key] ?? '';
    const set = (v) => setForm((c) => ({ ...c, attributes: { ...(c.attributes || {}), [field.key]: v } }));
    if (field.type === 'select') {
      return (
        <label className="field" key={field.key}>
          <span>{t(field.label)}</span>
          <select value={value} onChange={(e) => set(e.target.value)}>
            {(field.options || []).map((o) => <option key={o.id} value={o.id}>{t(o.label)}</option>)}
          </select>
        </label>
      );
    }
    if (field.type === 'boolean') {
      return (
        <label className="field" key={field.key}>
          <span>{t(field.label)}</span>
          <select value={value === 'true' ? 'yes' : 'no'} onChange={(e) => set(e.target.value === 'yes' ? 'true' : 'false')}>
            <option value="no">{t('No')}</option>
            <option value="yes">{t('Yes')}</option>
          </select>
        </label>
      );
    }
    return (
      <label className="field" key={field.key}>
        <span>{t(field.label)}</span>
        <input value={value} onChange={(e) => set(e.target.value)} />
      </label>
    );
  }

  return (
    <>
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}
      {notice && <p className="feedback feedback-success" role="status">{notice}</p>}
      <section className="panel" aria-label={t('Resources')}>
        <div className="panel-heading">
          <div>
            <h2>{isEditing ? t('Edit {type}', { type: t(typeLabel) }) : t('Assets / Resources')}</h2>
            <p>{t('Manage assets by type. Each type can have its own attributes.')}</p>
          </div>
        </div>

        <div className="form-grid" style={{ marginBottom: '1rem' }}>
          <label className="field">
            <span>{t('Asset type')}</span>
            <select value={selectedType} onChange={(e) => { setSelectedType(e.target.value); if (!isEditing) clearFeedback(); }}>
              {assetTypes.map((type) => <option key={type.id} value={type.id}>{type.emoji ? `${type.emoji} ` : ''}{t(type.label)}</option>)}
            </select>
          </label>
          <label className="field">
            <span>{t('Search')}</span>
            <input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder={t('Search assets...')} />
          </label>
          <label className="field" style={{alignSelf:'end'}}>
            <span>{t('Show inactive')}</span>
            <input type="checkbox" checked={showInactive} onChange={(e)=>setShowInactive(e.target.checked)} />
          </label>
        </div>

        <form className="form-grid" onSubmit={handleSubmit}>
          <label className="field"><span>{t('{type} name *', { type: t(typeLabel) })}</span><input required maxLength="80" value={form.name} onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))} /></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" min="1" step="1" value={form.displayOrder} onChange={(e) => setForm((c) => ({ ...c, displayOrder: e.target.value }))} /></label>
          {isEditing && <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={Boolean(form.active)} onChange={(e) => setForm((c) => ({ ...c, active: e.target.checked }))} /></label>}
          {attributeFields.map(renderAttributeField)}
          <label className="field field-full"><span>{t('Notes')}</span><textarea rows="4" maxLength="2000" value={form.notes} onChange={(e) => setForm((c) => ({ ...c, notes: e.target.value }))} placeholder={t('Notes')} /></label>
          <div className="form-actions field-full">
            <button type="submit" className="button button-primary" disabled={busy}>{busy ? t('Saving…') : isEditing ? t('Save') : t('Add')}</button>
            {isEditing && <button type="button" className="button button-muted" onClick={resetForm} disabled={busy}>{t('Cancel')}</button>}
          </div>
        </form>

        {loading ? <p className="feedback" role="status" style={{ marginTop: '1rem' }}>{t('Loading...')}</p> : (
          <div className="report-table-wrap" role="region" style={{ marginTop: '1rem' }} aria-label={t('Resources')} tabIndex="0">
            <table className="report-table">
              <thead><tr><th>{t('Actions')}</th><th>{t('Order')}</th><th>{t('Name')}</th><th>{t('Type')}</th><th>{t('Notes')}</th><th>{t('Active')}</th></tr></thead>
              <tbody>
                {visibleResources.map((resource) => (
                  <tr key={resource.id}>
                    <td><div className="form-actions" style={{ gap: '0.5rem' }}>
                      <button type="button" className="button button-muted" onClick={() => startEdit(resource)} disabled={busy}>{t('Edit')}</button>
                      <button type="button" className="button button-muted" onClick={() => { clearFeedback(); setConfirmDelete(resource); }} disabled={busy}>{t('Delete')}</button>
                    </div></td>
                    <td>{resource.displayOrder ?? '—'}</td><td>{resource.name}</td><td>{t(typeLabel)}</td>
                    <td>{resource.notes ? <div className="notes-display">{resource.notes}</div> : '—'}</td>
                    <td>{resource.active ? t('Yes') : t('No')}</td>
                  </tr>
                ))}
                {visibleResources.length === 0 && <tr><td colSpan="6" className="report-empty-row">{t('No rooms have been added.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <ConfirmDialog title={t('Delete')} message={confirmDelete ? t('Delete room {name}? This is only possible when it is not used by bookings.', { name: confirmDelete.name }) : ''} confirmLabel={t('Delete')} cancelLabel={t('Cancel')} onConfirm={confirmDeleteResource} onCancel={() => setConfirmDelete(null)} />
    </>
  );
}
