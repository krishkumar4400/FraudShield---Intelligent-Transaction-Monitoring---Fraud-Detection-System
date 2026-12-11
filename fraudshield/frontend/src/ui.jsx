import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export const panel = 'rounded-2xl border border-slate-800/90 bg-[#0e1728] shadow-sm';
export const button = 'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-200 transition hover:border-slate-500 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:cursor-not-allowed disabled:opacity-45';
export const primary = 'inline-flex items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-300 focus-visible:outline-2 focus-visible:outline-cyan-400 disabled:cursor-not-allowed disabled:opacity-45';
export const field = 'w-full rounded-xl border border-slate-700/80 bg-[#0a1221] px-3 py-2.5 text-sm text-slate-100 outline-none placeholder:text-slate-500 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400 disabled:opacity-50';

export async function api(path, options = {}) {
  const { expectJson = true, ...requestOptions } = options;
  const res = await fetch(path, { ...requestOptions, headers: { Accept: 'application/json', ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  if (!expectJson && res.ok) return null;
  let data;
  try { data = await res.json(); } catch { throw new Error(`Invalid API response (HTTP ${res.status})`); }
  if (!res.ok) throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (HTTP ${res.status})`);
  return data;
}
export const number = (v) => Number.isFinite(Number(v)) && v !== null && v !== '' ? new Intl.NumberFormat('en-IN').format(Number(v)) : '—';
export const money = (v) => Number.isFinite(Number(v)) && v !== null && v !== '' ? new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(v)) : '—';
export const risk = {
  CRITICAL: { label: 'Critical', hex: '#fb7185', badge: 'border-rose-400/25 bg-rose-400/10 text-rose-300', dot: 'bg-rose-400', icon: 'bg-rose-400/10 text-rose-300', bar: 'bg-rose-400' },
  HIGH: { label: 'High', hex: '#fb923c', badge: 'border-orange-400/25 bg-orange-400/10 text-orange-300', dot: 'bg-orange-400', icon: 'bg-orange-400/10 text-orange-300', bar: 'bg-orange-400' },
  MEDIUM: { label: 'Medium', hex: '#fbbf24', badge: 'border-amber-400/25 bg-amber-400/10 text-amber-300', dot: 'bg-amber-400', icon: 'bg-amber-400/10 text-amber-300', bar: 'bg-amber-400' },
  LOW: { label: 'Low', hex: '#34d399', badge: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300', dot: 'bg-emerald-400', icon: 'bg-emerald-400/10 text-emerald-300', bar: 'bg-emerald-400' },
  UNKNOWN: { label: 'Unknown', hex: '#64748b', badge: 'border-slate-600 bg-slate-800 text-slate-300', dot: 'bg-slate-500', icon: 'bg-slate-800 text-slate-300', bar: 'bg-slate-500' },
};
export const levelOf = (a) => { const level = String(a?.riskLevel || '').toUpperCase(); return Object.hasOwn(risk, level) ? level : 'UNKNOWN'; };
export const reasonsOf = (a) => Array.isArray(a?.reasons) ? a.reasons.map(String) : [];
export function RiskBadge({ level }) {
  const r = risk[level] || risk.UNKNOWN;
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1 text-[11px] font-semibold ${r.badge}`}><span className={`size-1.5 rounded-full ${r.dot}`} />{r.label}</span>;
}
export function Notice({ type = 'error', children }) {
  const ok = type === 'success'; const Icon = ok ? CheckCircle2 : AlertCircle;
  return <div role={ok ? 'status' : 'alert'} className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-sm ${ok ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-200' : 'border-rose-500/25 bg-rose-500/10 text-rose-200'}`}><Icon className="mt-0.5 size-4 shrink-0" /> <div>{children}</div></div>;
}
export function Loading({ children = 'Loading…' }) { return <div role="status" className={`${panel} flex min-h-40 items-center justify-center gap-3 p-6 text-sm text-slate-400`}><Loader2 className="size-5 animate-spin text-cyan-400" />{children}</div>; }
