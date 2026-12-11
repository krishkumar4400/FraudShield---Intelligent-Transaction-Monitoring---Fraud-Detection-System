import { useEffect, useState } from 'react';
import { Activity, AlertTriangle, Check, Clock3, Crosshair, Database, Gauge, GitBranch, Globe, Loader2, RotateCcw, Save, Settings2, ShieldCheck, UserPlus, Wallet } from 'lucide-react';
import { api, button, field, Loading, Notice, panel, primary } from './ui.jsx';

const RULES = [
  { title: 'Velocity', desc: 'Detect unusually frequent transactions within a configured time window.', icon: Activity, toggle: 'velocityEnabled', fields: [{ key: 'velocityMax', label: 'Max transactions allowed', unit: 'txns', integer: true }, { key: 'velocityWindowMin', label: 'Time window', unit: 'min' }] },
  { title: 'Unusual amount', desc: 'Flag transaction values that exceed a customer’s typical spending pattern.', icon: Wallet, toggle: 'amountEnabled', fields: [{ key: 'amountMultiplier', label: 'Amount multiplier', unit: '× avg' }] },
  { title: 'Unusual time', desc: 'Flag transactions during night hours when a customer does not normally transact.', icon: Clock3, toggle: 'timeEnabled', fields: [{ key: 'nightStart', label: 'Night starts (IST)', unit: 'hour', max: 23, integer: true }, { key: 'nightEnd', label: 'Night ends (IST)', unit: 'hour', max: 23, integer: true }] },
  { title: 'Impossible travel', desc: 'Detect geographically inconsistent activity using a maximum plausible travel speed.', icon: Globe, toggle: 'travelEnabled', fields: [{ key: 'maxSpeedKmh', label: 'Maximum believable speed', unit: 'km/h' }] },
  { title: 'New beneficiary', desc: 'Review high-value transactions sent to a previously unseen beneficiary.', icon: UserPlus, toggle: 'beneficiaryEnabled', fields: [{ key: 'newBeneficiaryMinAmount', label: 'Minimum flagged amount', unit: '₹' }] },
  { title: 'Structuring', desc: 'Detect repeated smaller transfers whose combined amount reaches the configured limit.', icon: GitBranch, toggle: 'structuringEnabled', fields: [{ key: 'structuringLimit', label: 'Reporting limit', unit: '₹' }, { key: 'structuringMinTxns', label: 'Minimum transactions', unit: 'txns', integer: true }, { key: 'structuringWindowHours', label: 'Time window', unit: 'hours' }] },
];

function validate(config) {
  const errors = {};
  for (const rule of RULES) for (const f of rule.fields) {
    const value = config[f.key];
    if (value === '' || value == null || !Number.isFinite(Number(value))) errors[f.key] = 'Enter a valid number.';
    else if (Number(value) < 0 || (f.max != null && Number(value) > f.max)) errors[f.key] = f.max != null ? `Enter a value from 0 to ${f.max}.` : 'Value cannot be negative.';
    else if (f.integer && !Number.isInteger(Number(value))) errors[f.key] = 'Enter a whole number.';
  }
  return errors;
}

