import { useEffect, useState } from 'react';
import { useLanguage } from '../i18n.jsx';
import { AppHeader } from './AppHeader.jsx';
import { PageHelp } from './PageHelp.jsx';
import { useCurrentUser } from '../useCurrentUser.js';
import { AssetsSection } from './AssetsSection.jsx';
import { logout, isAuthRedirectError, fetchFeeRules, createFeeRule, updateFeeRule, deleteFeeRule, fetchCategories, createCategory, updateCategory, deleteCategory, fetchAttributeDefinitions, createAttributeDefinition, updateAttributeDefinition, deleteAttributeDefinition, fetchBookingAgencies, createBookingAgency, updateBookingAgency, deleteBookingAgency, fetchCustomerTypes, createCustomerType, updateCustomerType, deleteCustomerType, fetchGuestCountOptions, createGuestCountOption, updateGuestCountOption, deleteGuestCountOption, fetchCountries, createCountry, updateCountry, deleteCountry, fetchReportDefinitions, createReportDefinition, updateReportDefinition, deleteReportDefinition, runReportDefinition } from '../bookingApi.js';
import { formatMoney } from '../i18n.jsx';
import { useOptions } from '../optionsContext.jsx';
import { KatexMath, EquationBlocks } from './MathPreview.jsx';

const pill = () => ({display:'inline-block', padding:'4px 8px', borderRadius:'999px', background:'#eef2f7', border:'1px solid #d7dde5', fontSize:'0.85em'});
const box = () => ({padding:'10px', border:'1px solid #ddd', borderRadius:'8px', background:'#fff'});

function parseConditions(ruleOrForm) {
  const rows = [];
  const json = (ruleOrForm?.conditionsJson || '').trim();
  if (json) {
    try {
      const arr = JSON.parse(json);
      if (Array.isArray(arr)) {
        for (const c of arr) {
          if (c && typeof c === 'object' && c.key) rows.push({ key: String(c.key), value: c.value == null ? '' : String(c.value) });
        }
      }
    } catch { /* ignore invalid JSON; fall back below */ }
  }
  if (rows.length === 0 && ruleOrForm?.appliesToAttributeKey) {
    rows.push({ key: String(ruleOrForm.appliesToAttributeKey), value: ruleOrForm.appliesToAttributeValue == null ? '' : String(ruleOrForm.appliesToAttributeValue) });
  }
  return rows;
}

function serializeConditions(rows) {
  const clean = (rows || [])
    .map((r) => ({ key: (r.key || '').trim(), value: (r.value || '').trim() }))
    .filter((r) => r.key);
  return clean.length ? JSON.stringify(clean) : '';
}

function emptyRule(assetTypes) {
  const firstType = (assetTypes && assetTypes[0] && assetTypes[0].id) || 'rooms';
  return { name: '', category: '', active: true, scopeKind: 'type', appliesToAssetType: firstType, appliesToAssetId: '', appliesToAttributeKey: '', appliesToAttributeValue: '', seasonStartMmdd: '', seasonEndMmdd: '', unit: 'PER_NIGHT', valueType: 'FIXED', amountPerNight: '', displayOrder: 0, lineKind:'PASSTHROUGH', validFrom:'', validTo:'', exclusiveGroup:'', priority:0, conditionsJson:'', conditions: [] };
}

