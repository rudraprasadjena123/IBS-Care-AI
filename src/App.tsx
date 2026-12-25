import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, NavLink, useLocation } from 'react-router-dom';
import axios from 'axios';
import { Patterns } from './Patterns';
import { DeleteAccount } from './DeleteAccount';
import { TitleField } from './TitleField';
import { AuthGate, csrf, type User } from './Auth';
import { Activity, ArrowDownToLine, ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, CircleHelp, Clock3, Droplets, FileText, Heart, HeartPulse, LayoutDashboard, Leaf, Menu, MessageCircle, Moon, Plus, Settings, ShieldCheck, Sparkles, Sprout, Sun, Trash2, Utensils, Waves, X } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

type Entry = { id: string; kind: string; title: string; severity: number; notes: string; occurredAt: string };
type Preferences = { name: string; country: string; timezone: string; units: string };
const serverMode = import.meta.env.VITE_DATA_MODE === 'server';
const navigation = [
  { label: 'Overview', path: '/', icon: LayoutDashboard },
  { label: 'Symptom tracker', path: '/symptoms', icon: Activity },
  { label: 'Food diary', path: '/food', icon: Utensils },
  { label: 'Lifestyle', path: '/lifestyle', icon: Leaf },
  { label: 'Bowel movements', path: '/bowel', icon: Waves },
  { label: 'Health analytics', path: '/analytics', icon: HeartPulse },
  { label: 'AI assistant', path: '/assistant', icon: Sparkles },
  { label: 'Reports', path: '/reports', icon: FileText },
  { label: 'Learning library', path: '/library', icon: BookOpen },
];
const kindLabels: Record<string, string> = { symptom: 'Symptom', food: 'Food', lifestyle: 'Lifestyle', bowel: 'Bowel movement' };
const articles = [
  { category: 'UNDERSTANDING IBS', title: 'Your gut and brain are always talking', description: 'Understand the gut–brain connection and why stress can affect digestive comfort.', icon: HeartPulse, color: 'bg-[#e7f2ed]', body: 'Your brain and digestive system communicate through nerves, hormones, and immune signals. Stress can influence how you experience digestive sensations. IBS is a real disorder of gut–brain interaction, not an imagined condition. Relaxation routines may help some people alongside their clinician’s care plan.' },
  { category: 'FOOD & NUTRITION', title: 'A gentler approach to your food diary', description: 'Look for patterns, not perfect meals. A practical guide to getting started.', icon: Utensils, color: 'bg-[#fff1dd]', body: 'Record what you eat, approximate portions, timing, and how you feel. A symptom following a food does not establish causation: sleep, stress, portions, and other meals can play a role. Avoid restrictive diets based on a few entries. Discuss persistent concerns with a registered dietitian or clinician.' },
  { category: 'EVERYDAY WELLBEING', title: 'Small habits, a little more balance', description: 'Explore how sleep, movement, and a steady routine can support your wellbeing.', icon: Sprout, color: 'bg-[#ecedf9]', body: 'Consistent sleep, enjoyable movement, and regular meals can support general wellbeing. Make changes gradually and choose activities suited to your circumstances. These habits are not a cure or a replacement for prescribed treatment.' },
];
function load<T,>(key: string, fallback: T): T {
  try { const value = localStorage.getItem(key); return value ? JSON.parse(value) : fallback; } catch { return fallback; }
}
function seedEntries(): Entry[] {
  const now = Date.now();
  return [
    ['symptom', 'Abdominal discomfort', 4, 'Mild discomfort after lunch', 0.03],
    ['food', 'Oatmeal & blueberries', 0, 'Breakfast · Medium portion', 0.08],
    ['lifestyle', 'A restful night', 7.5, '7.5 hours of sleep', 0.12],
    ['bowel', 'Bowel movement', 4, 'Bristol type 4 · Comfortable', 0.15],
    ['symptom', 'Bloating', 3, 'Settled after a gentle walk', 1],
    ['symptom', 'Abdominal discomfort', 5, 'Afternoon', 2],
    ['symptom', 'Bloating', 2, 'Evening', 3],
    ['symptom', 'Abdominal discomfort', 4, '', 4],
    ['symptom', 'Bloating', 6, '', 5],
    ['symptom', 'Abdominal discomfort', 3, '', 6],
  ].map(([kind, title, severity, notes, days], i) => ({ id: `sample-${i}`, kind: String(kind), title: String(title), severity: Number(severity), notes: String(notes), occurredAt: new Date(now - Number(days) * 86400000).toISOString() }));
}
function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`rounded-2xl border border-[#e6ebe8] bg-white p-5 lg:p-6 ${className}`}>{children}</section>;
}
const button = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2';
const input = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-teal-700';