function RuleCard({ rule, index, config, update, busy, errors }) {
  const enabled = Boolean(config[rule.toggle]);
  const Icon = rule.icon;
  return <section className={`${panel} flex h-full flex-col p-5 transition ${enabled ? '' : 'border-slate-800/70'}`}>
    <div className="flex items-start justify-between gap-3"><div className={`grid size-11 shrink-0 place-items-center rounded-xl border ${enabled ? 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300' : 'border-slate-700 bg-slate-800 text-slate-500'}`}><Icon className="size-5" /></div><button type="button" role="switch" aria-checked={enabled} aria-label={`Enable ${rule.title}`} disabled={busy} onClick={() => update(rule.toggle, !enabled)} className={`flex items-center gap-2 text-xs font-medium ${enabled ? 'text-emerald-300' : 'text-slate-500'} disabled:opacity-50`}><span>{enabled ? 'Enabled' : 'Disabled'}</span><span className={`relative h-6 w-11 rounded-full border transition ${enabled ? 'border-emerald-400/50 bg-emerald-400/25' : 'border-slate-600 bg-slate-800'}`}><span className={`absolute left-0.5 top-0.5 size-[18px] rounded-full transition-transform ${enabled ? 'translate-x-5 bg-emerald-300' : 'bg-slate-500'}`} /></span></button></div>
    <div className="mt-4"><div className="text-[10px] font-medium uppercase tracking-widest text-slate-500">Rule {String(index + 1).padStart(2, '0')}</div><h2 className="mt-1 text-lg font-semibold text-white">{rule.title}</h2><p className="mt-2 min-h-10 text-xs leading-relaxed text-slate-400">{rule.desc}</p></div>
    <div className={`mt-5 space-y-4 border-t border-slate-800 pt-4 ${enabled ? '' : 'opacity-55'}`}>{rule.fields.map(f => <label key={f.key} className="block"><span className="mb-1.5 block text-xs font-medium text-slate-400">{f.label}</span><div className="relative"><input type="number" step={f.integer ? '1' : 'any'} min="0" max={f.max} disabled={!enabled || busy} value={config[f.key] ?? ''} aria-invalid={Boolean(errors[f.key])} onChange={e => update(f.key, e.target.value === '' ? '' : Number(e.target.value))} className={`${field} !pr-[70px] ${errors[f.key] ? '!border-rose-400' : ''}`} /><span className="pointer-events-none absolute right-8 top-3 text-[11px] text-slate-500">{f.unit}</span></div>{errors[f.key] && <span className="mt-1 block text-xs text-rose-300">{errors[f.key]}</span>}</label>)}</div>
  </section>;
}

