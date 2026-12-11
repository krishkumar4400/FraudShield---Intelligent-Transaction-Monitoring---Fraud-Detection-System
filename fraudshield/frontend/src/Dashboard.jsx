import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Activity, AlertTriangle, ArrowDownWideNarrow, ArrowLeft, ArrowRight, ArrowUpRight, Check, CircleAlert, Clock3, Crosshair, Eye, Fingerprint, ListFilter, MapPin, Pause, Play, RefreshCw, Search, ShieldAlert, ShieldCheck, Wallet, X } from 'lucide-react';
import { api, button, field, Loading, money, Notice, number, panel, reasonsOf, risk, RiskBadge, levelOf } from './ui.jsx';

const LEVELS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
const PAGE_SIZE = 8;
const rank = { CRITICAL: 4, HIGH: 3, MEDIUM: 2, LOW: 1, UNKNOWN: 0 };
const getCount = (v) => Math.max(0, Number(v) || 0);
const scoreOf = (a) => a?.score == null || a.score === '' ? -Infinity : Number(a.score) || 0;
const formatTime = (date) => date ? date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : 'Not synced';
const dateLabel = (value) => { if (!value) return null; const d = new Date(value); return Number.isNaN(d.getTime()) ? null : d.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }); };

function Metric({ label, value, note, icon: Icon, tone = 'cyan' }) {
  const colors = { cyan: 'bg-cyan-400/10 text-cyan-300', violet: 'bg-violet-400/10 text-violet-300', rose: 'bg-rose-400/10 text-rose-300', orange: 'bg-orange-400/10 text-orange-300', amber: 'bg-amber-400/10 text-amber-300' };
  return <section className={`${panel} min-w-0 p-4 sm:p-5`}><div className="flex items-center justify-between gap-2"><p className="text-xs font-medium text-slate-400">{label}</p><div className={`grid size-9 shrink-0 place-items-center rounded-xl ${colors[tone]}`}><Icon className="size-[18px]" /></div></div><div className="mt-3 text-3xl font-semibold tracking-tight tabular-nums text-white">{number(value)}</div><p className="mt-2 text-[11px] text-slate-500">{note}</p></section>;
}

function RiskDistribution({ stats }) {
  const levels = LEVELS.map(level => ({ level, count: getCount(stats.byLevel?.[level]), ...risk[level] }));
  const other = Object.entries(stats.byLevel || {}).filter(([key]) => !LEVELS.includes(key)).reduce((s, [, v]) => s + getCount(v), 0);
  if (other) levels.push({ level: 'UNKNOWN', count: other, ...risk.UNKNOWN, label: 'Other' });
  const total = levels.reduce((s, x) => s + x.count, 0);
  const radius = 47, circumference = 2 * Math.PI * radius;
  let offset = 0;
  const segments = levels.map(x => { const length = total ? x.count / total * circumference : 0; const start = offset; offset += length; return { ...x, length, start }; });
  return <section className={`${panel} p-5`}><div className="flex items-center justify-between gap-2"><div><h2 className="font-semibold text-slate-100">Risk distribution</h2><p className="mt-1 text-xs text-slate-500">Classification counts from the API</p></div><div className="rounded-lg border border-slate-800 p-2 text-slate-400"><Activity className="size-4" /></div></div><div className="mt-5 flex flex-wrap items-center gap-x-7 gap-y-4"><div className="relative mx-auto size-40 shrink-0 sm:mx-0"><svg viewBox="0 0 120 120" className="size-full" role="img" aria-label={`Risk distribution: ${levels.map(x => `${x.label} ${x.count}`).join(', ')}`}><circle cx="60" cy="60" r={radius} stroke="#243247" strokeWidth="11" fill="none" />{segments.filter(x => x.length > 0).map(x => <circle key={x.level} cx="60" cy="60" r={radius} fill="none" stroke={x.hex} strokeWidth="11" strokeDasharray={`${x.length} ${circumference - x.length}`} strokeDashoffset={-x.start} transform="rotate(-90 60 60)" />)}</svg><div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-semibold tabular-nums">{number(total)}</span><span className="text-[10px] uppercase tracking-wider text-slate-500">Classified</span></div></div><div className="min-w-[145px] flex-1 space-y-3">{levels.map(x => <div key={x.level} className="flex items-center gap-2 text-xs"><span className={`size-2 rounded-full ${x.dot}`} /><span className="flex-1 text-slate-400">{x.label}</span><span className="font-semibold tabular-nums text-slate-200">{number(x.count)}</span><span className="w-10 text-right tabular-nums text-slate-500">{total ? Math.round(x.count / total * 100) : 0}%</span></div>)}</div></div></section>;
}