function EntryDialog({ close, save, initialKind, entry }: { close: () => void; save: (entry: Entry) => Promise<void>; initialKind: string; entry?: Entry }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [kind, setKind] = useState(initialKind);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.showModal();
    return () => { previous?.focus(); };
  }, []);
  return <dialog ref={ref} onCancel={close} aria-modal="true" aria-labelledby="entry-heading" className="m-auto w-[calc(100%-2rem)] max-w-lg rounded-2xl bg-white p-6 text-[#243c39] shadow-xl backdrop:bg-slate-950/40">
    <div className="mb-5 flex items-center justify-between"><h2 id="entry-heading" className="text-xl font-semibold">{entry ? 'Edit entry' : 'A moment for your health'}</h2><button onClick={close} className={button} aria-label="Close entry form"><X className="h-5 w-5" /></button></div>
    <p className="mb-5 text-sm text-slate-600">Small check-ins help build a clearer picture. Use synthetic data only.</p>
    <form className="space-y-4" onSubmit={async event => {
      event.preventDefault(); const data = new FormData(event.currentTarget); setBusy(true); setError('');
      try { await save({ id: entry?.id ?? crypto.randomUUID(), kind, title: String(data.get('title')), severity: Number(data.get('severity')), notes: String(data.get('notes')), occurredAt: new Date(String(data.get('date'))).toISOString() }); close(); }
      catch { setError('Could not save your entry. Please try again.'); } finally { setBusy(false); }
    }}>
      <label className="block text-sm font-medium">Entry type<select value={kind} onChange={e => setKind(e.target.value)} className={`${input} mt-2`}>{Object.entries(kindLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      <label className="block text-sm font-medium">What would you like to record?<TitleField kind={kind} initial={entry?.title} className={`${input} mt-2`} /></label>
      <div className="grid grid-cols-2 gap-4">
        <label className="block text-sm font-medium">{kind === 'symptom' ? 'Severity (0–10)' : kind === 'bowel' ? 'Bristol type (1–7)' : kind === 'lifestyle' ? 'Sleep (hours)' : 'Rating (optional)'}<input name="severity" type="number" min={kind === 'bowel' ? 1 : 0} max={kind === 'bowel' ? 7 : kind === 'lifestyle' ? 24 : 10} step={kind === 'lifestyle' ? 0.5 : 1} defaultValue={entry?.severity ?? (kind === 'bowel' ? 4 : 3)} required className={`${input} mt-2`} /></label>
        <label className="block text-sm font-medium">Date & time<input name="date" type="datetime-local" required defaultValue={new Date((entry ? Date.parse(entry.occurredAt) : Date.now()) - new Date(entry?.occurredAt ?? Date.now()).getTimezoneOffset() * 60000).toISOString().slice(0, 16)} className={`${input} mt-2`} /></label>
      </div>
      <label className="block text-sm font-medium">Notes <span className="font-normal text-slate-600">(optional)</span><textarea name="notes" defaultValue={entry?.notes} maxLength={1000} rows={3} placeholder="Anything else you noticed…" className={`${input} mt-2 py-3`} /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className={`${button} w-full bg-[#2d545e] text-white hover:bg-[#24454d] disabled:opacity-60`}>{busy ? 'Saving…' : 'Save entry'}<Check className="h-4 w-4" /></button>
    </form>
  </dialog>;
}

function Application({ user, logout }: { user?: User; logout?: () => Promise<void> }) {
  const location = useLocation();
  const page = location.pathname;
  const [entries, setEntries] = useState<Entry[]>(() => serverMode ? [] : load('ibs-demo-entries-v1', seedEntries()));
  const [preferences, setPreferences] = useState<Preferences>(() => load('ibs-preferences-v1', { name: 'Alex', country: 'United Kingdom', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, units: 'Metric' }));
  const displayName = user?.displayName ?? preferences.name;
  const [menuOpen, setMenuOpen] = useState(false);
  const [entryKind, setEntryKind] = useState<string | null>(null);
  const [range, setRange] = useState(7);
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('all');
  const [article, setArticle] = useState<number | null>(null);
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<{ role: string; text: string }[]>([{ role: 'assistant', text: 'Hello, I’m your educational companion. Ask about IBS, keeping a food diary, or preparing for a doctor visit. This preview uses reviewed, rule-based answers—not a live AI model.' }]);
  useEffect(() => {
    if (serverMode) axios.get<Entry[]>('/api/v1/diary').then(r => setEntries(r.data)).catch(() => setNotice('Could not load your diary. Refresh the page to try again.'));
  }, []);
  useEffect(() => { setMenuOpen(false); setFilter('all'); }, [page]);
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(timer); } }, [notice]);
  function persist(next: Entry[]) {
    setEntries(next);
    if (!serverMode) { try { localStorage.setItem('ibs-demo-entries-v1', JSON.stringify(next)); } catch { setNotice('Browser storage is unavailable. Entries will only last for this session.'); } }
  }
  const [editing, setEditing] = useState<Entry | null>(null);
  async function saveEntry(entry: Entry) {
    if (entries.some(e => e.id === entry.id)) {
      const { id, ...body } = entry;
      const saved = serverMode ? (await axios.put<Entry>(`/api/v1/diary/${id}`, body, await csrf())).data : entry;
      persist(entries.map(e => e.id === id ? saved : e));
      setNotice('Entry updated.');
      return;
    }
    if (serverMode) { const { id: _localId, ...body } = entry; const { data } = await axios.post<Entry>('/api/v1/diary', body, await csrf()); persist([data, ...entries]); }
    else persist([entry, ...entries]);
    setNotice(serverMode ? 'Entry saved to your diary.' : 'Entry saved on this browser only.');
  }
  async function removeEntry(id: string) {
    try { if (serverMode) await axios.delete(`/api/v1/diary/${id}`, await csrf()); persist(entries.filter(e => e.id !== id)); setNotice('Entry removed.'); }
    catch { setNotice('Could not delete this entry. Please try again.'); }
  }
  const recent = entries.filter(e => new Date(e.occurredAt).getTime() >= Date.now() - range * 86400000).sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  const symptoms = recent.filter(e => e.kind === 'symptom');
  const average = symptoms.length ? (symptoms.reduce((s, e) => s + e.severity, 0) / symptoms.length).toFixed(1) : '—';
  const sleep = recent.find(e => e.kind === 'lifestyle');
  const bowel = recent.filter(e => e.kind === 'bowel');
  const chart = Array.from({ length: range }, (_, i) => {
    const day = new Date(); day.setDate(day.getDate() - range + i + 1);
    const logs = symptoms.filter(e => new Date(e.occurredAt).toLocaleDateString('en-CA', { timeZone: preferences.timezone }) === day.toLocaleDateString('en-CA', { timeZone: preferences.timezone }));
    const avg = (title: string) => { const list = logs.filter(e => e.title.toLowerCase().includes(title)); return list.length ? Number((list.reduce((s, e) => s + e.severity, 0) / list.length).toFixed(1)) : null; };
    return { day: day.toLocaleDateString('en-GB', { weekday: 'short', day: range > 7 ? 'numeric' : undefined, timeZone: preferences.timezone }), pain: avg('discomfort') ?? avg('pain'), bloating: avg('bloat') };
  });
  const trackerKind = ({ '/symptoms': 'symptom', '/food': 'food', '/lifestyle': 'lifestyle', '/bowel': 'bowel' } as Record<string, string>)[page];
  const title = navigation.find(n => n.path === page)?.label ?? 'Profile & settings';
  const filtered = recent.filter(e => (!trackerKind || e.kind === trackerKind) && (filter === 'all' || e.kind === filter));
  function exportData() {
    const rows = [['Type', 'Title', 'Value', 'Time (UTC)', 'Notes'], ...recent.map(e => [e.kind, e.title, e.severity, e.occurredAt, e.notes])];
    const csv = rows.map(row => row.map(v => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' }); const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href = url; a.download = 'ibs-care-demo-diary.csv'; a.click(); URL.revokeObjectURL(url); setNotice('Diary exported. This file contains demonstration data.');
  }
  function ask(text: string) {
    if (!text.trim()) return;
    const lower = text.toLowerCase();
    let answer = 'IBS affects the interaction between your gut and brain and may involve abdominal pain and changes in bowel habits. A qualified clinician can evaluate symptoms and rule out other causes. I cannot diagnose or prescribe treatment.';
    if (/food|meal|diet/.test(lower)) answer = 'A food diary can help you and your clinician explore possible patterns. Record meal times, ingredients, portions, and symptoms. Associations do not prove a food caused symptoms. Avoid restricting food groups without advice from a qualified dietitian.';
    if (/trend|summar|diary/.test(lower)) answer = `In the selected ${range}-day period, you recorded ${symptoms.length} symptom entries, with a mean recorded severity of ${average}/10. Missing days are not symptom-free days. This small sample cannot establish causes or predict your health.`;
    if (/doctor|appointment/.test(lower)) answer = 'Consider asking: What else could explain my symptoms? Which warning signs should I watch for? Would a dietitian help? Bring a dated diary of symptoms, meals, sleep, and medications. Do not change prescribed treatment without your clinician.';
    if (/blood|black stool|faint|severe|emergency/.test(lower)) answer = 'Severe or rapidly worsening pain, fainting, significant bleeding, or black stools need urgent medical assessment. Contact local emergency services or seek urgent care now. Do not wait for an online response.';
    setMessages(m => [...m, { role: 'user', text }, { role: 'assistant', text: answer }]); setQuestion('');
  }
  const trendPanel = <Panel>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">Your symptom trends</h2><p className="mt-1 text-sm text-slate-600">A little perspective on how you’ve been feeling</p></div><select aria-label="Chart date range" value={range} onChange={e => setRange(Number(e.target.value))} className="min-h-11 rounded-lg border border-[#e5eae7] bg-white px-3 text-sm"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></div>
    <div className="mt-5 flex gap-5 text-xs text-slate-600"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#3a7e71]" />Abdominal pain</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full bg-[#e8af68]" />Bloating</span><span className="ml-auto">Severity / 10</span></div>
    <div className="mt-5 h-60 w-full min-w-0" role="img" aria-label={`${symptoms.length} symptom records over ${range} days; average severity ${average} out of 10. Gaps indicate no recorded entry.`}>
      <ResponsiveContainer width="100%" height="100%"><AreaChart data={chart} margin={{ top: 10, right: 8, bottom: 0, left: -28 }}><defs><linearGradient id="painFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#8bb9a8" stopOpacity={0.3} /><stop offset="100%" stopColor="#8bb9a8" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid stroke="#edf0ed" vertical={false} strokeDasharray="4 4" /><XAxis dataKey="day" tickLine={false} axisLine={false} tick={{ fill: '#64716b', fontSize: 12 }} dy={10} minTickGap={20} /><YAxis domain={[0, 10]} ticks={[0, 2, 4, 6, 8, 10]} tickLine={false} axisLine={false} tick={{ fill: '#64716b', fontSize: 12 }} /><Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #e5eae7', fontSize: 14 }} /><Area type="monotone" name="Abdominal pain" dataKey="pain" stroke="#3a7e71" strokeWidth={2.5} fill="url(#painFill)" dot={{ r: 4, strokeWidth: 2, fill: 'white' }} /><Area type="monotone" name="Bloating" dataKey="bloating" stroke="#e8af68" strokeWidth={2} fill="transparent" dot={{ r: 4, fill: 'white', strokeWidth: 2 }} /></AreaChart></ResponsiveContainer>
    </div><p className="mt-5 border-t border-[#edf0ed] pt-3 text-xs text-slate-600">Based on your diary entries. Gaps mean no data, not zero symptoms.</p>
  </Panel>;
  const entryList = <Panel>
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-semibold">{trackerKind ? 'Your diary entries' : 'Recent activity'}</h2><p className="mt-1 text-sm text-slate-600">Every check-in tells part of your story</p></div>{page === '/' ? <Link to="/symptoms" className={`${button} text-[#356b60]`}>View diary <ArrowUpRight className="h-4 w-4" /></Link> : <button onClick={() => setEntryKind(trackerKind || 'symptom')} className={`${button} bg-[#eff5f0] text-[#2d545e]`}><Plus className="h-4 w-4" />Add entry</button>}</div>
    {!trackerKind && <div className="mb-2 flex flex-wrap gap-2" role="tablist" aria-label="Diary entry filters">{['all', 'symptom', 'food', 'lifestyle', 'bowel'].map(k => <button key={k} role="tab" aria-selected={filter === k} onClick={() => setFilter(k)} className={`${button} !px-3 ${filter === k ? 'bg-[#eaf2ec] text-[#28574d]' : 'text-slate-600 hover:bg-slate-50'}`}>{k === 'all' ? 'All entries' : kindLabels[k]}</button>)}</div>}
    <div className="divide-y divide-[#edf0ed]">{filtered.slice(0, page === '/' ? 4 : 30).map(entry => {
      const Icon = entry.kind === 'food' ? Utensils : entry.kind === 'lifestyle' ? Moon : entry.kind === 'bowel' ? Waves : Activity;
      return <div key={entry.id} className="flex items-center gap-3 py-4"><span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${entry.kind === 'food' ? 'bg-[#fff1dc] text-[#966526]' : entry.kind === 'symptom' ? 'bg-[#fcefeb] text-[#aa6953]' : 'bg-[#eaf2ed] text-[#4b7668]'}`}><Icon className="h-[18px] w-[18px]" /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{entry.title}</p><p className="mt-1 truncate text-xs text-slate-600">{entry.notes || kindLabels[entry.kind]}</p></div>{entry.kind === 'symptom' && <span className="rounded-md bg-[#fff4df] px-2 py-1 text-xs text-[#805d2b]">{entry.severity}/10</span>}<span className="text-xs text-slate-600">{new Date(entry.occurredAt).toLocaleDateString('en-GB', { month: 'short', day: 'numeric', timeZone: preferences.timezone })}<br />{new Date(entry.occurredAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: preferences.timezone })}</span>{page !== '/' && <><button onClick={() => setEditing(entry)} className={`${button} !px-2 text-[#356b60]`} aria-label={`Edit ${entry.title}`}>Edit</button><button aria-label={`Delete ${entry.title}`} onClick={() => removeEntry(entry.id)} className={`${button} !px-2 text-slate-600 hover:text-red-700`}><Trash2 className="h-4 w-4" /></button></>}</div>;
    })}{!filtered.length && <p className="py-10 text-center text-sm text-slate-600">No entries in this period. Add a check-in to get started.</p>}</div>
  </Panel>;

  return <div className={`min-h-screen overflow-x-hidden ${page === '/settings' ? 'bg-[#b0ecd2]' : 'bg-[#f7f9f6]'} font-sans text-[#263f39]`}>
    {menuOpen && <button onClick={() => setMenuOpen(false)} aria-label="Close navigation" className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[232px] flex-col overflow-y-auto border-r border-[#e4eae3] bg-[#fbfcfa] transition-transform print:hidden ${menuOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
      <Link to="/" className="flex h-[88px] shrink-0 items-center gap-2.5 px-6"><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#2d545e] text-white"><HeartPulse className="h-6 w-6" /></span><span className="text-xl font-semibold tracking-[-0.8px]">ibs care<span className="ml-1 text-[#588375]">ai</span></span></Link>
      <div className="px-6 pb-4 pt-3 text-xs font-medium tracking-[1.5px] text-slate-600">YOUR HEALTH SPACE</div>
      <nav aria-label="Main navigation" className="space-y-1 px-3">{navigation.map(({ label, path, icon: Icon }) => <NavLink end={path === '/'} key={path} to={path} className={({ isActive }) => `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium focus-visible:ring-2 focus-visible:ring-teal-700 ${isActive ? 'bg-[#e8f0e8] text-[#2b6253]' : 'text-[#63706a] hover:bg-[#f0f4ee]'}`}><Icon className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />{label}{path === '/assistant' && <span className="ml-auto rounded bg-[#e8efe6] px-1.5 py-0.5 text-xs text-[#416747]">AI</span>}</NavLink>)}</nav>
      <div className="mt-auto px-4 pb-4 pt-6"><div className="rounded-xl border border-[#e1e9dd] bg-[#eff4eb] p-4"><span className="flex items-center gap-2 text-sm font-semibold"><Sprout className="h-4 w-4 text-[#587b51]" />Small steps. Better days.</span><p className="mt-2 text-xs leading-5 text-[#5e7058]">You don’t have to figure it all out at once. We’re here with you.</p><Link to="/library" className="mt-2 inline-flex min-h-11 items-center gap-2 text-xs font-semibold text-[#39603f]">Explore resources <ArrowRight className="h-3.5 w-3.5" /></Link></div><NavLink to="/settings" className="mt-4 flex min-h-11 items-center gap-3 px-3 text-sm text-slate-600"><Settings className="h-[18px] w-[18px]" />Profile & settings</NavLink><a href="/ibs-care-ai-source.zip" download className="flex min-h-11 items-center gap-3 px-3 text-sm text-slate-600"><ArrowDownToLine className="h-[18px] w-[18px]" />Download source</a></div>
      <div className="flex items-center gap-2 border-t border-[#e5ebe2] px-6 py-4 text-xs text-slate-600"><ShieldCheck className="h-4 w-4 text-[#4d7663]" />Synthetic-data demonstration</div>
    </aside>
    <div className="lg:ml-[232px]">
      <header className="flex h-[76px] items-center justify-between border-b border-[#e7ece5] bg-white px-5 lg:px-8 print:hidden"><div className="flex items-center gap-3"><button onClick={() => setMenuOpen(true)} aria-label="Open navigation" className={`${button} !px-1 lg:hidden`}><Menu className="h-5 w-5" /></button><span className="text-sm text-slate-600">Your workspace <span className="mx-3 text-slate-500">/</span><span className="font-medium text-[#324d42]">{title}</span></span></div><div className="flex items-center gap-5"><span className="hidden items-center gap-1.5 rounded-full bg-[#f0f5ed] px-3 py-1.5 text-xs text-[#4d6d48] sm:flex"><span className="h-1.5 w-1.5 rounded-full bg-[#688d58]" />{serverMode ? 'Private demo' : 'Personal demo'}</span><Link to="/settings" className="flex min-h-11 items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#f1e6d6] text-sm font-semibold text-[#7f6242]">{displayName.slice(0, 1).toUpperCase()}</span><span className="hidden text-sm font-medium sm:block">{user ? displayName : `${displayName} Morgan`}</span><ChevronDown className="h-4 w-4 text-slate-600" /></Link>{logout && <button onClick={() => logout().catch(() => setNotice('Could not log out. Please try again.'))} className={`${button} border border-[#dce5d8]`}>Log out</button>}</div></header>
      <main className="mx-auto max-w-[1600px] px-5 py-7 lg:px-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4"><div><div className="mb-2 flex items-center gap-2 text-xs text-slate-600"><Sun className={`h-4 w-4 text-[#a0783e] ${page === '/settings' ? '[&_*]:stroke-[#ea0617]' : ''}`} stroke={page === '/settings' ? 'rgb(234, 6, 23)' : 'currentColor'} />YOUR WELLBEING, ONE DAY AT A TIME</div><h1 className="text-[28px] font-semibold tracking-[-1px]">{page === '/' ? `Good ${new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}, ${displayName}` : title}<span className="ml-2 text-[#75926c]">{page === '/' ? '✳' : ''}</span></h1><p className="mt-2 text-sm text-slate-600">{page === '/' ? 'Let’s take a gentle look at how you’re doing today.' : 'A clearer picture, built one small check-in at a time.'}</p></div><div className="flex gap-3"><span className="flex min-h-11 items-center gap-2 rounded-lg border border-[#e0e6dd] bg-white px-3 text-sm text-slate-600"><CalendarDays className="h-4 w-4" />{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: preferences.timezone })}</span><button onClick={() => setEntryKind(trackerKind || 'symptom')} className={`${button} bg-[#2d545e] text-white hover:bg-[#24454d]`}><Plus className="h-4 w-4" />Log entry</button></div></div>
        {serverMode && page === '/analytics' && <Patterns timezone={preferences.timezone} version={entries.length} />}
        {(page === '/' || page === '/analytics') && <>
          {page === '/' && <section className="relative mb-6 flex items-center justify-between overflow-hidden rounded-2xl border border-[#dbe7d7] bg-[#eaf1e5] px-6 py-6"><div className="relative z-10 max-w-[80%]"><span className="mb-2 flex items-center gap-2 text-xs font-semibold tracking-wider text-[#53744c]"><Leaf className="h-3.5 w-3.5" />A LITTLE ENCOURAGEMENT</span><h2 className="text-xl font-semibold tracking-[-0.4px] text-[#365740]">Progress isn’t always a straight line.</h2><p className="mt-2 text-sm leading-6 text-[#526a50]">Every entry helps you understand your body a little better.<br className="hidden sm:block" /> Showing up for yourself is already a step forward.</p><button onClick={() => setEntryKind('symptom')} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#365740]">How are you feeling today? <ArrowRight className="h-4 w-4" /></button></div><div aria-hidden="true" className="absolute -right-8 top-1 flex h-56 w-56 items-center justify-center rounded-full border-[22px] border-[#e0ead8] sm:right-7"><div className="flex h-36 w-36 rotate-[-12deg] items-center justify-center rounded-full bg-[#d6e5cd]"><Sprout className="h-24 w-24 text-[#7b9a69]" strokeWidth={1.2} /></div></div></section>}
          <div className="mb-6 grid grid-cols-2 gap-4 xl:grid-cols-4">{[
            { label: 'Avg. symptom severity', value: average, unit: '/ 10', note: `${symptoms.length} symptom check-ins`, icon: Activity, color: 'bg-[#f9eee6] text-[#a7754a]' },
            { label: 'Food diary', value: String(recent.filter(e => e.kind === 'food').length), unit: 'entries', note: 'A record, not a restriction', icon: Utensils, color: 'bg-[#fff3df] text-[#a17c39]' },
            { label: 'Latest sleep', value: sleep ? String(sleep.severity) : '—', unit: 'hrs', note: 'Rest is part of the picture', icon: Moon, color: 'bg-[#eeedf8] text-[#79709e]' },
            { label: 'Bowel movements', value: String(bowel.length), unit: 'logged', note: bowel[0] ? `Latest: Bristol type ${bowel[0].severity}` : 'No entries this period', icon: Waves, color: 'bg-[#e8f2ee] text-[#588a78]' },
          ].map(({ label, value, unit, note, icon: Icon, color }) => <Panel key={label} className="!p-4 xl:!p-5"><div className="flex items-center justify-between gap-1"><span className="text-sm text-slate-600">{label}</span><span className={`rounded-lg p-2 ${color}`}><Icon className="h-4 w-4 shrink-0" /></span></div><div className="mt-4 flex items-baseline gap-2"><strong className="text-3xl font-semibold tracking-tight">{value}</strong><span className="text-sm text-slate-600">{unit}</span></div><div className="mt-3 flex items-center gap-1.5 text-xs text-slate-600"><span className="h-1.5 w-1.5 rounded-full bg-[#86a176]" />{note}</div></Panel>)}</div>
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_310px]"><div className="min-w-0 space-y-6">{trendPanel}{entryList}</div><div className="min-w-0 space-y-6"><Panel className="!border-[#dce6dc] !bg-[#f0f5ee]"><div className="mb-4 flex items-center justify-between"><span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#d9e4d5] bg-white"><Sparkles className="h-5 w-5 text-[#68845b]" /></span><span className="rounded-full bg-white px-2 py-1 text-xs font-medium text-[#57734d]">HERE TO HELP</span></div><h2 className="text-lg font-semibold">A little clarity, when<br />you need it.</h2><p className="mt-3 text-sm leading-6 text-[#5d6d58]">Explore IBS, reflect on your diary, and prepare questions for your next appointment.</p><Link to="/assistant" className={`${button} mt-5 w-full bg-[#2d545e] text-white`}>Meet your assistant <Sparkles className="h-4 w-4" /></Link><p className="mt-3 text-center text-xs text-slate-600">Education, not medical advice.</p></Panel><Panel><div className="flex items-center gap-2"><span className="rounded-lg bg-[#fff4dc] p-2 text-[#9b773f]"><Sun className="h-4 w-4" /></span><h2 className="font-semibold">Your gentle reminder</h2></div><p className="mt-4 text-sm leading-6 text-slate-600">A few moments to pause can go a long way. Try a gentle walk or a little quiet time today.</p><div className="mt-5 border-t border-[#edf0ed] pt-4"><span className="flex items-center gap-2 text-xs text-[#4e7561]"><Heart className="h-3.5 w-3.5" />Be kind to yourself. You’re doing your best.</span></div></Panel><div className="flex items-start gap-2 px-2 text-xs leading-5 text-slate-600"><ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" /><p>{serverMode ? 'Entries are saved to your account. This is a demo, so use test data only.' : 'This preview saves to your browser only. Use synthetic data, not private health information.'}</p></div></div></div>
        </>}
        {trackerKind && <div className="space-y-6"><Panel><h2 className="font-semibold">Your {kindLabels[trackerKind].toLowerCase()} diary</h2><p className="mt-2 text-sm leading-6 text-slate-600">{trackerKind === 'bowel' ? 'The Bristol scale describes stool form from type 1 (hard lumps) to type 7 (entirely liquid). These descriptions are not a diagnosis.' : trackerKind === 'food' ? 'Capture meals, portions, ingredients, and timing in your notes. A food–symptom association is not proof of a trigger.' : trackerKind === 'lifestyle' ? 'Log sleep hours and describe stress, water, or movement in your notes. Structured lifestyle fields are planned for a later release.' : 'Record one symptom per check-in, severity from 0 to 10, and any context you want to remember.'}</p></Panel>{entryList}</div>}
        {page === '/assistant' && <div className="mx-auto max-w-3xl space-y-5"><Panel><div className="mb-5 flex items-center gap-3"><span className="rounded-xl bg-[#eaf1e5] p-3"><Sparkles className="h-6 w-6" /></span><div><h2 className="font-semibold">Your educational companion</h2><p className="mt-1 text-xs text-slate-600">Rule-based preview · No external LLM connected</p></div></div><div className="max-h-[460px] space-y-4 overflow-y-auto" aria-live="polite">{messages.map((message, i) => <div key={i} className={`max-w-[92%] rounded-xl p-4 text-sm leading-7 ${message.role === 'user' ? 'ml-auto bg-[#2d545e] text-white' : 'bg-[#f2f6ef] text-[#3d5747]'}`}><span className="mb-1 block text-xs font-semibold">{message.role === 'user' ? 'You' : 'IBS Care companion'}</span>{message.text}</div>)}</div><div className="my-4 flex flex-wrap gap-2">{['Summarize my diary', 'Food diary tips', 'Questions for my doctor'].map(q => <button onClick={() => ask(q)} key={q} className={`${button} border border-[#dce5d8] text-[#45623e]`}>{q}</button>)}</div><form onSubmit={e => { e.preventDefault(); ask(question); }} className="flex gap-2"><input aria-label="Ask an educational question" required maxLength={1000} className={input} value={question} onChange={e => setQuestion(e.target.value)} placeholder="What would you like to understand?" /><button aria-label="Send question" className={`${button} bg-[#2d545e] text-white`}><ArrowRight className="h-5 w-5" /></button></form></Panel><p className="text-sm leading-6 text-slate-600">Not a diagnosis or treatment service. Never change prescribed treatment based on this preview. For severe pain, fainting, significant bleeding, or black stools, seek urgent medical care.</p></div>}
        {page === '/reports' && <div className="grid gap-6 md:grid-cols-2"><Panel><FileText className="mb-5 h-9 w-9 text-[#668960]" /><h2 className="text-xl font-semibold">Your diary, ready to share</h2><p className="mt-3 text-sm leading-6 text-slate-600">Export {recent.length} entries from the last {range} days. The CSV includes timestamps in UTC. Files stay on your device after download; share thoughtfully.</p><label className="my-5 block text-sm">Report period<select className={`${input} mt-2`} value={range} onChange={e => setRange(Number(e.target.value))}><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option></select></label><div className="flex flex-wrap gap-3"><button onClick={exportData} className={`${button} bg-[#2d545e] text-white`}><ArrowDownToLine className="h-4 w-4" />Download CSV</button><button onClick={() => window.print()} className={`${button} border border-[#dce5d8]`}>Print / save as PDF</button></div><p className="mt-5 text-xs text-slate-600">Browser printing is available now. Dedicated clinical PDF generation is not implemented.</p></Panel><Panel><h2 className="font-semibold">Consultation summary</h2><div className="my-5 space-y-3 text-sm"><p>{symptoms.length} symptom entries · Average severity {average}/10</p><p>{recent.filter(e => e.kind === 'food').length} food entries · {bowel.length} bowel records</p></div><h3 className="mb-3 text-sm font-semibold">Questions to bring</h3><ul className="list-disc space-y-3 pl-5 text-sm leading-6 text-slate-600"><li>What other explanations should we consider?</li><li>Which warning signs should I watch for?</li><li>Would support from a dietitian be helpful?</li></ul></Panel><div className="md:col-span-2">{entryList}</div></div>}
        {page === '/library' && <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{articles.map((a, i) => <Panel key={a.title}><div className={`mb-5 flex h-40 items-center justify-center rounded-xl ${a.color}`}><a.icon className="h-20 w-20 text-[#63816b]" strokeWidth={1.2} /></div><span className="text-xs font-semibold tracking-wider text-[#607957]">{a.category}</span><h2 className="mt-3 text-xl font-semibold leading-7">{a.title}</h2><p className="mt-3 text-sm leading-6 text-slate-600">{a.description}</p><button aria-expanded={article === i} onClick={() => setArticle(article === i ? null : i)} className={`${button} mt-4 !px-0 text-[#396b5a]`}>{article === i ? 'Close article' : 'Read article'}<ArrowRight className="h-4 w-4" /></button>{article === i && <div className="mt-3 border-t border-[#e5ebe2] pt-4 text-sm leading-7 text-slate-600">{a.body}<p className="mt-4 text-xs">Demonstration educational text. Not individually reviewed clinical guidance.</p></div>}</Panel>)}</div>}
        {page === '/settings' && <div className="grid gap-6 md:grid-cols-2"><Panel><h2 className="mb-5 font-semibold">Make this space yours</h2><form className="space-y-5" onSubmit={e => { e.preventDefault(); const d = new FormData(e.currentTarget); const p = { name: String(d.get('name')), country: String(d.get('country')), timezone: String(d.get('timezone')), units: String(d.get('units')) }; setPreferences(p); try { localStorage.setItem('ibs-preferences-v1', JSON.stringify(p)); setNotice('Preferences saved on this browser.'); } catch { setNotice('Preferences updated for this session. Browser storage is unavailable.'); } }}><label className={user ? 'hidden' : 'block text-sm'}>First name<input className={`${input} mt-2`} required maxLength={40} name="name" defaultValue={preferences.name} /></label><label className="block text-sm">Country<select name="country" defaultValue={preferences.country} className={`${input} mt-2`}>{['United Kingdom', 'India', 'United States', 'Australia', 'Canada', 'Germany', 'Other'].map(c => <option key={c}>{c}</option>)}</select></label><label className="block text-sm">Timezone<select name="timezone" defaultValue={preferences.timezone} className={`${input} mt-2`}>{Array.from(new Set([preferences.timezone, 'UTC', 'Europe/London', 'Asia/Kolkata', 'America/New_York', 'America/Los_Angeles', 'Australia/Sydney', 'Europe/Berlin'])).map(t => <option key={t}>{t}</option>)}</select></label><label className="block text-sm">Preferred units<select name="units" defaultValue={preferences.units} className={`${input} mt-2`}><option>Metric</option><option>Imperial</option></select></label><p className="text-xs text-slate-600">Unit preference is saved for future structured measurements. This version records sleep in hours and ratings without units. Language: English.</p><button className={`${button} bg-[#2d545e] text-white`}>Save preferences</button></form></Panel><Panel><ShieldCheck className="mb-4 h-8 w-8 text-[#62825d]" /><h2 className="font-semibold">About your demonstration data</h2><p className="mt-3 text-sm leading-7 text-slate-600">{serverMode ? 'Your entries are saved to your account in the demo database, and other users cannot view or delete them.' : 'Entries are stored locally in this browser. There are no patient accounts, medical records, or secure doctor-sharing features in this release.'} Do not enter private health information. This is not a regulated production healthcare system.</p><button onClick={exportData} className={`${button} mt-5 border border-[#dce5d8]`}><ArrowDownToLine className="h-4 w-4" />Export diary</button><a href="/ibs-care-ai-source.zip" download className={`${button} mt-3 w-full bg-[#edf3e8]`}>Download deployable source<ArrowDownToLine className="h-4 w-4" /></a></Panel>{user && <DeleteAccount />}</div>}
        {page === '/' && <section className="mt-7"><div className="mb-4 flex items-center justify-between"><div><h2 className="font-semibold">A little knowledge goes a long way</h2><p className="mt-1 text-sm text-slate-600">Thoughtful reads for your everyday wellbeing</p></div><Link to="/library" className={`${button} !px-0 text-[#3d715b]`}>Explore library <ArrowRight className="h-4 w-4" /></Link></div><div className="grid gap-4 md:grid-cols-3">{articles.map(a => <Link to="/library" key={a.title} className="group flex gap-4 rounded-xl border border-[#e3e9df] bg-white p-4 focus-visible:ring-2 focus-visible:ring-teal-700"><span className={`flex h-[72px] w-[72px] shrink-0 items-center justify-center rounded-lg ${a.color}`}><a.icon className="h-8 w-8 text-[#708665]" strokeWidth={1.5} /></span><div className="min-w-0"><span className="text-xs font-medium text-[#637a58]">{a.category}</span><h3 className="mt-1.5 text-sm font-semibold leading-5 group-hover:text-[#477b58]">{a.title}</h3><span className="mt-2 inline-flex items-center gap-1 text-xs text-slate-600"><Clock3 className="h-3 w-3" />2 min read</span></div></Link>)}</div></section>}
        <footer className="mt-8 flex flex-wrap items-center justify-between gap-2 border-t border-[#e3e9df] py-5 text-xs text-slate-600"><span>© {new Date().getFullYear()} IBS Care AI · A little more understanding. A little more ease.</span><span className="flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5" />Educational use only. Not medical advice.</span></footer>
      </main>
    </div>
    {entryKind && <EntryDialog initialKind={entryKind} close={() => setEntryKind(null)} save={saveEntry} />}
    {editing && <EntryDialog entry={editing} initialKind={editing.kind} close={() => setEditing(null)} save={saveEntry} />}
    {notice && <div role="status" className="fixed bottom-6 right-6 z-50 flex max-w-[calc(100%-3rem)] items-center gap-3 rounded-xl border border-[#c7d8c5] bg-white px-5 py-4 text-sm text-[#355e40] shadow-lg"><CircleHelp className="h-5 w-5 shrink-0" />{notice}<button aria-label="Dismiss notification" onClick={() => setNotice('')} className="flex h-11 w-11 shrink-0 items-center justify-center"><X className="h-4 w-4" /></button></div>}
  </div>;
}
export default function App() {
  return <BrowserRouter>{serverMode ? <AuthGate>{(user, logout) => <Application key={user.id} user={user} logout={logout} />}</AuthGate> : <Application />}</BrowserRouter>;
}
