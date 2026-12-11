import { useState } from 'react';
import { Activity, ChevronRight, Database, LayoutDashboard, Menu, Settings2, ShieldCheck, X } from 'lucide-react';
import Dashboard from './Dashboard.jsx';
import AdminConfig from './AdminConfig.jsx';

const nav = [
  { id: 'dashboard', label: 'Analyst dashboard', description: 'Monitor & investigate', icon: LayoutDashboard },
  { id: 'admin', label: 'Detection rules', description: 'Configure the rule engine', icon: Settings2 },
];

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [mobileOpen, setMobileOpen] = useState(false);
  const select = (id) => { setPage(id); setMobileOpen(false); };
  return (
    <div className="min-h-screen bg-[#080f1c] text-slate-100 selection:bg-cyan-400/30 selection:text-white">
      {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/60 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-slate-800 bg-[#0b1322] px-4 py-6 transition-transform lg:translate-x-0 ${mobileOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex items-center gap-3 px-2">
          <div className="grid size-11 shrink-0 place-items-center rounded-2xl border border-cyan-400/30 bg-cyan-400/10 text-cyan-300"><ShieldCheck className="size-6" /></div>
          <div><div className="text-lg font-bold tracking-tight">Fraud<span className="text-cyan-400">Shield</span></div><div className="text-[10px] font-medium uppercase tracking-[0.2em] text-slate-500">Risk intelligence</div></div>
          <button onClick={() => setMobileOpen(false)} aria-label="Close menu" className="ml-auto text-slate-400 lg:hidden"><X className="size-5" /></button>
        </div>
        <p className="mb-3 mt-12 px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">Workspace</p>
        <nav aria-label="Main navigation" className="space-y-2">
          {nav.map(({ id, label, description, icon: Icon }) => <button key={id} aria-current={page === id ? 'page' : undefined} onClick={() => select(id)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left transition ${page === id ? 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300' : 'border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'}`}><Icon className="size-5 shrink-0" /><div className="min-w-0 flex-1"><div className="text-sm font-semibold">{label}</div><div className="mt-0.5 text-[11px] text-slate-500">{description}</div></div>{page === id && <ChevronRight className="size-4" />}</button>)}
        </nav>
        <div className="mt-auto space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-3.5"><div className="flex items-center gap-2 text-xs font-semibold text-slate-300"><Activity className="size-4 text-cyan-400" /> Detection engine</div><p className="mt-2 text-xs leading-relaxed text-slate-500">Six configurable rules evaluate transaction risk. Analyst decisions remain human-controlled.</p></div>
          <div className="flex items-center gap-3 border-t border-slate-800 px-1 pt-4"><div className="grid size-9 place-items-center rounded-xl bg-slate-800 text-slate-300"><Database className="size-4" /></div><div><div className="text-xs font-semibold text-slate-300">Demo workspace</div><div className="text-[11px] text-slate-500">Synthetic transactions</div></div></div>
        </div>
      </aside>
      <div className="min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 flex min-h-16 items-center justify-between gap-3 border-b border-slate-800 bg-[#080f1c]/95 px-4 backdrop-blur md:px-8">
          <div className="flex min-w-0 items-center gap-3"><button aria-label="Open navigation" onClick={() => setMobileOpen(true)} className="text-slate-300 lg:hidden"><Menu className="size-5" /></button><div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm"><span className="hidden text-slate-500 sm:inline">Workspace</span><ChevronRight className="hidden size-4 text-slate-600 sm:block" /><span className="truncate font-medium text-slate-200">{nav.find(n => n.id === page).label}</span></div></div>
          <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-medium text-slate-400 sm:text-xs"><span className="size-1.5 rounded-full bg-cyan-400" /> Simulation environment</span>
        </header>
        <main className="mx-auto max-w-[1600px] px-4 py-6 md:px-8 md:py-8">
          {page === 'dashboard' ? <Dashboard /> : <AdminConfig />}
          <footer className="mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 py-5 text-xs text-slate-500"><span>FraudShield · Transaction risk monitoring</span><span>Educational demonstration · Synthetic data only</span></footer>
        </main>
      </div>
    </div>
  );
}