function QueueInsights({ alerts }) {
  const counts = new Map();
  for (const a of alerts) for (const r of new Set(reasonsOf(a))) counts.set(r, (counts.get(r) || 0) + 1);
  const top = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 4);
  const max = Math.max(1, ...top.map(x => x[1]));
  return <section className={`${panel} p-5`}><div className="flex items-center justify-between"><div><h2 className="font-semibold">Detection signals</h2><p className="mt-1 text-xs text-slate-500">Most frequent exact reasons in loaded alerts</p></div><Crosshair className="size-5 text-slate-500" /></div><div className="mt-5 space-y-4">{top.length ? top.map(([reason, count]) => <div key={reason}><div className="mb-2 flex items-center justify-between gap-3 text-xs"><span title={reason} className="truncate text-slate-300">{reason}</span><span className="shrink-0 font-mono text-slate-400">{count}</span></div><div className="h-1.5 overflow-hidden rounded-full bg-slate-800"><div className="h-full rounded-full bg-cyan-400/75" style={{ width: `${count / max * 100}%` }} /></div></div>) : <div className="flex min-h-32 flex-col items-center justify-center gap-2 text-center text-sm text-slate-500"><Crosshair className="size-7 text-slate-600" />No detection reasons in the current queue.</div>}</div></section>;
}