export default function AdminConfig() {
  const [cfg, setCfg] = useState(null);
  const [saved, setSaved] = useState(null);
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [resetOpen, setResetOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [lastSaved, setLastSaved] = useState(null);
  const apply = data => { if (!data || typeof data !== 'object' || Array.isArray(data) || !RULES.every(r => Object.hasOwn(data, r.toggle))) throw new Error('Unexpected rule configuration returned by the API.'); setCfg(data); setSaved(data); setErrors({}); };
  const load = async (signal) => { setLoading(true); setMsg(null); try { const data = await api('/api/config', { signal }); if (!signal?.aborted) apply(data); } catch (e) { if (!signal?.aborted) setMsg({ type: 'error', text: e.message }); } finally { if (!signal?.aborted) setLoading(false); } };
  useEffect(() => { const c = new AbortController(); load(c.signal); return () => c.abort(); }, []);
  const dirty = cfg && JSON.stringify(cfg) !== JSON.stringify(saved);
  const enabledCount = cfg ? RULES.filter(r => cfg[r.toggle]).length : 0;
  const changed = cfg && saved ? RULES.filter(r => [r.toggle, ...r.fields.map(f => f.key)].some(k => cfg[k] !== saved[k])).length : 0;
  const update = (key, value) => { setCfg(prev => ({ ...prev, [key]: value })); setErrors(prev => { const next = { ...prev }; delete next[key]; return next; }); setMsg(null); };
  const save = async () => { const invalid = validate(cfg); setErrors(invalid); if (Object.keys(invalid).length) { setMsg({ type: 'error', text: 'Correct the invalid rule values before saving. If a field is disabled, re-enable its rule to edit it or discard your changes.' }); return; } setBusy(true); setMsg(null); try { apply(await api('/api/config', { method: 'PUT', body: JSON.stringify(cfg) })); setLastSaved(new Date()); setMsg({ type: 'success', text: 'Rule configuration saved. New transactions use the persisted configuration according to the backend rule engine.' }); } catch (e) { setMsg({ type: 'error', text: e.message }); } finally { setBusy(false); } };
  const reset = async () => { setBusy(true); setMsg(null); try { apply(await api('/api/config', { method: 'DELETE' })); setResetOpen(false); setLastSaved(new Date()); setMsg({ type: 'success', text: 'Default rules restored successfully.' }); } catch (e) { setMsg({ type: 'error', text: e.message }); setResetOpen(false); } finally { setBusy(false); } };
  return <div className="space-y-6"><section className="rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-[#122a3b] via-[#101d30] to-[#101726] p-5 sm:p-7"><div className="flex flex-wrap items-start justify-between gap-4"><div><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300"><Settings2 className="size-4" /> Rule engine management</div><h1 className="mt-3 text-2xl font-semibold tracking-tight sm:text-3xl">Detection rules</h1><p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">Control detection thresholds and rule activation. Changes are saved through the configuration API without rebuilding the frontend.</p></div><div className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs text-slate-300"><Database className="size-4 text-cyan-400" /> Database-backed settings</div></div></section>
    {msg && <Notice type={msg.type}>{msg.text}</Notice>}
    {loading ? <Loading>Loading detection configuration…</Loading> : !cfg ? <div className={`${panel} flex flex-col items-center gap-4 p-8 text-center text-sm text-slate-400`}><AlertTriangle className="size-7 text-amber-300" />Configuration unavailable.<button onClick={() => load()} className={button}>Retry connection</button></div> : <>
      <div className="grid gap-3 sm:grid-cols-3">{[{ icon: ShieldCheck, label: 'Enabled rules', value: `${enabledCount} / ${RULES.length}`, note: 'Current editor configuration', color: 'text-emerald-300' }, { icon: Gauge, label: 'Disabled rules', value: RULES.length - enabledCount, note: 'Inactive in the editor', color: 'text-slate-300' }, { icon: Crosshair, label: 'Modified rules', value: changed, note: dirty ? 'Changes not yet persisted' : 'No unsaved changes', color: dirty ? 'text-amber-300' : 'text-cyan-300' }].map(({ icon: Icon, label, value, note, color }) => <div key={label} className={`${panel} p-4`}><div className="flex items-center justify-between text-xs text-slate-400">{label}<Icon className={`size-5 ${color}`} /></div><div className="mt-3 text-2xl font-semibold tabular-nums">{value}</div><p className="mt-1 text-[11px] text-slate-500">{note}</p></div>)}</div>
      <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{RULES.map((rule,index) => <RuleCard key={rule.toggle} rule={rule} index={index} config={cfg} update={update} busy={busy} errors={errors} />)}</div>
      {resetOpen && <section role="alert" className="rounded-xl border border-amber-400/30 bg-amber-400/10 p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-semibold text-amber-200">Restore all default thresholds?</h2><p className="mt-1 text-xs text-slate-400">This will replace the saved rule configuration and discard unsaved edits.</p></div><div className="flex gap-2"><button disabled={busy} onClick={() => setResetOpen(false)} className={button}>Cancel</button><button disabled={busy} onClick={reset} className="rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-slate-950 disabled:opacity-50">{busy ? 'Restoring…' : 'Restore defaults'}</button></div></div></section>}
      <section className="sticky bottom-3 z-20 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-700 bg-[#0e1728]/95 p-4 shadow-xl backdrop-blur"><div className="flex items-center gap-2"><span className={`size-2 rounded-full ${dirty ? 'bg-amber-400' : 'bg-emerald-400'}`} /><div><p className="text-sm font-medium text-slate-200">{dirty ? 'Unsaved changes' : 'Configuration synced'}</p><p className="mt-0.5 text-[11px] text-slate-500">{lastSaved ? `Last saved in this session: ${lastSaved.toLocaleTimeString('en-IN')}` : 'Changes are applied when you save'}</p></div></div><div className="flex flex-wrap gap-2"><button disabled={busy || resetOpen} onClick={() => setResetOpen(true)} className={button}><RotateCcw className="size-4" /> Reset defaults</button><button disabled={!dirty || busy || resetOpen} onClick={() => { setCfg(saved); setErrors({}); setMsg(null); }} className={button}>Discard edits</button><button disabled={!dirty || busy || resetOpen} onClick={save} className={primary}>{busy ? <Loader2 className="size-4 animate-spin" /> : dirty ? <Save className="size-4" /> : <Check className="size-4" />}{busy ? 'Saving…' : 'Save changes'}</button></div></section>
    </>}
  </div>;
}