export function BookingOptionsPage({ allowedResourceTypes = ['rooms'] } = {}) {
  const { language, t } = useLanguage();
  const { currentUser, loading: userLoading } = useCurrentUser();
  const { options } = useOptions();
  const BOOKING_COST_CATEGORIES = options.costCategories || [];
  const EXPENSE_CATEGORIES = options.expenseCategories || [];
  const isAdmin = currentUser?.role === 'ADMIN';
  const [error, setError] = useState('');
  const [rules, setRules] = useState([]);
  const [rulesLoading, setRulesLoading] = useState(false);
  const [ruleForm, setRuleForm] = useState(() => emptyRule(options.assetTypes));
  const [editingRuleId, setEditingRuleId] = useState(null);
  const [savingRule, setSavingRule] = useState(false);
  const [categories, setCategories] = useState([]);
  const [catForm, setCatForm] = useState({ id:'', kind:'PASSTHROUGH', label:'', icon:'', appliesToAssetType:'', active:true, displayOrder:0 });
  const [editingCatId, setEditingCatId] = useState(null);
  const [savingCat, setSavingCat] = useState(false);
  const [attrDefs, setAttrDefs] = useState([]);
  const [attrForm, setAttrForm] = useState({ id:'', assetType:'rooms', label:'', fieldType:'text', required:false, active:true, defaultValue:'', displayOrder:0, optionsText:'' });
  const [editingAttrId, setEditingAttrId] = useState(null);
  const [savingAttr, setSavingAttr] = useState(false);
  const [tab, setTab] = useState('assets');
  const [sample, setSample] = useState({ nights: 3, gross: 1000, costs: 200, guests: 2 });
  const [agencies, setAgencies] = useState([]);
  const [customerTypes, setCustomerTypes] = useState([]);
  const [guestCounts, setGuestCounts] = useState([]);
  const [countryOptions, setCountryOptions] = useState([]);
  const [agencyForm, setAgencyForm] = useState({ id:'', name:'', emoji:'', active:true, displayOrder:0 });
  const [customerTypeForm, setCustomerTypeForm] = useState({ id:'', label:'', emoji:'', active:true, displayOrder:0 });
  const [guestCountForm, setGuestCountForm] = useState({ value:'', label:'', emoji:'', active:true, displayOrder:0 });
  const [countryForm, setCountryForm] = useState({ id:'', label:'', active:true, displayOrder:0 });

  const emptyReport = () => ({ id:'', name:'', description:'', kind:'PROFIT', assetType:'', enabled:true, displayOrder:0, config:{ groupBy:'asset', chart:'bar', showChart:true, metrics:['grossRent','commission','ownerExpenses','netBeforeOwnerTax'], filters:{ dateRange:true, assetType:true, asset:true, agency:false, customerType:false, name:false, paymentStatus:false } } });
  const [reportDefs, setReportDefs] = useState([]);
  const [editingReportId, setEditingReportId] = useState(null);
  const [reportForm, setReportForm] = useState(emptyReport());
  const [reportPreview, setReportPreview] = useState(null);
  const [reportPreviewLoading, setReportPreviewLoading] = useState(false);
  const [ruleTypeFilter, setRuleTypeFilter] = useState('ALL');
  const [catKindFilter, setCatKindFilter] = useState('ALL');
  const locale = language === 'el' ? 'el-GR' : 'en-GB';

  useEffect(() => { document.documentElement.lang = language; }, [language]);
  useEffect(() => { if (isAdmin) { void loadRules(); void loadCategories(); void loadAttrDefs(); void loadBookingFieldOptions(); void loadReportDefs(); } }, [isAdmin]);

  async function loadRules() {
    setRulesLoading(true);
    try { setRules(await fetchFeeRules()); }
    catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
    finally { setRulesLoading(false); }
  }
  async function loadCategories() {
    try { setCategories(await fetchCategories()); } catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
  }
  async function loadAttrDefs() {
    try { setAttrDefs(await fetchAttributeDefinitions()); } catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
  }
  async function loadBookingFieldOptions() {
    try {
      const [a,c,g,co] = await Promise.all([fetchBookingAgencies(), fetchCustomerTypes(), fetchGuestCountOptions(), fetchCountries()]);
      setAgencies(a); setCustomerTypes(c); setGuestCounts(g); setCountryOptions(co);
    } catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
  }

  async function loadReportDefs() {
    try { setReportDefs(await fetchReportDefinitions()); } catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
  }
  function reportConfigJson(form) { return JSON.stringify(form.config || {}); }
  function parseReportConfig(json) {
    try { return json ? JSON.parse(json) : {}; } catch { return {}; }
  }
  async function saveReportDef(e) {
    e.preventDefault(); setError('');
    try {
      const payload = { ...reportForm, id: (reportForm.id||'').trim().toLowerCase().replace(/\s+/g,'-'), assetType: reportForm.assetType || null, displayOrder: reportForm.displayOrder===''?null:Number(reportForm.displayOrder), configJson: reportConfigJson(reportForm) };
      if (editingReportId) await updateReportDefinition(editingReportId, payload); else await createReportDefinition(payload);
      setEditingReportId(null); setReportForm(emptyReport()); setReportPreview(null); await loadReportDefs();
    } catch (err) { if (!isAuthRedirectError(err)) setError(err.message); }
  }

  async function previewReportDef() {
    setError(''); setReportPreviewLoading(true); setReportPreview(null);
    try {
      const id = editingReportId || (reportForm.id || '').trim().toLowerCase().replace(/\s+/g,'-');
      if (!id) { setError(t('Save or enter report ID first.')); return; }
      // For preview, use saved definition if exists; otherwise ask user to save first.
      const exists = reportDefs.some((r) => r.id === id);
      if (!exists) { setError(t('Save the report definition first, then preview.')); return; }
      const today = new Date();
      const from = `${today.getFullYear()}-01-01`;
      const to = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(new Date(today.getFullYear(), today.getMonth()+1, 0).getDate()).padStart(2,'0')}`;
      const res = await runReportDefinition(id, { from, to, groupBy: reportForm.config?.groupBy || 'asset', assetType: reportForm.assetType || '' });
      setReportPreview(res);
    } catch (err) { if (!isAuthRedirectError(err)) setError(err.message); }
    finally { setReportPreviewLoading(false); }
  }
  function parseAttrOptions(text) {
    return (text || '').split('\n').map((line, i) => {
      const trimmed = line.trim(); if (!trimmed) return null;
      const [id, ...rest] = trimmed.split('|');
      const label = rest.join('|').trim() || id.trim();
      return { id: id.trim(), label, displayOrder: i + 1 };
    }).filter(Boolean);
  }
  function attrOptionsToText(options) {
    return (options || []).map((o) => `${o.id}|${o.label || o.id}`).join('\n');
  }
  async function saveAttrDef(e) {
    e.preventDefault(); setSavingAttr(true); setError('');
    try {
      const payload = {
        id: attrForm.id.trim().toLowerCase(),
        assetType: attrForm.assetType || null,
        label: attrForm.label.trim(),
        fieldType: attrForm.fieldType,
        required: !!attrForm.required,
        active: !!attrForm.active,
        defaultValue: attrForm.defaultValue || null,
        displayOrder: attrForm.displayOrder === '' ? null : Number(attrForm.displayOrder),
        options: (attrForm.fieldType === 'select' || attrForm.fieldType === 'boolean') ? parseAttrOptions(attrForm.optionsText) : [],
      };
      if (editingAttrId) await updateAttributeDefinition(editingAttrId, payload); else await createAttributeDefinition(payload);
      setAttrForm({ id:'', assetType:'rooms', label:'', fieldType:'text', required:false, active:true, defaultValue:'', displayOrder:0, optionsText:'' });
      setEditingAttrId(null); await loadAttrDefs();
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); } finally { setSavingAttr(false); }
  }
  async function saveCategory(e) {
    e.preventDefault(); setSavingCat(true); setError('');
    try {
      const payload = { ...catForm, id: catForm.id.trim().toUpperCase(), appliesToAssetType: catForm.appliesToAssetType || null, icon: catForm.icon || null, displayOrder: catForm.displayOrder === '' ? null : Number(catForm.displayOrder) };
      if (editingCatId) await updateCategory(editingCatId, payload); else await createCategory(payload);
      setCatForm({ id:'', kind:'PASSTHROUGH', label:'', icon:'', appliesToAssetType:'', active:true, displayOrder:0 });
      setEditingCatId(null); await loadCategories();
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); } finally { setSavingCat(false); }
  }

  async function handleLogout() {
    setError('');
    try { await logout(); } catch (e) { if (!isAuthRedirectError(e)) setError(t('Could not sign out: {error}', { error: e.message })); }
  }

  function ruleMathPreview(sampleVals = { nights:3, gross:1000, costs:200, guests:2 }) {
    const scope = ruleForm.scopeKind === 'global' ? t('Global (all asset types)')
      : ruleForm.scopeKind === 'asset' ? `${t('Asset')}: ${((options.assets||[]).find(a=>a.id===ruleForm.appliesToAssetId)?.name) || ruleForm.appliesToAssetId || t('Select asset')}`
      : `${t('Asset type')}: ${ruleForm.appliesToAssetType || 'rooms'}`;
    const conds = [];
    if (ruleForm.scopeKind !== 'asset') {
      for (const c of (ruleForm.conditions || [])) {
        if (c.key) conds.push(`${c.key} = ${c.value || '*'}`);
      }
    }
    const season = (ruleForm.seasonStartMmdd || ruleForm.seasonEndMmdd) ? `season ${ruleForm.seasonStartMmdd || '??-??'}..${ruleForm.seasonEndMmdd || '??-??'}` : t('any season');
    const valid = (ruleForm.validFrom || ruleForm.validTo) ? `valid ${ruleForm.validFrom || '...'}..${ruleForm.validTo || '...'}` : t('always valid');
    const amount = Number(ruleForm.amountPerNight || 0);
    const vt = ruleForm.valueType || 'FIXED';
    const unit = ruleForm.unit || 'PER_NIGHT';
    let calc = '';
    let example = '';
    let tex = '';
    let blocks = [];
    if (vt === 'PERCENT_GROSS') {
      calc = `${amount}% x gross_total`;
      const g=Number(sampleVals.gross||0); example = `${amount}% x ${g.toFixed(2)} = ${(g*amount/100).toFixed(2)} EUR`;
      tex = String.raw`${amount}\% \times ${g.toFixed(2)} = ${(g*amount/100).toFixed(2)}\ EUR`;
      blocks = [{ value: `${amount}%`, label: t('rate') }, { value: `${g.toFixed(2)} €`, label: t('gross'), op: '×' }, { value: `${(g*amount/100).toFixed(2)} €`, label: t('result'), op: '=' , result:true }];
    } else if (vt === 'PERCENT_NET') {
      calc = `${amount}% x net_total (gross - costs)`;
      const gross=Number(sampleVals.gross||0); const cost=Number(sampleVals.costs||0); const netv=gross-cost; example = `${amount}% x (${gross.toFixed(2)} - ${cost.toFixed(2)}) = ${(netv*amount/100).toFixed(2)} EUR`;
      tex = String.raw`${amount}\% \times ${netv.toFixed(2)} = ${(netv*amount/100).toFixed(2)}\ EUR`;
      blocks = [{ value: `${amount}%`, label: t('rate') }, { value: `${netv.toFixed(2)} €`, label: t('net (gross-costs)'), op: '×' }, { value: `${(netv*amount/100).toFixed(2)} €`, label: t('result'), op: '=', result:true }];
    } else if (unit === 'PER_GUEST_PER_NIGHT') {
      calc = `${amount.toFixed(2)} EUR x matching_nights x guests`;
      const n=Number(sampleVals.nights||0); const gu=Number(sampleVals.guests||0); example = `${amount.toFixed(2)} x ${n} nights x ${gu} guests = ${(amount*n*gu).toFixed(2)} EUR`;
      tex = String.raw`${amount.toFixed(2)} \times ${n}\ nights \times ${gu}\ guests = ${(amount*n*gu).toFixed(2)}\ EUR`;
      blocks = [{ value: amount.toFixed(2)+' €', label: t('rate') }, { value: String(n), label: t('nights'), op: '×' }, { value: String(gu), label: t('guests'), op: '×' }, { value: `${(amount*n*gu).toFixed(2)} €`, label: t('result'), op:'=', result:true }];
    } else if (unit === 'PER_GUEST') {
      calc = `${amount.toFixed(2)} EUR x guests`;
      const gu2=Number(sampleVals.guests||0); example = `${amount.toFixed(2)} x ${gu2} guests = ${(amount*gu2).toFixed(2)} EUR`;
      tex = String.raw`${amount.toFixed(2)} \times ${gu2}\ guests = ${(amount*gu2).toFixed(2)}\ EUR`;
      blocks = [{ value: amount.toFixed(2)+' €', label: t('rate') }, { value: String(gu2), label: t('guests'), op: '×' }, { value: `${(amount*gu2).toFixed(2)} €`, label: t('result'), op:'=', result:true }];
    } else if (unit === 'FLAT') {
      calc = `${amount.toFixed(2)} EUR flat (once)`;
      example = `${amount.toFixed(2)} EUR`;
      tex = String.raw`${amount.toFixed(2)}\ EUR`;
      blocks = [{ value: amount.toFixed(2)+' €', label: t('flat amount') }, { value: `${amount.toFixed(2)} €`, label: t('result'), op:'=', result:true }];
    } else {
      calc = `${amount.toFixed(2)} EUR x matching_nights`;
      const nn=Number(sampleVals.nights||0); example = `${amount.toFixed(2)} x ${nn} nights = ${(amount*nn).toFixed(2)} EUR`;
      tex = String.raw`${amount.toFixed(2)} \times ${nn}\ nights = ${(amount*nn).toFixed(2)}\ EUR`;
      blocks = [{ value: amount.toFixed(2)+' €', label: t('rate / night') }, { value: String(nn), label: t('nights'), op: '×' }, { value: `${(amount*nn).toFixed(2)} €`, label: t('result'), op:'=', result:true }];
    }
    const out = `${ruleForm.lineKind || 'PASSTHROUGH'} / ${ruleForm.category || t('no category')}${ruleForm.name ? ` ("${ruleForm.name}")` : ''}`;
    return { scope, conds, season, valid, calc, example, out, tex, blocks };
  }


  function ruleStatus(r) {
    if (!r.active) return { label: t('Inactive'), color: '#999' };
    const today = new Date().toISOString().slice(0,10);
    if (r.validFrom && today < r.validFrom) return { label: t('Scheduled'), color: '#b26a00' };
    if (r.validTo && today > r.validTo) return { label: t('Expired'), color: '#b00020' };
    return { label: t('Effective now'), color: '#1b7f3a' };
  }

  function ruleFormulaText(r) {
    const vt = r.valueType || 'FIXED';
    const unit = r.unit || 'PER_NIGHT';
    const amount = Number(r.value ?? r.amount ?? r.amountPerNight ?? 0);
    if (vt === 'PERCENT_GROSS') return `${amount}% x gross`;
    if (vt === 'PERCENT_NET') return `${amount}% x net`;
    if (unit === 'PER_GUEST_PER_NIGHT') return `${amount.toFixed(2)} x nights x guests`;
    if (unit === 'PER_GUEST') return `${amount.toFixed(2)} x guests`;
    if (unit === 'FLAT') return `${amount.toFixed(2)} flat`;
    return `${amount.toFixed(2)} x nights`;
  }

  function ruleValidationMessage() {
    if (!ruleForm.name.trim()) return t('Name is required.');
    if ((ruleForm.seasonStartMmdd || '') && !(ruleForm.seasonEndMmdd || '')) return t('Season end is required when season start is set.');
    if (!(ruleForm.seasonStartMmdd || '') && (ruleForm.seasonEndMmdd || '')) return t('Season start is required when season end is set.');
    const mmdd = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
    if (ruleForm.seasonStartMmdd && !mmdd.test(ruleForm.seasonStartMmdd)) return t('Season start must be MM-DD.');
    if (ruleForm.seasonEndMmdd && !mmdd.test(ruleForm.seasonEndMmdd)) return t('Season end must be MM-DD.');
    if (ruleForm.scopeKind === 'asset' && !ruleForm.appliesToAssetId) return t('Select a specific asset.');
    if (Number(ruleForm.amountPerNight || 0) < 0) return t('Amount must be 0 or more.');
    return '';
  }

  function applyPreset(kind) {
    if (kind === 'climate') {
      setRuleForm({ ...emptyRule(options.assetTypes), name: 'Climate fee', category: 'CLIMATE_FEE', scopeKind: 'type', appliesToAssetType: 'rooms', conditions: [{ key: 'climate_fee_type', value: 'APARTMENT_ROOM' }], seasonStartMmdd: '04-01', seasonEndMmdd: '10-31', unit: 'PER_NIGHT', amountPerNight: '8.00' });
    } else if (kind === 'harbor') {
      setRuleForm({ ...emptyRule(options.assetTypes), name: 'Harbor fee', category: 'HARBOR_FEE', scopeKind: 'type', appliesToAssetType: 'boats', unit: 'FLAT', amountPerNight: '12.00', conditions: [] });
    } else if (kind === 'global') {
      setRuleForm({ ...emptyRule(options.assetTypes), name: 'Environmental fee', category: 'ENV_FEE', scopeKind: 'global', unit: 'FLAT', amountPerNight: '3.00', conditions: [] });
    }
  }

  async function saveRule(e) {
    e.preventDefault();
    const validation = ruleValidationMessage();
    if (validation) { setError(validation); return; }
    setSavingRule(true); setError('');
    try {
      const scopeKind = ruleForm.scopeKind || 'type';
      const conditionsJson = scopeKind === 'asset' ? '' : serializeConditions(ruleForm.conditions || []);
      const payload = {
        name: ruleForm.name,
        category: ruleForm.category || null,
        active: !!ruleForm.active,
        appliesToAssetType: scopeKind === 'global' ? null : (ruleForm.appliesToAssetType || null),
        appliesToAssetId: scopeKind === 'asset' ? (ruleForm.appliesToAssetId || null) : null,
        appliesToAttributeKey: null,
        appliesToAttributeValue: null,
        seasonStartMmdd: ruleForm.seasonStartMmdd || null,
        seasonEndMmdd: ruleForm.seasonEndMmdd || null,
        unit: ruleForm.unit || 'PER_NIGHT',
        valueType: ruleForm.valueType || 'FIXED',
        value: Number(ruleForm.amountPerNight || 0),
        displayOrder: ruleForm.displayOrder === '' ? null : Number(ruleForm.displayOrder),
        lineKind: ruleForm.lineKind || 'PASSTHROUGH',
        validFrom: ruleForm.validFrom || null,
        validTo: ruleForm.validTo || null,
        exclusiveGroup: ruleForm.exclusiveGroup || null,
        priority: ruleForm.priority === '' ? null : Number(ruleForm.priority || 0),
        conditionsJson: conditionsJson || null,
      };
      if (editingRuleId) await updateFeeRule(editingRuleId, payload);
      else await createFeeRule(payload);
      setRuleForm(emptyRule(options.assetTypes)); setEditingRuleId(null);
      await loadRules();
    } catch (e2) { if (!isAuthRedirectError(e2)) setError(e2.message); }
    finally { setSavingRule(false); }
  }

  async function removeRule(id) {
    if (!window.confirm(t('Delete this rule?'))) return;
    setError('');
    try { await deleteFeeRule(id); await loadRules(); } catch (e) { if (!isAuthRedirectError(e)) setError(e.message); }
  }

  if (userLoading) return <main className="app-shell"><p className="feedback" role="status">{t('Loading booking options…')}</p></main>;
  if (!isAdmin) {
    return (
      <main className="app-shell">
        <AppHeader currentPage="booking-options" isAdmin={false} canAccessReports={false} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
        <p className="feedback feedback-error" role="alert">{t('You do not have permission to perform this action.')}</p>
      </main>
    );
  }

  return (
    <main className="app-shell">
      <AppHeader currentPage="booking-options" isAdmin={isAdmin} canAccessReports={isAdmin} currentUser={currentUser} onLogout={handleLogout} allowedResourceTypes={allowedResourceTypes} />
      <PageHelp pageId="options" />
      {error && <p className="feedback feedback-error" role="alert">{error}</p>}

      <div className="toolbar" aria-label={t('Options sections')} style={{ marginBottom: '1rem', flexWrap: 'wrap' }}>
        {[{id:'assets', label:t('Assets')}, {id:'rules', label:t('Fee rules (pass-through suggestions)')}, {id:'categories', label:t('Categories')}, {id:'attributes', label:t('Asset attribute fields')}, {id:'booking-fields', label:t('Booking fields')}, {id:'reports', label:t('Reports')}].map((item) => (
          <button key={item.id} type="button" className={`button ${tab===item.id ? 'button-primary' : 'button-muted'}`} onClick={()=>setTab(item.id)} aria-pressed={tab===item.id}>
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'assets' && <AssetsSection />}

      {tab === 'rules' && <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Fee rules (pass-through suggestions)')}</h2>
            <p>{t('Rules suggest pass-through lines during booking. Global, asset-type, or specific-asset scope. Money is saved only as booking lines.')}</p>
          </div>
          <div className="action-row" style={{flexWrap:'wrap'}}>
            <button type="button" className="button button-muted" onClick={()=>applyPreset('climate')}>{t('Preset: Climate fee')}</button>
            <button type="button" className="button button-muted" onClick={()=>applyPreset('harbor')}>{t('Preset: Harbor fee')}</button>
            <button type="button" className="button button-muted" onClick={()=>applyPreset('global')}>{t('Preset: Global fee')}</button>
          </div>
        </div>

        {(() => {
          const selectedType = (options.assetTypes || []).find((x) => x.id === ruleForm.appliesToAssetType) || (options.assetTypes || [])[0] || null;
          const attrFields = (selectedType?.attributeFields || []).filter((f) => f.type === 'select');
          const selectedAttr = attrFields.find((f) => f.key === ruleForm.appliesToAttributeKey) || null;
          const assetsForType = (options.assets || []).filter((a) => !ruleForm.appliesToAssetType || a.type === ruleForm.appliesToAssetType);
          return (
        <form className="form-grid" onSubmit={saveRule}>
          <label className="field"><span>{t('Name')}</span><input value={ruleForm.name} onChange={(e)=>setRuleForm({...ruleForm, name:e.target.value})} required /></label>
          <label className="field"><span>{t('Scope')}</span>
            <select value={ruleForm.scopeKind || 'type'} onChange={(e)=>setRuleForm({...ruleForm, scopeKind:e.target.value, appliesToAssetId:'', appliesToAttributeKey:'', appliesToAttributeValue:''})}>
              <option value="global">{t('Global (all asset types)')}</option>
              <option value="type">{t('Asset type')}</option>
              <option value="asset">{t('Specific asset')}</option>
            </select>
          </label>
          {ruleForm.scopeKind !== 'global' && (
            <label className="field"><span>{t('Asset type')}</span>
              <select value={ruleForm.appliesToAssetType} onChange={(e)=>setRuleForm({...ruleForm, appliesToAssetType:e.target.value, appliesToAssetId:'', appliesToAttributeKey:'', appliesToAttributeValue:''})}>
                {(options.assetTypes || []).map((type) => <option key={type.id} value={type.id}>{type.emoji ? `${type.emoji} ` : ''}{t(type.label)}</option>)}
              </select>
            </label>
          )}
          {ruleForm.scopeKind === 'asset' && (
            <label className="field"><span>{t('Asset')}</span>
              <select value={ruleForm.appliesToAssetId || ''} onChange={(e)=>setRuleForm({...ruleForm, appliesToAssetId:e.target.value})}>
                <option value="">{t('Select asset')}</option>
                {assetsForType.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              </select>
            </label>
          )}
          {ruleForm.scopeKind !== 'asset' && (
          <div className="field" style={{gridColumn:'1 / -1'}}>
            <span>{t('Conditions (AND)')}</span>
            <small className="field-hint" style={{display:'block', marginBottom:'6px'}}>{t('Optional. All conditions must match. Leave empty for "any / no condition".')}</small>
            {(ruleForm.conditions || []).length === 0 && <div className="field-hint" style={{marginBottom:'6px'}}>{t('No conditions (applies to all matching scope/season/validity).')}</div>}
            <div style={{display:'grid', gap:'8px'}}>
              {(ruleForm.conditions || []).map((cond, idx) => {
                const attr = attrFields.find((f) => f.key === cond.key) || null;
                return (
                  <div key={idx} style={{display:'grid', gridTemplateColumns:'minmax(160px,1fr) minmax(160px,1fr) auto', gap:'8px', alignItems:'end'}}>
                    <label className="field" style={{margin:0}}>
                      <span>{t('Attribute')}</span>
                      <select value={cond.key || ''} onChange={(e)=>{ const next=[...(ruleForm.conditions||[])]; next[idx]={ key:e.target.value, value:'' }; setRuleForm({...ruleForm, conditions: next}); }}>
                        <option value="">{t('Select attribute')}</option>
                        {attrFields.map((f) => <option key={f.key} value={f.key}>{t(f.label)}</option>)}
                      </select>
                    </label>
                    <label className="field" style={{margin:0}}>
                      <span>{t('Value')}</span>
                      {attr ? (
                        <select value={cond.value || ''} onChange={(e)=>{ const next=[...(ruleForm.conditions||[])]; next[idx]={ ...next[idx], value:e.target.value }; setRuleForm({...ruleForm, conditions: next}); }}>
                          <option value="">{t('Any')}</option>
                          {(attr.options || []).map((o) => <option key={o.id} value={o.id}>{t(o.label)}</option>)}
                        </select>
                      ) : (
                        <input value={cond.value || ''} onChange={(e)=>{ const next=[...(ruleForm.conditions||[])]; next[idx]={ ...next[idx], value:e.target.value }; setRuleForm({...ruleForm, conditions: next}); }} placeholder={t('Value (or empty for any)')} />
                      )}
                    </label>
                    <button type="button" className="button button-muted" onClick={()=>{ const next=(ruleForm.conditions||[]).filter((_,i)=>i!==idx); setRuleForm({...ruleForm, conditions: next}); }}>{t('Remove')}</button>
                  </div>
                );
              })}
            </div>
            <div style={{marginTop:'8px'}}>
              <button type="button" className="button button-muted" onClick={()=>setRuleForm({...ruleForm, conditions:[...(ruleForm.conditions||[]), { key:'', value:'' }]})}>{t('Add condition')}</button>
            </div>
          </div>
          )}
          <label className="field"><span>{t('Category code')}</span>
            <select value={ruleForm.category || ''} onChange={(e)=>setRuleForm({...ruleForm, category:e.target.value})}>
              <option value="">{t('No category')}</option>
              {(options.categoryDefinitions || []).filter((c)=>c.kind==='PASSTHROUGH' && c.active).map((c)=>(<option key={c.id} value={c.id}>{c.icon ? `${c.icon} ` : ''}{c.label} ({c.id})</option>))}
            </select>
          </label>
          <label className="field"><span>{t('Season start')}</span>
            <div style={{display:'flex', gap:'8px'}}>
              <select aria-label={t('Season start month')} value={(ruleForm.seasonStartMmdd||'').split('-')[0] || ''} onChange={(e)=>{ const m=e.target.value; const d=(ruleForm.seasonStartMmdd||'').split('-')[1] || '01'; setRuleForm({...ruleForm, seasonStartMmdd: m ? `${m}-${d}` : ''}); }}>
                <option value="">{t('Month')}</option>
                {Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map((m)=>(<option key={m} value={m}>{new Intl.DateTimeFormat(locale,{month:'long'}).format(new Date(2026,Number(m)-1,1))}</option>))}
              </select>
              <select aria-label={t('Season start day')} value={(ruleForm.seasonStartMmdd||'').split('-')[1] || ''} onChange={(e)=>{ const d=e.target.value; const m=(ruleForm.seasonStartMmdd||'').split('-')[0] || '01'; setRuleForm({...ruleForm, seasonStartMmdd: d ? `${m}-${d}` : (ruleForm.seasonStartMmdd||'').split('-')[0] ? `${m}-01` : ''}); }}>
                <option value="">{t('Day')}</option>
                {Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')).map((d)=>(<option key={d} value={d}>{d}</option>))}
              </select>
            </div>
          </label>
          <label className="field"><span>{t('Season end')}</span>
            <div style={{display:'flex', gap:'8px'}}>
              <select aria-label={t('Season end month')} value={(ruleForm.seasonEndMmdd||'').split('-')[0] || ''} onChange={(e)=>{ const m=e.target.value; const d=(ruleForm.seasonEndMmdd||'').split('-')[1] || '01'; setRuleForm({...ruleForm, seasonEndMmdd: m ? `${m}-${d}` : ''}); }}>
                <option value="">{t('Month')}</option>
                {Array.from({length:12},(_,i)=>String(i+1).padStart(2,'0')).map((m)=>(<option key={m} value={m}>{new Intl.DateTimeFormat(locale,{month:'long'}).format(new Date(2026,Number(m)-1,1))}</option>))}
              </select>
              <select aria-label={t('Season end day')} value={(ruleForm.seasonEndMmdd||'').split('-')[1] || ''} onChange={(e)=>{ const d=e.target.value; const m=(ruleForm.seasonEndMmdd||'').split('-')[0] || '01'; setRuleForm({...ruleForm, seasonEndMmdd: d ? `${m}-${d}` : (ruleForm.seasonEndMmdd||'').split('-')[0] ? `${m}-01` : ''}); }}>
                <option value="">{t('Day')}</option>
                {Array.from({length:31},(_,i)=>String(i+1).padStart(2,'0')).map((d)=>(<option key={d} value={d}>{d}</option>))}
              </select>
            </div>
          </label>
          <label className="field"><span>{t('Unit')}</span>
            <select value={ruleForm.unit || 'PER_NIGHT'} onChange={(e)=>setRuleForm({...ruleForm, unit:e.target.value})}>
              <option value="PER_NIGHT">{t('Per night')}</option>
              <option value="FLAT">{t('Flat / per booking')}</option>
              <option value="PER_GUEST">{t('Per guest')}</option>
              <option value="PER_GUEST_PER_NIGHT">{t('Per guest per night')}</option>
            </select>
          </label>
          <label className="field"><span>{t('Value type')}</span>
            <select value={ruleForm.valueType || 'FIXED'} onChange={(e)=>setRuleForm({...ruleForm, valueType:e.target.value})}>
              <option value="FIXED">{t('Fixed amount')}</option>
              <option value="PERCENT_GROSS">{t('Percent of gross (%)')}</option>
              <option value="PERCENT_NET">{t('Percent of net (%)')}</option>
            </select>
          </label>
          <label className="field"><span>{(ruleForm.valueType === 'PERCENT_GROSS' || ruleForm.valueType === 'PERCENT_NET') ? t('Percent (%)') : t('Amount (€)')}</span><input type="number" min="0" max={(ruleForm.valueType === 'PERCENT_GROSS' || ruleForm.valueType === 'PERCENT_NET') ? 100 : undefined} step="0.01" value={ruleForm.amountPerNight} onChange={(e)=>setRuleForm({...ruleForm, amountPerNight:e.target.value})} placeholder={(ruleForm.valueType === 'PERCENT_GROSS' || ruleForm.valueType === 'PERCENT_NET') ? 'e.g. 15 = 15%' : '0.00'} /></label>
          <label className="field"><span>{t('Line kind')}</span>
            <select value={ruleForm.lineKind || 'PASSTHROUGH'} onChange={(e)=>setRuleForm({...ruleForm, lineKind:e.target.value})}>
              <option value="PASSTHROUGH">{t('Pass-through')}</option>
              <option value="COST">{t('Cost')}</option>
              <option value="EXPENSE">{t('Expense')}</option>
            </select>
          </label>
          <label className="field"><span>{t('Valid from')}</span><input type="date" value={ruleForm.validFrom || ''} onChange={(e)=>setRuleForm({...ruleForm, validFrom:e.target.value})} /></label>
          <label className="field"><span>{t('Valid to')}</span><input type="date" value={ruleForm.validTo || ''} onChange={(e)=>setRuleForm({...ruleForm, validTo:e.target.value})} /></label>
          <label className="field"><span>{t('Exclusive group')}</span><input value={ruleForm.exclusiveGroup || ''} onChange={(e)=>setRuleForm({...ruleForm, exclusiveGroup:e.target.value})} placeholder={t('Optional (same group = one winner)')} /></label>

          <label className="field"><span>{t('Priority')}</span><input type="number" value={ruleForm.priority} onChange={(e)=>setRuleForm({...ruleForm, priority:e.target.value})} /></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" value={ruleForm.displayOrder} onChange={(e)=>setRuleForm({...ruleForm, displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!ruleForm.active} onChange={(e)=>setRuleForm({...ruleForm, active:e.target.checked})} /></label>
          <div className="field-hint" style={{gridColumn:'1 / -1', background:'var(--surface, #f7f7f7)', padding:'12px', borderRadius:'8px', border:'1px solid #ddd'}}>
            <strong>{t('Math preview (simple rule language)')}</strong>
            {(() => { const p = ruleMathPreview(sample); return (
              <div style={{marginTop:'6px', display:'grid', gap:'8px'}}>
                <div style={{fontFamily:'monospace', fontSize:'0.95em'}}>
                  <div><span style={{opacity:.7}}>WHEN </span>{p.scope}{p.conds.length ? ` AND ${p.conds.join(' AND ')}` : ''} AND {p.season} AND {p.valid}</div>
                  <div><span style={{opacity:.7}}>CALC </span>{p.calc}</div>
                  <div><span style={{opacity:.7}}>OUTPUT </span>{p.out}</div>
                </div>
                <div>
                  <div style={{fontSize:'0.85em', opacity:.75, marginBottom:'4px'}}>{t('Visual equation (easy)')}</div>
                  <EquationBlocks blocks={p.blocks} />
                </div>
                <div>
                  <div style={{fontSize:'0.85em', opacity:.75, marginBottom:'4px'}}>{t('Math (KaTeX)')}</div>
                  <div style={{padding:'6px 0'}}><KatexMath tex={p.tex} /></div>
                </div>
              </div>
            ); })()}
            <div style={{marginTop:'10px', display:'flex', gap:'8px', flexWrap:'wrap', alignItems:'end'}}>
              <label className="field" style={{minWidth:100}}><span>{t('Sample nights')}</span><input type="number" min="1" value={sample.nights} onChange={(e)=>setSample({...sample, nights:Number(e.target.value||0)})} /></label>
              <label className="field" style={{minWidth:120}}><span>{t('Sample gross (€)')}</span><input type="number" min="0" step="0.01" value={sample.gross} onChange={(e)=>setSample({...sample, gross:Number(e.target.value||0)})} /></label>
              <label className="field" style={{minWidth:120}}><span>{t('Sample costs (€)')}</span><input type="number" min="0" step="0.01" value={sample.costs} onChange={(e)=>setSample({...sample, costs:Number(e.target.value||0)})} /></label>
              <label className="field" style={{minWidth:100}}><span>{t('Sample guests')}</span><input type="number" min="1" value={sample.guests} onChange={(e)=>setSample({...sample, guests:Number(e.target.value||0)})} /></label>
              <div className="field" style={{minWidth:160}}><span>{t('Test result')}</span>
                <strong>{(() => {
                  const amount = Number(ruleForm.amountPerNight || 0);
                  const vt = ruleForm.valueType || 'FIXED';
                  const unit = ruleForm.unit || 'PER_NIGHT';
                  let res = 0;
                  if (vt === 'PERCENT_GROSS') res = sample.gross * amount / 100;
                  else if (vt === 'PERCENT_NET') res = (sample.gross - sample.costs) * amount / 100;
                  else if (unit === 'PER_GUEST_PER_NIGHT') res = amount * sample.nights * sample.guests;
                  else if (unit === 'PER_GUEST') res = amount * sample.guests;
                  else if (unit === 'FLAT') res = amount;
                  else res = amount * sample.nights;
                  return formatMoney(res, locale);
                })()}</strong>
              </div>
            </div>
            <div style={{marginTop:'8px', opacity:.8}}>
              {t('Guide: choose scope + conditions (who/when), then formula (how much), then output category/line kind (what money). Conditions are optional AND rules (all must match).')}
            </div>
          </div>
          <div className="form-actions" style={{alignSelf:'end'}}>
            <button type="submit" className="button button-primary" disabled={savingRule}>{editingRuleId ? t('Update rule') : t('Add rule')}</button>
            {editingRuleId && <button type="button" className="button button-muted" onClick={()=>{ setEditingRuleId(null); setRuleForm(emptyRule(options.assetTypes)); }}>{t('Cancel')}</button>}
          </div>
        </form>
          );
        })()}

        {rulesLoading ? <p className="feedback">{t('Loading...')}</p> : (
          <div className="report-table-wrap" style={{marginTop:'12px'}}>
            <table className="report-table">
              <thead><tr><th>{t('Name')}</th><th>{t('Category')}</th><th>{t('Scope')}</th><th>{t('Condition')}</th><th>{t('Season/Valid')}</th><th>{t('Formula')}</th><th>{t('Output')}</th><th>{t('Status')}</th><th>{t('Actions')}</th></tr></thead>
              <tbody>
                {rules.map((r) => {
                  const st = ruleStatus(r);
                  return (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{r.category || '—'}</td>
                    <td>{r.appliesToAssetId ? `${t('Asset')}: ${((options.assets||[]).find(a=>a.id===r.appliesToAssetId)?.name) || r.appliesToAssetId}` : (r.appliesToAssetType || t('Global (all asset types)'))}</td>
                    <td style={{fontSize:'0.9em'}}>{(() => { const cs = parseConditions(r); return cs.length ? cs.map((c)=>`${c.key}=${c.value||'*'}`).join(' AND ') : t('Any / none'); })()}</td>
                    <td>{r.seasonStartMmdd || '—'}..{r.seasonEndMmdd || '—'}{(r.validFrom || r.validTo) ? <div style={{opacity:.75}}>{r.validFrom || '...'}..{r.validTo || '...'}</div> : null}</td>
                    <td style={{fontFamily:'monospace'}}>{ruleFormulaText(r)}</td>
                    <td>{r.lineKind || 'PASSTHROUGH'}</td>
                    <td><span style={{color:st.color, fontWeight:600}}>{st.label}</span></td>
                    <td>
                      <button type="button" className="button button-muted" onClick={()=>{ setEditingRuleId(r.id); setRuleForm({ name:r.name||'', category:r.category||'', active:!!r.active, scopeKind: r.appliesToAssetId ? 'asset' : (r.appliesToAssetType ? 'type' : 'global'), appliesToAssetType:r.appliesToAssetType||((options.assetTypes||[])[0]?.id||'rooms'), appliesToAssetId:r.appliesToAssetId||'', appliesToAttributeKey:r.appliesToAttributeKey||'', appliesToAttributeValue:r.appliesToAttributeValue||'', seasonStartMmdd:r.seasonStartMmdd||'', seasonEndMmdd:r.seasonEndMmdd||'', unit:r.unit||'PER_NIGHT', valueType:r.valueType||'FIXED', amountPerNight:String(r.value ?? r.amount ?? r.amountPerNight ?? ''), displayOrder:r.displayOrder ?? 0, lineKind:r.lineKind||'PASSTHROUGH', validFrom:r.validFrom||'', validTo:r.validTo||'', exclusiveGroup:r.exclusiveGroup||'', priority:r.priority ?? 0, conditionsJson:r.conditionsJson||'', conditions: parseConditions(r) }); }}>{t('Edit')}</button>{' '}
                      <button type="button" className="button button-muted" onClick={()=>removeRule(r.id)}>{t('Delete')}</button>
                    </td>
                  </tr>
                ); })}
                {rules.length === 0 && <tr><td colSpan="10" className="report-empty-row">{t('No rules yet.')}</td></tr>}
              </tbody>
            </table>
          </div>
        )}
      </section>}

      {tab === 'attributes' && <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Asset attribute fields')}</h2>
            <p>{t('Define configurable fields per asset type. These are asset properties (inputs/conditions), not money categories.')}</p>
          </div>
        </div>
        <form className="form-grid" onSubmit={saveAttrDef}>
          <label className="field"><span>{t('Key (id)')}</span><input value={attrForm.id} onChange={(e)=>setAttrForm({...attrForm, id:e.target.value})} placeholder="climate_fee_type" disabled={!!editingAttrId} required /></label>
          <label className="field"><span>{t('Asset type')}</span>
            <select value={attrForm.assetType} onChange={(e)=>setAttrForm({...attrForm, assetType:e.target.value})}>
              <option value="">{t('Global (all asset types)')}</option>
              {(options.assetTypes || []).map((type) => <option key={type.id} value={type.id}>{type.emoji ? `${type.emoji} ` : ''}{t(type.label)}</option>)}
            </select>
          </label>
          <label className="field"><span>{t('Label')}</span><input value={attrForm.label} onChange={(e)=>setAttrForm({...attrForm, label:e.target.value})} required /></label>
          <label className="field"><span>{t('Field type')}</span>
            <select value={attrForm.fieldType} onChange={(e)=>setAttrForm({...attrForm, fieldType:e.target.value})}>
              <option value="text">{t('Text')}</option>
              <option value="select">{t('Select')}</option>
              <option value="boolean">{t('Boolean')}</option>
              <option value="number">{t('Number')}</option>
            </select>
          </label>
          <label className="field"><span>{t('Default value')}</span><input value={attrForm.defaultValue || ''} onChange={(e)=>setAttrForm({...attrForm, defaultValue:e.target.value})} placeholder={t('Optional')} /></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" value={attrForm.displayOrder} onChange={(e)=>setAttrForm({...attrForm, displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Required')}</span><input type="checkbox" checked={!!attrForm.required} onChange={(e)=>setAttrForm({...attrForm, required:e.target.checked})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!attrForm.active} onChange={(e)=>setAttrForm({...attrForm, active:e.target.checked})} /></label>
          {(attrForm.fieldType === 'select' || attrForm.fieldType === 'boolean') && (
            <label className="field" style={{gridColumn:'1 / -1'}}>
              <span>{t('Options (one per line: id|Label)')}</span>
              <textarea rows={4} value={attrForm.optionsText} onChange={(e)=>setAttrForm({...attrForm, optionsText:e.target.value})} placeholder={"APARTMENT_ROOM|Apartment / room\nDETACHED_LT_80|Detached house <= 80 sqm"} />
            </label>
          )}
          <div className="form-actions" style={{alignSelf:'end'}}>
            <button type="submit" className="button button-primary" disabled={savingAttr}>{editingAttrId ? t('Update field') : t('Add field')}</button>
            {editingAttrId && <button type="button" className="button button-muted" onClick={()=>{ setEditingAttrId(null); setAttrForm({ id:'', assetType:'rooms', label:'', fieldType:'text', required:false, active:true, defaultValue:'', displayOrder:0, optionsText:'' }); }}>{t('Cancel')}</button>}
          </div>
        </form>

        <div className="report-table-wrap" style={{marginTop:'12px'}}>
          <table className="report-table">
            <thead><tr><th>{t('Key')}</th><th>{t('Asset type')}</th><th>{t('Label')}</th><th>{t('Type')}</th><th>{t('Required')}</th><th>{t('Active')}</th><th>{t('Options')}</th><th>{t('Actions')}</th></tr></thead>
            <tbody>
              {attrDefs.map((d) => (
                <tr key={d.id}>
                  <td><code>{d.id}</code></td>
                  <td>{d.assetType ? d.assetType : t('Global (all asset types)')}</td>
                  <td>{d.label}</td>
                  <td>{d.fieldType}</td>
                  <td>{d.required ? t('Yes') : t('No')}</td>
                  <td>{d.active ? t('Yes') : t('No')}</td>
                  <td>{(d.options || []).map((o)=>o.id).join(', ')}</td>
                  <td className="action-row">
                    <button type="button" className="button button-small" onClick={()=>{ setEditingAttrId(d.id); setAttrForm({ id:d.id, assetType:d.assetType || '', label:d.label, fieldType:d.fieldType, required:!!d.required, active:!!d.active, defaultValue:d.defaultValue || '', displayOrder:d.displayOrder ?? 0, optionsText:attrOptionsToText(d.options) }); }}>{t('Edit')}</button>
                    <button type="button" className="button button-small button-danger" onClick={async ()=>{ if (!window.confirm(t('Delete this field?'))) return; try { await deleteAttributeDefinition(d.id); await loadAttrDefs(); } catch(e){ if(!isAuthRedirectError(e)) setError(e.message); } }}>{t('Delete')}</button>
                  </td>
                </tr>
              ))}
              {attrDefs.length === 0 && <tr><td colSpan="8">{t('No attribute fields defined.')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>}

      {tab === 'booking-fields' && <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Booking fields (configurable)')}</h2>
            <p>{t('These are booking fields (not asset attributes): Agency, Customer type, Number of guests, Country. Configure options here for booking form and reports.')}</p>
          </div>
        </div>

        <h3>{t('Agencies (booking field)')}</h3>
        <div className="form-grid">
          <label className="field"><span>{t('ID')}</span><input value={agencyForm.id} onChange={(e)=>setAgencyForm({...agencyForm,id:e.target.value})} placeholder="direct" /></label>
          <label className="field"><span>{t('Name')}</span><input value={agencyForm.name} onChange={(e)=>setAgencyForm({...agencyForm,name:e.target.value})} /></label>
          <label className="field"><span>{t('Emoji')}</span><input value={agencyForm.emoji} onChange={(e)=>setAgencyForm({...agencyForm,emoji:e.target.value})} /></label>
          <label className="field"><span>{t('Order')}</span><input type="number" value={agencyForm.displayOrder} onChange={(e)=>setAgencyForm({...agencyForm,displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!agencyForm.active} onChange={(e)=>setAgencyForm({...agencyForm,active:e.target.checked})} /></label>
          <div className="form-actions"><button type="button" className="button button-primary" onClick={async()=>{ try{ await createBookingAgency({...agencyForm, id:agencyForm.id.trim().toLowerCase(), displayOrder:agencyForm.displayOrder===''?null:Number(agencyForm.displayOrder)}); setAgencyForm({id:'',name:'',emoji:'',active:true,displayOrder:0}); await loadBookingFieldOptions(); } catch(e){ if(!isAuthRedirectError(e)) setError(e.message); } }}>{t('Add')}</button></div>
        </div>
        <div className="report-table-wrap"><table className="report-table"><thead><tr><th>ID</th><th>{t('Name')}</th><th>{t('Emoji')}</th><th>{t('Active')}</th><th>{t('Order')}</th><th>{t('Actions')}</th></tr></thead><tbody>
          {agencies.map((a)=>(<tr key={a.id}><td>{a.id}</td><td>{a.name}</td><td>{a.emoji}</td><td>{a.active? t('Yes'):t('No')}</td><td>{a.displayOrder}</td><td className="action-row"><button type="button" className="button button-small button-danger" onClick={async()=>{ if(!window.confirm(t('Delete?'))) return; try{ await deleteBookingAgency(a.id); await loadBookingFieldOptions(); }catch(e){ if(!isAuthRedirectError(e)) setError(e.message);} }}>{t('Delete')}</button></td></tr>))}
        </tbody></table></div>

        <h3 style={{marginTop:'16px'}}>{t('Customer types (booking field)')}</h3>
        <div className="form-grid">
          <label className="field"><span>{t('ID')}</span><input value={customerTypeForm.id} onChange={(e)=>setCustomerTypeForm({...customerTypeForm,id:e.target.value})} placeholder="NORMAL" /></label>
          <label className="field"><span>{t('Label')}</span><input value={customerTypeForm.label} onChange={(e)=>setCustomerTypeForm({...customerTypeForm,label:e.target.value})} /></label>
          <label className="field"><span>{t('Emoji')}</span><input value={customerTypeForm.emoji} onChange={(e)=>setCustomerTypeForm({...customerTypeForm,emoji:e.target.value})} /></label>
          <label className="field"><span>{t('Order')}</span><input type="number" value={customerTypeForm.displayOrder} onChange={(e)=>setCustomerTypeForm({...customerTypeForm,displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!customerTypeForm.active} onChange={(e)=>setCustomerTypeForm({...customerTypeForm,active:e.target.checked})} /></label>
          <div className="form-actions"><button type="button" className="button button-primary" onClick={async()=>{ try{ await createCustomerType({...customerTypeForm, id:customerTypeForm.id.trim().toUpperCase(), displayOrder:customerTypeForm.displayOrder===''?null:Number(customerTypeForm.displayOrder)}); setCustomerTypeForm({id:'',label:'',emoji:'',active:true,displayOrder:0}); await loadBookingFieldOptions(); } catch(e){ if(!isAuthRedirectError(e)) setError(e.message); } }}>{t('Add')}</button></div>
        </div>
        <div className="report-table-wrap"><table className="report-table"><thead><tr><th>ID</th><th>{t('Label')}</th><th>{t('Emoji')}</th><th>{t('Active')}</th><th>{t('Order')}</th><th>{t('Actions')}</th></tr></thead><tbody>
          {customerTypes.map((c)=>(<tr key={c.id}><td>{c.id}</td><td>{c.label}</td><td>{c.emoji}</td><td>{c.active? t('Yes'):t('No')}</td><td>{c.displayOrder}</td><td className="action-row"><button type="button" className="button button-small button-danger" onClick={async()=>{ if(!window.confirm(t('Delete?'))) return; try{ await deleteCustomerType(c.id); await loadBookingFieldOptions(); }catch(e){ if(!isAuthRedirectError(e)) setError(e.message);} }}>{t('Delete')}</button></td></tr>))}
        </tbody></table></div>

        <h3 style={{marginTop:'16px'}}>{t('Guest count options (booking field)')}</h3>
        <div className="form-grid">
          <label className="field"><span>{t('Value')}</span><input type="number" min="1" value={guestCountForm.value} onChange={(e)=>setGuestCountForm({...guestCountForm,value:e.target.value})} /></label>
          <label className="field"><span>{t('Label')}</span><input value={guestCountForm.label} onChange={(e)=>setGuestCountForm({...guestCountForm,label:e.target.value})} /></label>
          <label className="field"><span>{t('Emoji')}</span><input value={guestCountForm.emoji} onChange={(e)=>setGuestCountForm({...guestCountForm,emoji:e.target.value})} /></label>
          <label className="field"><span>{t('Order')}</span><input type="number" value={guestCountForm.displayOrder} onChange={(e)=>setGuestCountForm({...guestCountForm,displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!guestCountForm.active} onChange={(e)=>setGuestCountForm({...guestCountForm,active:e.target.checked})} /></label>
          <div className="form-actions"><button type="button" className="button button-primary" onClick={async()=>{ try{ await createGuestCountOption({...guestCountForm, value:Number(guestCountForm.value), displayOrder:guestCountForm.displayOrder===''?null:Number(guestCountForm.displayOrder)}); setGuestCountForm({value:'',label:'',emoji:'',active:true,displayOrder:0}); await loadBookingFieldOptions(); } catch(e){ if(!isAuthRedirectError(e)) setError(e.message); } }}>{t('Add')}</button></div>
        </div>
        <div className="report-table-wrap"><table className="report-table"><thead><tr><th>{t('Value')}</th><th>{t('Label')}</th><th>{t('Emoji')}</th><th>{t('Active')}</th><th>{t('Order')}</th><th>{t('Actions')}</th></tr></thead><tbody>
          {guestCounts.map((g)=>(<tr key={g.value}><td>{g.value}</td><td>{g.label}</td><td>{g.emoji}</td><td>{g.active? t('Yes'):t('No')}</td><td>{g.displayOrder}</td><td className="action-row"><button type="button" className="button button-small button-danger" onClick={async()=>{ if(!window.confirm(t('Delete?'))) return; try{ await deleteGuestCountOption(g.value); await loadBookingFieldOptions(); }catch(e){ if(!isAuthRedirectError(e)) setError(e.message);} }}>{t('Delete')}</button></td></tr>))}
        </tbody></table></div>

        <h3 style={{marginTop:'16px'}}>{t('Countries (booking field)')}</h3>
        <p className="field-hint">{t('ISO-based list (configurable). Used by booking country field.')}</p>
        <div className="form-grid">
          <label className="field"><span>{t('Code')}</span><input value={countryForm.id} onChange={(e)=>setCountryForm({...countryForm,id:e.target.value})} placeholder="GR" /></label>
          <label className="field"><span>{t('Label')}</span><input value={countryForm.label} onChange={(e)=>setCountryForm({...countryForm,label:e.target.value})} placeholder="Greece" /></label>
          <label className="field"><span>{t('Order')}</span><input type="number" value={countryForm.displayOrder} onChange={(e)=>setCountryForm({...countryForm,displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!countryForm.active} onChange={(e)=>setCountryForm({...countryForm,active:e.target.checked})} /></label>
          <div className="form-actions"><button type="button" className="button button-primary" onClick={async()=>{ try{ await createCountry({...countryForm, id:countryForm.id.trim().toUpperCase(), displayOrder:countryForm.displayOrder===''?null:Number(countryForm.displayOrder)}); setCountryForm({id:'',label:'',active:true,displayOrder:0}); await loadBookingFieldOptions(); } catch(e){ if(!isAuthRedirectError(e)) setError(e.message); } }}>{t('Add')}</button></div>
        </div>
        <div className="report-table-wrap"><table className="report-table"><thead><tr><th>{t('Code')}</th><th>{t('Label')}</th><th>{t('Active')}</th><th>{t('Actions')}</th></tr></thead><tbody>
          {countryOptions.slice(0,30).map((c)=>(<tr key={c.id}><td>{c.id}</td><td>{c.label}</td><td>{c.active? t('Yes'):t('No')}</td><td className="action-row"><button type="button" className="button button-small button-danger" onClick={async()=>{ if(!window.confirm(t('Delete?'))) return; try{ await deleteCountry(c.id); await loadBookingFieldOptions(); }catch(e){ if(!isAuthRedirectError(e)) setError(e.message);} }}>{t('Delete')}</button></td></tr>))}
        </tbody></table>{countryOptions.length>30 && <p className="field-hint">{t('Showing first 30 of {count} countries.', { count: countryOptions.length })}</p>}</div>
      </section>}

      {tab === 'reports' && <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Report templates (admin-defined)')}</h2>
            <p>{t('Preconfigured reports are seeded. You can edit, enable/disable, reorder, or add reports. HTML and PDF should use the same report definition/engine.')}</p>
          </div>
        </div>

        <form className="form-grid" onSubmit={saveReportDef} style={{marginBottom:'16px'}}>
          <label className="field"><span>{t('ID')}</span><input value={reportForm.id} onChange={(e)=>setReportForm({...reportForm,id:e.target.value})} placeholder="profit-by-asset" required disabled={!!editingReportId} /></label>
          <label className="field"><span>{t('Name')}</span><input value={reportForm.name} onChange={(e)=>setReportForm({...reportForm,name:e.target.value})} required /></label>
          <label className="field"><span>{t('Kind')}</span>
            <select value={reportForm.kind} onChange={(e)=>setReportForm({...reportForm,kind:e.target.value})}>
              <option value="PROFIT">{t('Profit / financial summary')}</option>
              <option value="BOOKINGS">{t('Bookings list & summary')}</option>
              <option value="EXPENSES_BY_CATEGORY">{t('Expenses by category')}</option>
              <option value="STATUTORY_PLUGIN">{t('Statutory plugin')}</option>
            </select>
          </label>
          <label className="field"><span>{t('Asset type')}</span>
            <select value={reportForm.assetType || ''} onChange={(e)=>setReportForm({...reportForm,assetType:e.target.value})}>
              <option value="">{t('All asset types')}</option>
              {(options.assetTypes || []).map((type) => <option key={type.id} value={type.id}>{t(type.label)}</option>)}
            </select>
          </label>
          <label className="field"><span>{t('Group by')}</span>
            <select value={reportForm.config?.groupBy || 'asset'} onChange={(e)=>setReportForm({...reportForm, config:{...reportForm.config, groupBy:e.target.value}})}>
              <option value="asset">{t('Asset')}</option>
              <option value="month">{t('Month')}</option>
              <option value="category">{t('Category')}</option>
              <option value="none">{t('None')}</option>
            </select>
          </label>
          <label className="field"><span>{t('Chart')}</span>
            <select value={reportForm.config?.chart || 'none'} onChange={(e)=>setReportForm({...reportForm, config:{...reportForm.config, chart:e.target.value, showChart:e.target.value!=='none'}})}>
              <option value="none">{t('None')}</option>
              <option value="bar">{t('Bar')}</option>
              <option value="line">{t('Line')}</option>
              <option value="pie">{t('Pie')}</option>
            </select>
          </label>
          <label className="field" style={{gridColumn:'1 / -1'}}><span>{t('Description')}</span><input value={reportForm.description||''} onChange={(e)=>setReportForm({...reportForm,description:e.target.value})} /></label>
          <label className="field"><span>{t('Display order')}</span><input type="number" value={reportForm.displayOrder} onChange={(e)=>setReportForm({...reportForm,displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Enabled')}</span><input type="checkbox" checked={!!reportForm.enabled} onChange={(e)=>setReportForm({...reportForm,enabled:e.target.checked})} /></label>

          <div className="field" style={{gridColumn:'1 / -1'}}>
            <span>{t('Metrics / columns')}</span>
            <div style={{display:'flex', gap:'12px', flexWrap:'wrap', marginTop:'6px'}}>
              {[
                ['grossRent', t('Gross')],
                ['commission', t('Booking costs')],
                ['passThroughTotal', t('Pass-throughs')],
                ['ownerExpenses', t('Property expenses')],
                ['netBeforeOwnerTax', t('Net before tax')],
                ['received', t('Received')],
                ['balance', t('Balance')],
                ['nights', t('Nights')],
                ['bookingsCount', t('Bookings')],
              ].map(([key,label]) => {
                const selected = (reportForm.config?.metrics || []).includes(key);
                return (
                  <label key={key} style={{display:'inline-flex', gap:'6px', alignItems:'center'}}>
                    <input type="checkbox" checked={selected} onChange={(e)=>{
                      const cur = reportForm.config?.metrics || [];
                      const next = e.target.checked ? [...cur, key] : cur.filter((x)=>x!==key);
                      setReportForm({...reportForm, config:{...reportForm.config, metrics: next}});
                    }} />
                    <span>{label}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="field" style={{gridColumn:'1 / -1'}}>
            <span>{t('Filters (visual template)')}</span>
            <div style={{display:'flex', gap:'12px', flexWrap:'wrap', marginTop:'6px'}}>
              {[
                ['dateRange', t('Date range')],
                ['assetType', t('Asset type')],
                ['asset', t('Asset')],
                ['agency', t('Agency')],
                ['customerType', t('Customer type')],
                ['name', t('Guest name')],
                ['paymentStatus', t('Payment status')],
              ].map(([key,label]) => (
                <label key={key} style={{display:'inline-flex', gap:'6px', alignItems:'center'}}>
                  <input type="checkbox" checked={!!reportForm.config?.filters?.[key]} onChange={(e)=>setReportForm({...reportForm, config:{...reportForm.config, filters:{...(reportForm.config?.filters||{}), [key]: e.target.checked}}})} />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="field" style={{gridColumn:'1 / -1', background:'var(--surface,#f7f7f7)', border:'1px solid #ddd', borderRadius:'8px', padding:'12px'}}>
            <strong>{t('Visual template preview')}</strong>
            <div style={{marginTop:'8px', display:'grid', gap:'10px'}}>
              <div style={{display:'flex', gap:'8px', flexWrap:'wrap'}}>
                {(reportForm.config?.filters?.dateRange) && <span style={pill()}>{t('Filter')}: {t('Date range')}</span>}
                {(reportForm.config?.filters?.assetType) && <span style={pill()}>{t('Filter')}: {t('Asset type')}</span>}
                {(reportForm.config?.filters?.asset) && <span style={pill()}>{t('Filter')}: {t('Asset')}</span>}
                {(reportForm.config?.filters?.agency) && <span style={pill()}>{t('Filter')}: {t('Agency')}</span>}
                {(reportForm.config?.filters?.customerType) && <span style={pill()}>{t('Filter')}: {t('Customer type')}</span>}
                {(reportForm.config?.filters?.name) && <span style={pill()}>{t('Filter')}: {t('Guest name')}</span>}
                {(reportForm.config?.filters?.paymentStatus) && <span style={pill()}>{t('Filter')}: {t('Payment status')}</span>}
              </div>
              <div style={{display:'grid', gridTemplateColumns: (reportForm.config?.chart && reportForm.config.chart!=='none') ? '2fr 1fr' : '1fr', gap:'10px'}}>
                <div style={box()}>
                  <div style={{fontWeight:600, marginBottom:'6px'}}>{t('Table')} ({t('group by')}: {reportForm.config?.groupBy || 'asset'})</div>
                  <div style={{display:'grid', gridTemplateColumns:'repeat(4, minmax(0,1fr))', gap:'4px', fontSize:'0.85em'}}>
                    {[t('Group'), t('Gross'), t('Costs'), t('Net')].map((h)=>(<div key={h} style={{padding:'4px', background:'#eef2f7', borderRadius:'4px'}}>{h}</div>))}
                    {[t('Row 1'), '…', '…', '…'].map((h,i)=>(<div key={i} style={{padding:'4px', background:'#fff', border:'1px solid #eee', borderRadius:'4px'}}>{h}</div>))}
                  </div>
                </div>
                {(reportForm.config?.chart && reportForm.config.chart!=='none') && (
                  <div style={box()}>
                    <div style={{fontWeight:600, marginBottom:'6px'}}>{t('Chart')}: {reportForm.config.chart}</div>
                    <div style={{display:'flex', alignItems:'end', gap:'6px', height:'80px'}}>
                      {[40,65,30,80,55].map((h,i)=>(<div key={i} style={{flex:1, height:`${h}%`, background:'#9ec5e8', borderRadius:'4px 4px 0 0'}} />))}
                    </div>
                  </div>
                )}
              </div>
              <div style={{fontSize:'0.85em', opacity:.8}}>{t('Kind')}: {reportForm.kind} • {t('Output')}: HTML + PDF (same report model)</div>
            </div>
          </div>

          <div className="form-actions">
            <button type="submit" className="button button-primary">{editingReportId ? t('Save') : t('Add report')}</button>
            <button type="button" className="button button-muted" onClick={previewReportDef} disabled={reportPreviewLoading}>{reportPreviewLoading ? t('Loading...') : t('Preview sample')}</button>
            {editingReportId && <button type="button" className="button button-muted" onClick={()=>{ setEditingReportId(null); setReportForm(emptyReport()); setReportPreview(null); }}>{t('Cancel')}</button>}
          </div>
        </form>

        {reportPreview && (
          <div className="field" style={{marginBottom:'16px', background:'var(--surface,#f7f7f7)', border:'1px solid #ddd', borderRadius:'8px', padding:'12px'}}>
            <strong>{t('Preview sample')}</strong>
            <div style={{fontSize:'0.9em', opacity:.8, margin:'6px 0'}}>{reportPreview.name} • {reportPreview.kind} • {t('group by')}: {reportPreview.groupBy}</div>
            {Array.isArray(reportPreview.rows) && reportPreview.rows.length > 0 ? (
              <div className="report-table-wrap"><table className="report-table"><thead><tr>{(reportPreview.columns||[]).map((c)=>(<th key={c}>{c}</th>))}</tr></thead>
                <tbody>{reportPreview.rows.slice(0,8).map((row,i)=>(<tr key={i}>{(reportPreview.columns||[]).map((c)=>(<td key={c}>{String(row?.[c] ?? '')}</td>))}</tr>))}</tbody>
              </table></div>
            ) : <p className="field-hint">{t('No rows (or this report kind returns metadata only).')}</p>}
            {reportPreview.chartSeries && reportPreview.chartSeries.length > 0 && (
              <div style={{marginTop:'10px'}}>
                <div style={{fontWeight:600, marginBottom:'6px'}}>{t('Chart preview')}</div>
                <div style={{display:'flex', alignItems:'end', gap:'8px', minHeight:'100px'}}>
                  {reportPreview.chartSeries.slice(0,10).map((p,i)=>{ const v=Number(p.value||0); const max=Math.max(1,...reportPreview.chartSeries.map(x=>Math.abs(Number(x.value||0)))); const h=Math.round((Math.abs(v)/max)*90); return (
                    <div key={i} style={{flex:1, minWidth:20, textAlign:'center'}}>
                      <div style={{height:`${Math.max(4,h)}px`, background:v>=0?'#7fb3e6':'#e6a3a3', borderRadius:'4px 4px 0 0'}}></div>
                      <div style={{fontSize:'0.7em', marginTop:'4px', overflow:'hidden', textOverflow:'ellipsis'}}>{String(p.label||'')}</div>
                    </div>
                  );})}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="report-table-wrap">
          <table className="report-table">
            <thead><tr><th>{t('Name')}</th><th>{t('Kind')}</th><th>{t('Asset type')}</th><th>{t('Group by')}</th><th>{t('Chart')}</th><th>{t('Enabled')}</th><th>{t('Order')}</th><th>{t('Actions')}</th></tr></thead>
            <tbody>
              {reportDefs.map((r)=>{ const cfg=parseReportConfig(r.configJson); return (
                <tr key={r.id}>
                  <td>{r.name}<div style={{opacity:.7, fontSize:'0.85em'}}>{r.id}</div></td>
                  <td>{r.kind}</td>
                  <td>{r.assetType || t('All')}</td>
                  <td>{cfg.groupBy || 'asset'}</td>
                  <td>{cfg.chart || 'none'}</td>
                  <td>{r.enabled ? t('Yes') : t('No')}</td>
                  <td>{r.displayOrder}</td>
                  <td className="action-row">
                    <button type="button" className="button button-small" onClick={()=>{ setEditingReportId(r.id); setReportForm({ id:r.id, name:r.name||'', description:r.description||'', kind:r.kind||'PROFIT', assetType:r.assetType||'', enabled:!!r.enabled, displayOrder:r.displayOrder??0, config:{ groupBy:'asset', chart:'none', showChart:false, metrics:['grossRent','commission','ownerExpenses','netBeforeOwnerTax'], filters:{dateRange:true,assetType:true,asset:true}, ...(cfg||{}) } }); }}>{t('Edit')}</button>
                    <button type="button" className="button button-small button-danger" onClick={async()=>{ if(!window.confirm(t('Delete?'))) return; try{ await deleteReportDefinition(r.id); await loadReportDefs(); } catch(err){ if(!isAuthRedirectError(err)) setError(err.message);} }}>{t('Delete')}</button>
                  </td>
                </tr>
              );})}
              {reportDefs.length===0 && <tr><td colSpan="8">{t('No report definitions yet.')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>}

      {tab === 'categories' && <section className="panel" style={{ marginTop: '16px' }}>
        <div className="panel-heading">
          <div>
            <h2>{t('Categories')}</h2>
            <p>{t('Admin-configurable categories. Connect to asset type (or global). Used by costs, pass-throughs, and expenses.')}</p>
          </div>
        </div>
        <div className="form-grid" style={{marginBottom:'1rem'}}>
          <label className="field"><span>{t('Filter kind')}</span>
            <select value={catKindFilter} onChange={(e)=>setCatKindFilter(e.target.value)}>
              <option value="ALL">{t('All')}</option>
              <option value="PASSTHROUGH">{t('Pass-through')}</option>
              <option value="BOOKING_COST">{t('Booking cost')}</option>
              <option value="EXPENSE">{t('Expense')}</option>
            </select>
          </label>
        </div>
        <form className="form-grid" onSubmit={saveCategory}>
          <label className="field"><span>{t('Code (ID)')}</span><input value={catForm.id} onChange={(e)=>setCatForm({...catForm, id:e.target.value})} placeholder="HARBOR_FEE" disabled={!!editingCatId} required /></label>
          <label className="field"><span>{t('Kind')}</span>
            <select value={catForm.kind} onChange={(e)=>setCatForm({...catForm, kind:e.target.value})}>
              <option value="PASSTHROUGH">{t('Pass-through')}</option>
              <option value="BOOKING_COST">{t('Booking cost')}</option>
              <option value="EXPENSE">{t('Expense')}</option>
            </select>
          </label>
          <label className="field"><span>{t('Label')}</span><input value={catForm.label} onChange={(e)=>setCatForm({...catForm, label:e.target.value})} required /></label>
          <label className="field"><span>{t('Icon')}</span><input value={catForm.icon} onChange={(e)=>setCatForm({...catForm, icon:e.target.value})} placeholder="🌿" /></label>
          <label className="field"><span>{t('Asset type scope')}</span>
            <select value={catForm.appliesToAssetType || ''} onChange={(e)=>setCatForm({...catForm, appliesToAssetType:e.target.value})}>
              <option value="">{t('Global (all asset types)')}</option>
              {(options.assetTypes || []).map((type) => <option key={type.id} value={type.id}>{t(type.label)}</option>)}
            </select>
          </label>
          <label className="field"><span>{t('Display order')}</span><input type="number" value={catForm.displayOrder} onChange={(e)=>setCatForm({...catForm, displayOrder:e.target.value})} /></label>
          <label className="field"><span>{t('Active')}</span><input type="checkbox" checked={!!catForm.active} onChange={(e)=>setCatForm({...catForm, active:e.target.checked})} /></label>
          <div className="form-actions" style={{alignSelf:'end'}}>
            <button type="submit" className="button button-primary" disabled={savingCat}>{editingCatId ? t('Update category') : t('Add category')}</button>
            {editingCatId && <button type="button" className="button button-muted" onClick={()=>{ setEditingCatId(null); setCatForm({ id:'', kind:'PASSTHROUGH', label:'', icon:'', appliesToAssetType:'', active:true, displayOrder:0 }); }}>{t('Cancel')}</button>}
          </div>
        </form>
        <div className="report-table-wrap" style={{marginTop:'12px'}}>
          <table className="report-table">
            <thead><tr><th>{t('Code (ID)')}</th><th>{t('Kind')}</th><th>{t('Label')}</th><th>{t('Asset type scope')}</th><th>{t('Active')}</th><th>{t('Order')}</th><th>{t('Actions')}</th></tr></thead>
            <tbody>
              {categories.filter((c)=>catKindFilter==='ALL' || c.kind===catKindFilter).map((c) => (
                <tr key={c.id}>
                  <td><code>{c.id}</code></td><td>{c.kind}</td><td>{c.icon ? `${c.icon} ` : ''}{c.label}</td><td>{c.appliesToAssetType || t('Global (all asset types)')}</td><td>{c.active ? t('Yes') : t('No')}</td><td>{c.displayOrder ?? ''}</td>
                  <td>
                    <button type="button" className="button button-muted" onClick={()=>{ setEditingCatId(c.id); setCatForm({ id:c.id, kind:c.kind, label:c.label||'', icon:c.icon||'', appliesToAssetType:c.appliesToAssetType||'', active:!!c.active, displayOrder:c.displayOrder ?? 0 }); }}>{t('Edit')}</button>{' '}
                    <button type="button" className="button button-muted" onClick={async()=>{ if(!window.confirm(t('Delete this category?'))) return; try{ await deleteCategory(c.id); await loadCategories(); } catch(e){ if(!isAuthRedirectError(e)) setError(e.message); } }}>{t('Delete')}</button>
                  </td>
                </tr>
              ))}
              {categories.length === 0 && <tr><td colSpan="7" className="report-empty-row">{t('No categories yet.')}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>}
    </main>
  );
}