function Investigation({ alert, busy, onDecide, onClose }) {
  const [confirm, setConfirm] = useState(null);
  const level = levelOf(alert);
  const style = risk[level];
  const date = dateLabel(alert.timestamp || alert.createdAt);
  const resolved = ['FRAUD', 'SAFE', 'CONFIRMED_FRAUD', 'MARKED_SAFE', 'RESOLVED', 'CLOSED'].includes(String(alert.status || '').toUpperCase());
  return <aside aria-label="Investigation details" className={`${panel} min-w-0 self-start overflow-hidden xl:sticky xl:top-20`}><div className="flex items-center justify-between border-b border-slate-800 px-5 py-4"><div className="flex items-center gap-2"><Eye className="size-4 text-cyan-400" /><h3 className="text-sm font-semibold">Investigation</h3></div><button className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white" onClick={onClose} aria-label="Close investigation"><X className="size-4" /></button></div><div className="space-y-5 p-5"><div className="flex items-start gap-3"><div className={`grid size-11 shrink-0 place-items-center rounded-xl ${style.icon}`}><Fingerprint className="size-6" /></div><div className="min-w-0 flex-1"><div className="text-[10px] font-medium uppercase tracking-widest text-slate-500">Customer</div><div className="truncate text-lg font-semibold text-white" title={String(alert.customerId ?? '')}>{alert.customerId ?? 'Unknown'}</div><div className="mt-1.5"><RiskBadge level={level} /></div></div></div><div className="rounded-xl border border-slate-800 bg-[#0a1221] p-4"><div className="text-xs text-slate-400">Transaction amount</div><div className="mt-1 break-words text-2xl font-semibold tabular-nums text-white">{money(alert.amount)}</div><div className="mt-4 flex items-end justify-between"><span className="text-xs text-slate-400">Rule engine score</span><span className="text-xl font-bold tabular-nums" style={{ color: style.hex }}>{number(alert.score)}</span></div><p className="mt-1 text-[10px] text-slate-500">Raw score returned by the backend</p></div><dl className="space-y-3 text-xs"><div className="flex items-center justify-between gap-2"><dt className="flex items-center gap-2 text-slate-500"><MapPin className="size-3.5" /> Location</dt><dd className="text-right text-slate-200">{alert.city || '—'}</dd></div><div className="flex items-center justify-between gap-2"><dt className="text-slate-500">Status</dt><dd className="break-all text-right font-medium text-slate-300">{alert.status || '—'}</dd></div>{alert.beneficiary != null && <div className="flex justify-between gap-2"><dt className="text-slate-500">Beneficiary</dt><dd className="break-all text-right text-slate-300">{String(alert.beneficiary)}</dd></div>}{date && <div className="flex justify-between gap-2"><dt className="text-slate-500">Timestamp (IST)</dt><dd className="text-right text-slate-300">{date}</dd></div>}<div className="flex justify-between gap-2"><dt className="shrink-0 text-slate-500">Alert ID</dt><dd className="break-all text-right font-mono text-[10px] text-slate-400">{alert._id || '—'}</dd></div></dl><div className="border-t border-slate-800 pt-4"><h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400"><ShieldAlert className="size-4" /> Triggered reasons ({reasonsOf(alert).length})</h4><div className="mt-3 space-y-2">{reasonsOf(alert).length ? reasonsOf(alert).map((reason, i) => <div key={`${i}-${reason}`} className="flex gap-2 rounded-lg border border-slate-800 bg-slate-900/70 p-3 text-xs leading-relaxed text-slate-300"><CircleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-400" />{reason}</div>) : <p className="text-xs text-slate-500">No reason details returned.</p>}</div></div>{!resolved && <div className="space-y-2 border-t border-slate-800 pt-4"><h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">Analyst decision</h4>{confirm ? <div className="rounded-xl border border-slate-700 bg-slate-900 p-3"><p className="text-sm text-slate-200">{confirm === 'FRAUD' ? 'Confirm this alert as fraud?' : 'Mark this alert as safe?'}</p><div className="mt-3 flex gap-2"><button disabled={busy} onClick={async () => { const ok = await onDecide(alert._id, confirm); if (ok) setConfirm(null); }} className={`${button} flex-1 !border-cyan-500/40 !text-cyan-300`}>{busy ? 'Saving…' : 'Confirm'}</button><button disabled={busy} onClick={() => setConfirm(null)} className={`${button} flex-1`}>Cancel</button></div></div> : <><button disabled={busy || !alert._id} onClick={() => setConfirm('FRAUD')} className="flex w-full items-center justify-center gap-2 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2.5 text-sm font-semibold text-rose-300 hover:bg-rose-500/25 disabled:opacity-50"><ShieldAlert className="size-4" /> Confirm fraud</button><button disabled={busy || !alert._id} onClick={() => setConfirm('SAFE')} className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"><ShieldCheck className="size-4" /> Mark safe</button></>}</div>}</div></aside>;
}

export default function Dashboard() {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState(null);
  const [live, setLive] = useState(true);
  const [lastSync, setLastSync] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(null);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState('ALL');
  const [sort, setSort] = useState('risk');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const request = useRef(0);
  const controller = useRef(null);
  const inFlight = useRef(false);
  const detailRef = useRef(null);

  const load = useCallback(async (force = false) => {
    if (inFlight.current && !force) return;
    controller.current?.abort();
    const current = new AbortController(); controller.current = current;
    const id = ++request.current; inFlight.current = true; setRefreshing(true);
    const timeout = setTimeout(() => current.abort(), 12000);
    try {
      const [a, s] = await Promise.all([api('/api/alerts', { signal: current.signal }), api('/api/stats', { signal: current.signal })]);
      if (!Array.isArray(a) || !s || typeof s !== 'object' || Array.isArray(s)) throw new Error('Unexpected data returned by the API.');
      if (id !== request.current) return;
      setAlerts(a); setStats(s); setLastSync(new Date()); setError('');
    } catch (e) { if (id === request.current) setError(e.name === 'AbortError' ? 'API request timed out. Retry to reconnect.' : e.message); }
    finally { clearTimeout(timeout); if (id === request.current) { inFlight.current = false; setRefreshing(false); } }
  }, []);

  useEffect(() => { load(true); return () => { request.current++; controller.current?.abort(); inFlight.current = false; }; }, [load]);
  useEffect(() => { if (!live) return; const timer = setInterval(() => load(), 3000); return () => clearInterval(timer); }, [live, load]);
  const decide = async (id, decision) => {
    if (busy) return false;
    setBusy(id); setNotice(null);
    try { await api(`/api/alerts/${encodeURIComponent(id)}/decision`, { method: 'POST', body: JSON.stringify({ decision }), expectJson: false }); setNotice({ type: 'success', text: `Analyst decision saved: ${decision === 'FRAUD' ? 'confirmed fraud' : 'marked safe'}.` }); await load(true); return true; }
    catch (e) { setNotice({ type: 'error', text: e.message }); return false; }
    finally { setBusy(null); }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return alerts.filter(a => (level === 'ALL' || levelOf(a) === level) && (!q || [a.customerId, a.city, a._id, a.status, a.amount, a.riskLevel, ...reasonsOf(a)].some(v => String(v ?? '').toLowerCase().includes(q))))
      .sort((a, b) => sort === 'amount' ? (Number(b.amount) || 0) - (Number(a.amount) || 0) : sort === 'score' ? scoreOf(b) - scoreOf(a) : (rank[levelOf(b)] - rank[levelOf(a)]) || (scoreOf(b) - scoreOf(a)));
  }, [alerts, level, query, sort]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const active = alerts.find(a => a._id === selected);
  const openAlert = (a) => { setSelected(a._id); setNotice(null); if (window.innerWidth < 1280) setTimeout(() => detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50); };
  const urgent = alerts.filter(a => ['CRITICAL', 'HIGH'].includes(levelOf(a))).length;
  const status = error ? 'Connection issue' : !lastSync ? 'Connecting' : !live ? 'Polling paused' : 'Live monitoring';
  return <div className="space-y-6">
    <section className="relative overflow-hidden rounded-2xl border border-cyan-400/15 bg-gradient-to-br from-[#122a3b] via-[#101d30] to-[#101726] p-5 sm:p-7"><div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full border border-cyan-400/10 bg-cyan-400/5" /><div className="relative flex flex-wrap items-start justify-between gap-5"><div><div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-cyan-300"><ShieldCheck className="size-4" /> Fraud operations center</div><h1 className="mt-3 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Transaction monitoring</h1><p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-400">Monitor risk, investigate suspicious transactions and make informed analyst decisions in one workspace.</p></div><div className="space-y-3"><div role="status" className="flex items-center gap-2 text-xs font-medium text-slate-300"><span className={`size-2 rounded-full ${error ? 'bg-rose-400' : lastSync && live ? 'animate-pulse bg-emerald-400' : 'bg-amber-400'}`} />{status}</div><div className="flex flex-wrap gap-2"><button onClick={() => { setLive(v => !v); if (!live) load(true); }} className={button}>{live ? <Pause className="size-4" /> : <Play className="size-4" />}{live ? 'Pause' : 'Resume'}</button><button onClick={() => load(true)} disabled={refreshing} className={button}><RefreshCw className={`size-4 ${refreshing ? 'animate-spin' : ''}`} /> Refresh</button></div><div className="text-[11px] text-slate-500">Last sync: {formatTime(lastSync)} · {live ? '3s polling' : 'Manual refresh'}</div></div></div></section>
    {error && <Notice>{error}{lastSync ? ' — Showing the last successful snapshot.' : ''}</Notice>}
    {notice && <Notice type={notice.type}>{notice.text}</Notice>}
    {!stats ? (!error ? <Loading>Connecting to FraudShield API…</Loading> : <div className={`${panel} p-6 text-center text-sm text-slate-400`}>No data loaded. Use Refresh to retry.</div>) : <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-5"><Metric label="Total transactions" value={stats.total} note="All transactions reported" icon={Wallet} /><Metric label="Pending review" value={stats.pending} note="Awaiting analyst action" icon={Clock3} tone="violet" /><Metric label="Critical risk" value={stats.byLevel?.CRITICAL ?? 0} note="Highest severity" icon={ShieldAlert} tone="rose" /><Metric label="High risk" value={stats.byLevel?.HIGH ?? 0} note="Elevated severity" icon={AlertTriangle} tone="orange" /><Metric label="Medium risk" value={stats.byLevel?.MEDIUM ?? 0} note="Moderate severity" icon={Activity} tone="amber" /></div>
      <div className="grid gap-4 lg:grid-cols-2"><RiskDistribution stats={stats} /><QueueInsights alerts={alerts} /></div>
      <div className={`grid items-start gap-4 ${active ? 'xl:grid-cols-[minmax(0,1fr)_330px]' : ''}`}>
        <section className={`${panel} min-w-0 overflow-hidden`}><div className="flex flex-wrap items-start justify-between gap-3 p-5"><div><div className="flex items-center gap-2"><h2 className="text-lg font-semibold">Review queue</h2><span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs tabular-nums text-slate-300">{alerts.length}</span></div><p className="mt-1 text-xs text-slate-500">Select an alert to inspect its evidence and submit a decision.</p></div>{urgent > 0 && <span className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/20 bg-rose-400/10 px-2.5 py-1.5 text-xs font-medium text-rose-300"><AlertTriangle className="size-3.5" /> {urgent} high / critical</span>}</div><div className="flex flex-wrap items-center gap-2 border-y border-slate-800 bg-slate-950/15 px-5 py-3"><div className="relative min-w-[180px] flex-1"><Search className="pointer-events-none absolute left-3 top-3 size-4 text-slate-500" /><input aria-label="Search alerts" placeholder="Search customer, city, reason…" value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} className={`${field} !pl-9`} /></div><div className="relative"><ListFilter className="pointer-events-none absolute left-3 top-3 size-4 text-slate-500" /><select aria-label="Filter by risk" value={level} onChange={e => { setLevel(e.target.value); setPage(1); }} className={`${field} !w-auto !pl-9`}><option value="ALL">All risks</option>{[...LEVELS, 'UNKNOWN'].map(l => <option key={l} value={l}>{risk[l].label}</option>)}</select></div><div className="relative"><ArrowDownWideNarrow className="pointer-events-none absolute left-3 top-3 size-4 text-slate-500" /><select aria-label="Sort alerts" value={sort} onChange={e => { setSort(e.target.value); setPage(1); }} className={`${field} !w-auto !pl-9`}><option value="risk">Risk priority</option><option value="score">Highest score</option><option value="amount">Highest amount</option></select></div></div>
          {rows.length ? <div className="overflow-x-auto"><table className="w-full min-w-[590px] text-left text-sm"><thead className="border-b border-slate-800 bg-slate-950/20 text-[10px] font-semibold uppercase tracking-wider text-slate-500"><tr>{['Risk', 'Customer / location', 'Amount', 'Score', 'Status', ''].map((h,i) => <th key={i} scope="col" className="px-4 py-3.5 first:pl-5">{h || 'Details'}</th>)}</tr></thead><tbody className="divide-y divide-slate-800/70">{rows.map(a => <tr key={a._id} className={`transition hover:bg-slate-800/40 ${selected === a._id ? 'bg-cyan-400/5' : ''}`}><td className="px-4 py-4 pl-5"><RiskBadge level={levelOf(a)} /></td><td className="px-4 py-4"><div className="font-medium text-slate-200">{a.customerId ?? '—'}</div><div className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin className="size-3" />{a.city || '—'}</div></td><td className="whitespace-nowrap px-4 py-4 font-medium tabular-nums text-slate-200">{money(a.amount)}</td><td className="px-4 py-4 font-mono font-semibold" style={{ color: risk[levelOf(a)].hex }}>{number(a.score)}</td><td className="px-4 py-4"><span className="whitespace-nowrap text-xs text-slate-400">{a.status || '—'}</span></td><td className="px-4 py-4"><button onClick={() => openAlert(a)} aria-label={`Investigate ${a.customerId || 'alert'}`} aria-pressed={selected === a._id} className={`rounded-lg border px-2.5 py-2 text-xs font-medium ${selected === a._id ? 'border-cyan-400/30 bg-cyan-400/10 text-cyan-300' : 'border-slate-700 text-slate-400 hover:text-white'}`}><ArrowUpRight className="size-4" /></button></td></tr>)}</tbody></table></div> : <div className="flex min-h-52 flex-col items-center justify-center gap-3 p-8 text-center"><div className="grid size-12 place-items-center rounded-xl bg-slate-800 text-cyan-300">{alerts.length ? <Search className="size-6" /> : <Check className="size-6" />}</div><p className="font-semibold">{alerts.length ? 'No matching alerts' : 'Review queue is clear'}</p><p className="text-sm text-slate-500">{alerts.length ? 'Adjust your filters to find other alerts.' : 'New alerts will appear here after they are returned by the API.'}</p></div>}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-5 py-4"><span className="text-xs text-slate-500">{filtered.length ? `${(currentPage - 1) * PAGE_SIZE + 1}–${Math.min(currentPage * PAGE_SIZE, filtered.length)} of ${filtered.length}` : '0 alerts'} · Loaded results</span><div className="flex items-center gap-2"><button aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)} className={`${button} !p-2`}><ArrowLeft className="size-4" /></button><span className="px-1 text-xs text-slate-400">{currentPage} / {totalPages}</span><button aria-label="Next page" disabled={currentPage >= totalPages} onClick={() => setPage(currentPage + 1)} className={`${button} !p-2`}><ArrowRight className="size-4" /></button></div></div>
        </section>
        {active && <div ref={detailRef} className="min-w-0 scroll-mt-20 xl:sticky xl:top-20"><Investigation key={active._id} alert={active} busy={Boolean(busy)} onDecide={decide} onClose={() => setSelected(null)} /></div>}
      </div>
    </>}
  </div>;
}
